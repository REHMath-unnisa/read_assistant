import { describe, expect, it } from "vitest";
import { encodePcmWav } from "./encode-pcm-wav";

describe("PCM WAV encoding", () => {
  it("writes mono 16-bit PCM audio with the requested sample rate", async () => {
    const blob = encodePcmWav(new Float32Array([-1, 0, 1]), 16000);
    const bytes = await blob.arrayBuffer();
    const view = new DataView(bytes);

    expect(blob.type).toBe("audio/wav");
    expect(bytes.byteLength).toBe(50);
    expect(String.fromCharCode(...new Uint8Array(bytes.slice(0, 4)))).toBe("RIFF");
    expect(String.fromCharCode(...new Uint8Array(bytes.slice(8, 12)))).toBe("WAVE");
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getInt16(44, true)).toBe(-32768);
    expect(view.getInt16(46, true)).toBe(0);
    expect(view.getInt16(48, true)).toBe(32767);
  });
});
