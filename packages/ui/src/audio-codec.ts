/**
 * Shared browser audio codec, Safari/iOS MediaRecorder negotiation,
 * PCM16 conversion, resampling, and AudioWorklet capture utilities.
 */

const PREFERRED_RECORDING_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4;codecs=mp4a.40.2",
  "audio/mp4",
  "audio/ogg;codecs=opus",
] as const;

/**
 * Selects the highest-priority supported MediaRecorder MIME type across Chromium,
 * Firefox, and Safari/iOS. Returns `undefined` when none match so callers can
 * omit `mimeType` and let the browser choose its native default without throwing.
 */
export function selectSupportedAudioRecordingMimeType(): string | undefined {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return undefined;
  }
  if (typeof MediaRecorder.isTypeSupported !== "function") {
    return undefined;
  }
  for (const candidate of PREFERRED_RECORDING_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

export function extensionForAudioMimeType(mimeType?: string | null): string {
  const normalized = (mimeType ?? "").toLowerCase();
  if (normalized.includes("mp4") || normalized.includes("m4a") || normalized.includes("aac")) {
    return "m4a";
  }
  if (normalized.includes("ogg")) {
    return "ogg";
  }
  if (normalized.includes("wav")) {
    return "wav";
  }
  return "webm";
}

/**
 * Linearly resamples mono Float32 PCM samples from `fromSampleRate` to `toSampleRate`.
 * Required on Safari/iOS where `new AudioContext({ sampleRate: 16000 })` often stays at 48kHz.
 */
export function resampleLinear(
  samples: Float32Array,
  fromSampleRate: number,
  toSampleRate: number,
): Float32Array {
  if (fromSampleRate === toSampleRate || samples.length === 0) {
    return samples;
  }
  const ratio = fromSampleRate / toSampleRate;
  const outputLength = Math.max(1, Math.round(samples.length / ratio));
  const result = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const position = i * ratio;
    const low = Math.floor(position);
    const high = Math.min(low + 1, samples.length - 1);
    const weight = position - low;
    result[i] = samples[low]! * (1 - weight) + samples[high]! * weight;
  }
  return result;
}

export function float32ToPcm16(samples: Float32Array): Int16Array {
  const pcm16 = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]!));
    pcm16[i] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
  }
  return pcm16;
}

export function pcm16ToBase64(pcm16: Int16Array): string {
  const bytes = new Uint8Array(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength);
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const slice = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Decodes little-endian signed 16-bit mono PCM bytes (e.g. Gemini Live 24kHz audio output)
 * directly into a Web Audio API AudioBuffer without relying on container-format decodeAudioData.
 */
export function pcm16BytesToAudioBuffer(
  audioCtx: AudioContext,
  bytes: Uint8Array,
  sampleRate: number = 24000,
): AudioBuffer {
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const audioBuffer = audioCtx.createBuffer(1, Math.max(1, sampleCount), sampleRate);
  const channel = audioBuffer.getChannelData(0);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  for (let i = 0; i < sampleCount; i++) {
    channel[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return audioBuffer;
}

const PCM_CAPTURE_WORKLET_SOURCE = `
class LurexaPcmCaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const targetFrames = options?.processorOptions?.chunkFrames;
    this.chunkFrames = typeof targetFrames === "number" && targetFrames >= 256 ? targetFrames : 2048;
    this.buffer = new Float32Array(this.chunkFrames);
    this.offset = 0;
  }

  process(inputs) {
    const channel = inputs?.[0]?.[0];
    if (!channel || channel.length === 0) {
      return true;
    }

    let readIndex = 0;
    while (readIndex < channel.length) {
      const remaining = this.chunkFrames - this.offset;
      const toCopy = Math.min(remaining, channel.length - readIndex);
      this.buffer.set(channel.subarray(readIndex, readIndex + toCopy), this.offset);
      this.offset += toCopy;
      readIndex += toCopy;

      if (this.offset >= this.chunkFrames) {
        const payload = this.buffer.slice();
        this.port.postMessage(payload, [payload.buffer]);
        this.offset = 0;
      }
    }
    return true;
  }
}

registerProcessor("lurexa-pcm-capture", LurexaPcmCaptureProcessor);
`;

export function createPcmCaptureWorkletUrl(): string {
  const blob = new Blob([PCM_CAPTURE_WORKLET_SOURCE], { type: "application/javascript" });
  return URL.createObjectURL(blob);
}
