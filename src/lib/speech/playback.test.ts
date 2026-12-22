import { describe, expect, it } from "vitest";
import { sentenceHighlightClass, SpeechPlayback, type SpeechEngine, type SpeechEvents } from "./playback";

class FakeSpeechEngine implements SpeechEngine {
  utterances: { text: string; rate: number; events: SpeechEvents }[] = [];
  cancels = 0;
  pauses = 0;

  speak(text: string, rate: number, events: SpeechEvents) {
    this.utterances.push({ text, rate, events });
  }

  pause() {
    this.pauses += 1;
  }

  resume() {}

  cancel() {
    this.cancels += 1;
  }
}

describe("speech playback", () => {
  it("restarts the active sentence at the numeric speed and ignores cancelled callbacks", () => {
    const engine = new FakeSpeechEngine();
    const playback = new SpeechPlayback(["First sentence.", "Second sentence."], engine);
    playback.toggle();
    const oldUtterance = engine.utterances[0];
    playback.setRate(1.3);

    expect(engine.utterances[1]).toMatchObject({ text: "First sentence.", rate: 1.3 });
    oldUtterance.events.onEnd();
    oldUtterance.events.onError();
    expect(playback.getState()).toMatchObject({ sentenceIndex: 0, playing: true });
    expect(engine.utterances).toHaveLength(2);
  });

  it("uses the latest speed when resuming and shares boundary word state with focus reading", () => {
    const engine = new FakeSpeechEngine();
    const playback = new SpeechPlayback(["The first sentence.", "The next sentence."], engine);
    playback.toggle();
    engine.utterances[0].events.onBoundary(4);
    expect(playback.getState()).toMatchObject({ sentenceIndex: 0, wordIndex: 1, boundarySeen: true });
    expect(sentenceHighlightClass(playback.getState(), 0)).toBe("active-sentence");

    playback.toggle();
    playback.setRate(0.7);
    expect(engine.utterances).toHaveLength(1);
    playback.toggle();
    expect(engine.utterances[1]).toMatchObject({ text: "The first sentence.", rate: 0.7 });
    expect(playback.getState()).toMatchObject({ sentenceIndex: 0, wordIndex: -1, playing: true, paused: false });
    expect(sentenceHighlightClass(playback.getState(), 0)).toBe("active-sentence sentence-fallback");
    expect(sentenceHighlightClass(playback.getState(), 1)).toBe("");
  });

  it("goes back one sentence and starts it immediately from playing or paused playback", () => {
    for (const pauseFirst of [false, true]) {
      const engine = new FakeSpeechEngine();
      const playback = new SpeechPlayback(["One.", "Two.", "Three."] , engine);
      playback.toggle();
      engine.utterances[0].events.onEnd();
      engine.utterances[1].events.onEnd();
      if (pauseFirst) playback.toggle();

      playback.back();

      expect(engine.utterances.at(-1)?.text).toBe("Two.");
      expect(playback.getState()).toMatchObject({ sentenceIndex: 1, playing: true, paused: false });
    }
  });
});
