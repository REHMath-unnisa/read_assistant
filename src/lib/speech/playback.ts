export interface SpeechEvents {
  onBoundary: (charIndex: number) => void;
  onEnd: () => void;
  onError: () => void;
}

export interface SpeechEngine {
  speak: (text: string, rate: number, events: SpeechEvents) => void;
  pause: () => void;
  resume: () => void;
  cancel: () => void;
}

export interface PlaybackState {
  sentenceIndex: number;
  wordIndex: number;
  sentenceActive: boolean;
  playing: boolean;
  paused: boolean;
  boundarySeen: boolean;
}

const initialPlaybackState: PlaybackState = {
  sentenceIndex: 0,
  wordIndex: -1,
  sentenceActive: false,
  playing: false,
  paused: false,
  boundarySeen: false,
};

export function wordIndexAt(text: string, charIndex: number): number {
  const words = [...text.matchAll(/\S+/g)];
  const index = words.findIndex((match) => {
    const start = match.index ?? 0;
    return start <= charIndex && charIndex < start + match[0].length;
  });
  return index < 0 ? -1 : index;
}

export function sentenceHighlightClass(state: PlaybackState, sentenceIndex: number): string {
  if (!state.sentenceActive || sentenceIndex !== state.sentenceIndex) return "";
  return state.boundarySeen ? "active-sentence" : "active-sentence sentence-fallback";
}

export class SpeechPlayback {
  private state: PlaybackState = initialPlaybackState;
  private generation = 0;
  private rate: number;
  private readonly listeners = new Set<(state: PlaybackState) => void>();

  constructor(private readonly sentences: string[], private readonly engine: SpeechEngine, rate = 1) {
    this.rate = rate;
  }

  getState(): PlaybackState {
    return this.state;
  }

  subscribe(listener: (state: PlaybackState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setRate(rate: number): void {
    this.rate = rate;
    if (this.state.playing && !this.state.paused) {
      const index = this.state.sentenceIndex;
      this.invalidateCurrentUtterance();
      this.startSentence(index);
    }
  }

  toggle(): void {
    if (this.state.playing && !this.state.paused) {
      this.engine.pause();
      this.update({ ...this.state, paused: true });
      return;
    }

    if (this.state.playing && this.state.paused) {
      const index = this.state.sentenceIndex;
      this.invalidateCurrentUtterance();
      this.startSentence(index);
      return;
    }

    this.startSentence(this.state.sentenceIndex);
  }

  back(): void {
    const index = Math.max(0, this.state.sentenceIndex - 1);
    this.invalidateCurrentUtterance();
    this.startSentence(index);
  }

  goTo(index: number): void {
    const boundedIndex = Math.max(0, Math.min(this.sentences.length - 1, index));
    if (this.state.playing) {
      this.invalidateCurrentUtterance();
      this.startSentence(boundedIndex);
      return;
    }
    this.update({ ...this.state, sentenceIndex: boundedIndex, wordIndex: -1, sentenceActive: false, boundarySeen: false });
  }

  stop(): void {
    this.invalidateCurrentUtterance();
    this.update({ ...this.state, sentenceActive: false, playing: false, paused: false, wordIndex: -1 });
  }

  dispose(): void {
    this.invalidateCurrentUtterance();
    this.listeners.clear();
  }

  private startSentence(index: number): void {
    const sentence = this.sentences[index];
    if (!sentence) {
      this.update({ ...this.state, sentenceIndex: index, sentenceActive: false, playing: false, paused: false });
      return;
    }

    const token = ++this.generation;
    this.update({
      sentenceIndex: index,
      wordIndex: -1,
      sentenceActive: true,
      playing: true,
      paused: false,
      boundarySeen: false,
    });

    this.engine.speak(sentence, this.rate, {
      onBoundary: (charIndex) => {
        if (token !== this.generation) return;
        this.update({
          ...this.state,
          wordIndex: wordIndexAt(sentence, charIndex),
          boundarySeen: true,
        });
      },
      onEnd: () => {
        if (token !== this.generation) return;
        if (index + 1 < this.sentences.length) {
          this.startSentence(index + 1);
        } else {
          this.update({ ...this.state, sentenceActive: false, playing: false, paused: false });
        }
      },
      onError: () => {
        if (token !== this.generation) return;
        this.update({ ...this.state, sentenceActive: false, playing: false, paused: false });
      },
    });
  }

  private invalidateCurrentUtterance(): void {
    this.generation += 1;
    this.engine.cancel();
  }

  private update(state: PlaybackState): void {
    this.state = state;
    for (const listener of this.listeners) listener(state);
  }
}
