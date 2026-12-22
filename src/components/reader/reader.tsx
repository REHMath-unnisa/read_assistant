"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { DocumentRecord } from "@/lib/db/schema";
import { splitSentences } from "@/lib/text/clean-text";
import { splitSyllables, wordMeanings } from "@/lib/text/word-help";
import { getSpeechVoices, type SpeechVoiceOption } from "@/lib/speech/speech";
import { sentenceHighlightClass, SpeechPlayback, type PlaybackState, type SpeechEngine } from "@/lib/speech/playback";

const idlePlayback: PlaybackState = {
  sentenceIndex: 0,
  wordIndex: -1,
  sentenceActive: false,
  playing: false,
  paused: false,
  boundarySeen: false,
};

export function Reader({ document }: { document: DocumentRecord }) {
  const sentences = useMemo(() => splitSentences(document.text), [document.text]);
  const [playback, setPlayback] = useState(idlePlayback);
  const [speed, setSpeed] = useState(1);
  const [voices, setVoices] = useState<SpeechVoiceOption[]>([]);
  const [voiceName, setVoiceName] = useState("");
  const [focusMode, setFocusMode] = useState(false);
  const [ruler, setRuler] = useState(false);
  const [selectedWord, setSelectedWord] = useState("");
  const playbackRef = useRef<SpeechPlayback | null>(null);
  const selectedVoiceRef = useRef<SpeechSynthesisVoice | undefined>(undefined);

  useEffect(() => {
    const loadVoices = () => setVoices(getSpeechVoices());
    loadVoices();
    window.speechSynthesis?.addEventListener("voiceschanged", loadVoices);
    return () => window.speechSynthesis?.removeEventListener("voiceschanged", loadVoices);
  }, []);

  useEffect(() => {
    globalThis.document.documentElement.dataset.focusMode = focusMode ? "true" : "false";
    return () => {
      globalThis.document.documentElement.dataset.focusMode = "false";
    };
  }, [focusMode]);

  useEffect(() => {
    const engine: SpeechEngine = {
      speak: (text, rate, events) => {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = Number(rate);
        utterance.voice = selectedVoiceRef.current ?? null;
        utterance.onboundary = (event) => events.onBoundary(event.charIndex);
        utterance.onend = events.onEnd;
        utterance.onerror = events.onError;
        window.speechSynthesis.speak(utterance);
      },
      pause: () => window.speechSynthesis.pause(),
      resume: () => window.speechSynthesis.resume(),
      cancel: () => window.speechSynthesis.cancel(),
    };
    const controller = new SpeechPlayback(sentences, engine);
    playbackRef.current = controller;
    const unsubscribe = controller.subscribe(setPlayback);
    let active = true;
    queueMicrotask(() => {
      if (active) setPlayback(controller.getState());
    });
    return () => {
      active = false;
      unsubscribe();
      controller.dispose();
      playbackRef.current = null;
    };
  }, [sentences]);

  function setPlaybackSpeed(value: number) {
    setSpeed(value);
    playbackRef.current?.setRate(value);
  }

  function renderClickableText(text: string, sentenceMode = false) {
    const words = text.split(/(\s+)/);
    let spokenWordIndex = -1;
    return words.map((part, index) => {
      if (/^\s+$/.test(part)) return part;
      spokenWordIndex += 1;
      const clean = part.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "");
      const current = sentenceMode && spokenWordIndex === playback.wordIndex;
      return (
        <button
          type="button"
          key={`${part}-${index}`}
          className={`word-button${current ? " current-word" : ""}`}
          onClick={() => setSelectedWord(clean.toLowerCase())}
          aria-label={`Explain ${clean || part}`}
        >{part}</button>
      );
    });
  }

  function speakWord(word: string) {
    playbackRef.current?.stop();
    if (!word || !("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.rate = 0.6;
    utterance.voice = selectedVoiceRef.current ?? null;
    window.speechSynthesis.speak(utterance);
  }

  const selectedMeaning = selectedWord ? wordMeanings[selectedWord] : undefined;
  const selectedRemote = voices.find((option) => option.voice.name === voiceName)?.remote;
  const currentSentence = sentences[playback.sentenceIndex] ?? "";
  return (
    <section className={focusMode ? "reader focus-reader" : "reader"}>
      <header className="reader-heading">
        <h1>{document.title}</h1>
        <button type="button" onClick={() => setFocusMode((value) => !value)}>{focusMode ? "Exit focus" : "Focus mode"}</button>
      </header>

      <div className="reader-controls" aria-label="Read aloud controls">
        <button type="button" onClick={() => playbackRef.current?.toggle()}>{playback.paused ? "Resume" : playback.playing ? "Pause" : "Play"}</button>
        <button type="button" onClick={() => playbackRef.current?.back()}>Back one sentence</button>
        <label>Speed
          <input type="range" min="0.6" max="1.4" step="0.1" value={speed} onChange={(event) => setPlaybackSpeed(Number(event.target.value))} />
          <span>{speed.toFixed(1)}x</span>
        </label>
        <label>Voice
          <select value={voiceName} onChange={(event) => {
            setVoiceName(event.target.value);
            selectedVoiceRef.current = voices.find((option) => option.voice.name === event.target.value)?.voice;
          }}>
            <option value="">Browser default</option>
            {voices.map((option) => <option key={option.voice.name} value={option.voice.name}>{option.label}</option>)}
          </select>
        </label>
        {selectedRemote && <p className="warning">This voice may send text to a remote service.</p>}
      </div>

      {focusMode ? (
        <div className="focus-content">
          {ruler && <p className="line-ruler" aria-hidden="true">Ruler</p>}
          <p className={`focused-text ${sentenceHighlightClass(playback, playback.sentenceIndex)}${ruler ? " ruler-text" : ""}`}>
            {renderClickableText(currentSentence, playback.sentenceActive)}
          </p>
          <div className="focus-actions">
            <button type="button" onClick={() => playbackRef.current?.goTo(playback.sentenceIndex - 1)}>Previous</button>
            <button type="button" onClick={() => playbackRef.current?.goTo(playback.sentenceIndex + 1)}>Next</button>
          </div>
          <label className="radio-label"><input type="checkbox" checked={ruler} onChange={(event) => setRuler(event.target.checked)} />Line ruler</label>
        </div>
      ) : (
        <article className="reader-text" aria-label="Document text">
          {sentences.map((sentence, index) => {
            const isCurrent = index === playback.sentenceIndex;
            return (
              <p key={`${index}-${sentence.slice(0, 20)}`} className={sentenceHighlightClass(playback, index)}>
                {renderClickableText(sentence, isCurrent && playback.sentenceActive)}
              </p>
            );
          })}
        </article>
      )}

      {selectedWord && (
        <aside className="word-panel" aria-labelledby="word-heading">
          <h2 id="word-heading">{selectedWord}</h2>
          <p><strong>Sounds:</strong> {splitSyllables(selectedWord)}</p>
          <p>{selectedMeaning ?? "Meaning is not in the bundled word list."}</p>
          <button type="button" onClick={() => speakWord(selectedWord)}>Hear slowly</button>
        </aside>
      )}
    </section>
  );
}
