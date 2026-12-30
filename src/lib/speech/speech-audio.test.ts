import { describe, expect, it } from "vitest";
import { SpeechAudioQualityError, SPEECH_SAMPLE_RATE, trimSpeechSilence } from "./speech-audio";

describe("speech audio preparation", () => {
  it("trims leading and trailing silence while preserving speech and a short margin", () => {
    const samples = new Float32Array(SPEECH_SAMPLE_RATE);
    samples.fill(0.1, 3200, 8000);

    const trimmed = trimSpeechSilence(samples);

    expect(trimmed.length).toBeLessThan(samples.length);
    expect(trimmed.length).toBeGreaterThan(8000 - 3200);
    expect(trimmed.some((sample) => sample !== 0)).toBe(true);
  });

  it("asks for a retry when the capture is empty or too quiet", () => {
    expect(() => trimSpeechSilence(new Float32Array())).toThrowError(SpeechAudioQualityError);
    expect(() => trimSpeechSilence(new Float32Array(SPEECH_SAMPLE_RATE))).toThrowError(SpeechAudioQualityError);
    expect(() => trimSpeechSilence(Float32Array.from({ length: SPEECH_SAMPLE_RATE }, () => 0.001)))
      .toThrowError(SpeechAudioQualityError);

    const click = new Float32Array(SPEECH_SAMPLE_RATE);
    click[click.length / 2] = 1;
    expect(() => trimSpeechSilence(click)).toThrowError(SpeechAudioQualityError);
  });

  it("rejects samples that are not at the model's 16 kHz input rate", () => {
    expect(() => trimSpeechSilence(new Float32Array([0.5]), 44100)).toThrow("16000 Hz");
  });
});
