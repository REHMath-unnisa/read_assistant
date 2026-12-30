"use client";

import { useRef, useState } from "react";

export function AudioClipButton({ fileName, label = "Play recorded sound" }: { fileName: string; label?: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [message, setMessage] = useState("");

  async function playClip() {
    setMessage("");
    const player = audio.current;
    if (!player) {
      setMessage(`Audio clip ${fileName} is not available. You can still continue.`);
      return;
    }
    player.currentTime = 0;
    try {
      await player.play();
      setMessage("Playing recorded audio.");
    } catch {
      setMessage(`Audio clip ${fileName} is missing or could not be played. You can still continue.`);
    }
  }

  return (
    <div className="clip-control">
      <button type="button" onClick={() => void playClip()}>
        <span aria-hidden="true">▶</span> {label}
      </button>
      <audio
        ref={audio}
        src={`/audio/${fileName}`}
        preload="none"
        aria-hidden="true"
        onError={() => setMessage(`Audio clip ${fileName} is missing or could not be played. You can still continue.`)}
      />
      {message && <p role="status" aria-live="polite">{message}</p>}
    </div>
  );
}
