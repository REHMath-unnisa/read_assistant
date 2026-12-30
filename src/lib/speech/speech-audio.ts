export const SPEECH_SAMPLE_RATE = 16000;

export class SpeechAudioQualityError extends Error {
  constructor(readonly reason: "empty" | "quiet") {
    super(reason === "empty" ? "The recording is empty." : "The recording is too quiet.");
    this.name = "SpeechAudioQualityError";
  }
}

export function trimSpeechSilence(
  samples: Float32Array,
  sampleRate = SPEECH_SAMPLE_RATE,
): Float32Array {
  if (sampleRate !== SPEECH_SAMPLE_RATE) {
    throw new Error(`Speech audio must use ${SPEECH_SAMPLE_RATE} Hz.`);
  }
  if (samples.length === 0) throw new SpeechAudioQualityError("empty");

  const frameLength = Math.round(sampleRate * 0.02);
  const frameRms: number[] = [];
  let peak = 0;

  for (let start = 0; start < samples.length; start += frameLength) {
    const end = Math.min(start + frameLength, samples.length);
    let energy = 0;
    for (let index = start; index < end; index += 1) {
      const sample = samples[index];
      energy += sample * sample;
      peak = Math.max(peak, Math.abs(sample));
    }
    frameRms.push(Math.sqrt(energy / (end - start)));
  }

  const maxFrameRms = frameRms.reduce((maximum, rms) => Math.max(maximum, rms), 0);
  const activityThreshold = Math.max(0.004, maxFrameRms * 0.15);
  const activeFrames = frameRms
    .map((rms, index) => ({ rms, index }))
    .filter(({ rms }) => rms >= activityThreshold);

  const minimumActiveFrames = Math.ceil(sampleRate * 0.08 / frameLength);
  if (activeFrames.length < minimumActiveFrames || peak < 0.02) {
    throw new SpeechAudioQualityError("quiet");
  }

  const activeEnergy = activeFrames.reduce((total, { rms }) => total + rms * rms, 0);
  const activeRms = Math.sqrt(activeEnergy / activeFrames.length);
  if (activeRms < 0.008) throw new SpeechAudioQualityError("quiet");

  const padding = Math.round(sampleRate * 0.12);
  const firstSample = Math.max(0, activeFrames[0].index * frameLength - padding);
  const lastSample = Math.min(
    samples.length,
    (activeFrames[activeFrames.length - 1].index + 1) * frameLength + padding,
  );
  return samples.slice(firstSample, lastSample);
}
