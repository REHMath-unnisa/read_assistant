export interface SpeechVoiceOption {
  voice: SpeechSynthesisVoice;
  label: string;
  remote: boolean;
}

export function getSpeechVoices(): SpeechVoiceOption[] {
  if (!("speechSynthesis" in window)) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((voice) => /^en(-|$)/i.test(voice.lang))
    .sort((a, b) => Number(b.localService) - Number(a.localService))
    .map((voice) => ({
      voice,
      label: `${voice.name}${voice.localService ? " (Local)" : " (Remote)"}`,
      remote: !voice.localService,
    }));
}
