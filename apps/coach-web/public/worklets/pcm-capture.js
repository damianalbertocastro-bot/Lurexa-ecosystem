/**
 * Lurexa PCM16 Audio Capture Worklet
 * Served as a same-origin static asset so strict CSP (`script-src 'self'`) permits
 * AudioWorklet.addModule("/worklets/pcm-capture.js") without requiring blob: URLs.
 */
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
