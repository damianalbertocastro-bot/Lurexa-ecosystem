import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  base64ToBytes,
  extensionForAudioMimeType,
  float32ToPcm16,
  pcm16ToBase64,
  resampleLinear,
} from "../../packages/ui/src/audio-codec";

describe("@lurexa/ui/audio-codec PCM16 & Safari codec utilities", () => {
  it("maps browser MIME types to accurate storage file extensions", () => {
    assert.equal(extensionForAudioMimeType("audio/mp4;codecs=mp4a.40.2"), "m4a");
    assert.equal(extensionForAudioMimeType("audio/webm;codecs=opus"), "webm");
    assert.equal(extensionForAudioMimeType("audio/ogg;codecs=opus"), "ogg");
    assert.equal(extensionForAudioMimeType("audio/wav"), "wav");
    assert.equal(extensionForAudioMimeType(undefined), "webm");
  });

  it("resamples 48kHz audio down to 16kHz linearly without NaN/clipping", () => {
    const input = new Float32Array(480);
    for (let i = 0; i < input.length; i++) {
      input[i] = Math.sin((2 * Math.PI * i) / 48);
    }
    const output = resampleLinear(input, 48000, 16000);
    assert.equal(output.length, 160);
    for (let i = 0; i < output.length; i++) {
      assert.ok(Number.isFinite(output[i]), "resampled sample must be finite");
      assert.ok(output[i]! >= -1.0001 && output[i]! <= 1.0001);
    }
  });

  it("round-trips Float32 -> PCM16 -> Base64 -> Uint8Array cleanly", () => {
    const samples = new Float32Array([-1, -0.5, 0, 0.5, 1]);
    const pcm16 = float32ToPcm16(samples);
    assert.equal(pcm16[0], -32768);
    assert.equal(pcm16[2], 0);
    assert.equal(pcm16[4], 32767);

    const b64 = pcm16ToBase64(pcm16);
    const bytes = base64ToBytes(b64);
    assert.equal(bytes.byteLength, 10);
  });
});
