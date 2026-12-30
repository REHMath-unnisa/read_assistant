"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Lesson, LessonActivity } from "@/content/lessons/lesson-schema";
import { completeLesson, deleteLessonRecording, getLessonRecording, saveLessonRecording } from "@/lib/db/lessons";
import { isAnswerValueCorrect, shuffleChoices, shuffleTiles } from "@/lib/lessons/shuffle";
import { compareSentenceWords, type SentenceComparison } from "@/lib/lessons/sentence-comparison";
import type { ReviewQuestion } from "@/lib/lessons/review-schedule";
import type { ReviewItemRecord } from "@/lib/db/schema";
import { encodePcmWav } from "@/lib/speech/encode-pcm-wav";
import { SpeechAudioQualityError, SPEECH_SAMPLE_RATE, trimSpeechSilence } from "@/lib/speech/speech-audio";
import { WHISPER_MODEL_DOWNLOAD_SIZE } from "@/lib/speech/whisper-model";
import { AudioClipButton } from "./audio-clip-button";

const questionId = "response";
const recordingActivityId = "decodable-sentence";
const SPEECH_CHECK_ENABLED = false;

type SpeechWorkerMessage =
  | { type: "progress"; progress: { status?: string; file?: string; progress?: number } }
  | { type: "result"; text: string }
  | { type: "error"; message: string };

function expectedAnswer(activity: LessonActivity): string {
  return activity.type === "decodable-sentence" ? activity.sentence : activity.answer;
}

function reviewPrompt(activity: LessonActivity): string {
  switch (activity.type) {
    case "sound-letter":
      return "Listen to the sound. Type its spelling.";
    case "blend-word":
      return "Blend the sound parts into a word.";
    case "build-word":
      return "Build the word from memory.";
    case "dictation":
      return "Listen to the word. Type what you hear.";
    case "decodable-sentence":
      return "Read this sentence again.";
  }
}

async function makeSpeechSamples(recording: Blob): Promise<Float32Array> {
  if (typeof AudioContext === "undefined" || typeof OfflineAudioContext === "undefined") {
    throw new Error("This browser cannot prepare audio for speech checking.");
  }

  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await recording.arrayBuffer());
    const sampleCount = Math.ceil(decoded.duration * SPEECH_SAMPLE_RATE);
    if (sampleCount === 0) throw new SpeechAudioQualityError("empty");
    const offline = new OfflineAudioContext(1, sampleCount, SPEECH_SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const resampled = await offline.startRendering();
    return trimSpeechSilence(new Float32Array(resampled.getChannelData(0)), resampled.sampleRate);
  } finally {
    await context.close();
  }
}

function joinAudioChunks(chunks: Float32Array[]): Float32Array {
  const samples = new Float32Array(chunks.reduce((total, chunk) => total + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    samples.set(chunk, offset);
    offset += chunk.length;
  }
  return samples;
}

export function LessonPlayer({
  lesson,
  reviewItem,
  onReviewAnswer,
}: {
  lesson: Lesson;
  reviewItem?: ReviewItemRecord;
  onReviewAnswer?: (answer: string) => Promise<void>;
}) {
  const [activityIndex, setActivityIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [tiles, setTiles] = useState<number[]>([]);
  const [preparedActivity, setPreparedActivity] = useState<{
    index: number;
    tiles: string[];
    choices: string[];
  } | null>(null);
  const [feedback, setFeedback] = useState("");
  const [answered, setAnswered] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [missed, setMissed] = useState<ReviewQuestion[]>([]);
  const [completed, setCompleted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [recording, setRecording] = useState<Blob | null>(null);
  const [recordingState, setRecordingState] = useState<"idle" | "recording">("idle");
  const [recordingMessage, setRecordingMessage] = useState("");
  const [speechState, setSpeechState] = useState<"idle" | "consent" | "loading" | "transcribing" | "ready" | "failed" | "quiet">("idle");
  const [speechMessage, setSpeechMessage] = useState("");
  const [speechProgress, setSpeechProgress] = useState<{ file: string; percent?: number } | null>(null);
  const [transcript, setTranscript] = useState("");
  const [comparison, setComparison] = useState<SentenceComparison | null>(null);
  const finishing = useRef(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const recordingChunks = useRef<Blob[]>([]);
  const pcmCapture = useRef<{
    context: AudioContext;
    source: MediaStreamAudioSourceNode;
    processor: AudioWorkletNode;
    gain: GainNode;
    samples: Float32Array[];
  } | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const audioPlayer = useRef<HTMLAudioElement>(null);
  const worker = useRef<Worker | null>(null);
  const rejectSpeech = useRef<((error: Error) => void) | null>(null);
  const speechRun = useRef(0);
  const activityHeadingId = useId();

  const currentActivityIndex = reviewItem
    ? lesson.activities.findIndex((candidate) => candidate.type === reviewItem.activityId)
    : activityIndex;
  const activity = lesson.activities[currentActivityIndex];
  const tileOrder = preparedActivity?.index === currentActivityIndex ? preparedActivity.tiles : [];
  const choiceOrder = preparedActivity?.index === currentActivityIndex ? preparedActivity.choices : [];
  const selectedTiles = tiles.map((tileIndex) => tileOrder[tileIndex] ?? "").join("");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPreparedActivity({
        index: currentActivityIndex,
        tiles: activity?.type === "build-word" ? shuffleTiles(activity.tiles) : [],
        choices: activity?.type === "sound-letter" || activity?.type === "blend-word"
          ? shuffleChoices(activity.choices)
          : [],
      });
      setTiles([]);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [activity, currentActivityIndex]);

  useEffect(() => {
    let active = true;
    getLessonRecording(lesson.id, recordingActivityId).then((saved) => {
      if (active && saved) setRecording(saved.audio);
    }).catch(() => {
      if (active) setRecordingMessage("A saved recording could not be opened from this device.");
    });
    return () => { active = false; };
  }, [lesson.id]);

  const recordingUrl = useMemo(
    () => recording ? URL.createObjectURL(recording) : "",
    [recording],
  );

  useEffect(() => () => {
    if (recordingUrl) URL.revokeObjectURL(recordingUrl);
  }, [recordingUrl]);

  useEffect(() => () => {
    speechRun.current += 1;
    worker.current?.terminate();
    recorder.current?.stop();
    stream.current?.getTracks().forEach((track) => track.stop());
    pcmCapture.current?.context.close();
    pcmCapture.current?.processor.port.close();
    pcmCapture.current = null;
  }, []);

  function recordAnswer(correct: boolean, provided: string) {
    if (answered || !activity) return;
    setAnswered(true);
    setAnswer(provided);
    if (reviewItem) {
      if (!onReviewAnswer) {
        setSaveError("The review answer could not be saved on this device.");
        return;
      }
      setFeedback(correct ? "That is right." : "Not quite. You can try this activity again.");
      setSaving(true);
      onReviewAnswer(provided)
        .catch(() => setSaveError("The review answer could not be saved on this device."))
        .finally(() => setSaving(false));
      return;
    }
    if (correct) {
      setCorrectCount((count) => count + 1);
      setFeedback("That is right. Keep going.");
      return;
    }

    const missedItem: ReviewQuestion = {
      lessonId: lesson.id,
      activityId: activity.type,
      questionId,
      prompt: reviewPrompt(activity),
      answer: expectedAnswer(activity),
      ...((activity.type === "sound-letter" || activity.type === "blend-word")
        ? { choices: activity.choices }
        : {}),
      ...((activity.type === "sound-letter")
        ? { audioFile: activity.soundClip }
        : (activity.type === "dictation" || activity.type === "build-word")
          ? { audioFile: activity.audioFile }
          : {}),
    };
    setMissed((items) => [...items, missedItem]);
    setFeedback(`Not quite. The answer is ${expectedAnswer(activity)}. This item is ready to review.`);
  }

  function checkAnswer(provided: string) {
    if (!activity || activity.type === "decodable-sentence") return;
    recordAnswer(isAnswerValueCorrect(provided, expectedAnswer(activity)), provided);
  }

  function finishLesson() {
    if (finishing.current) return;
    finishing.current = true;
    setSaving(true);
    setSaveError("");
    completeLesson(lesson.id, correctCount, missed)
      .then(() => setCompleted(true))
      .catch(() => {
        finishing.current = false;
        setSaveError("Progress could not be saved on this device. Please try again.");
      })
      .finally(() => setSaving(false));
  }

  function nextActivity() {
    if (currentActivityIndex + 1 >= lesson.activities.length) {
      finishLesson();
      return;
    }
    setActivityIndex((index) => index + 1);
    setAnswer("");
    setTiles([]);
    setFeedback("");
    setAnswered(false);
    setSpeechState("idle");
    setSpeechMessage("");
    setComparison(null);
    setTranscript("");
  }

  function tryReviewActivityAgain() {
    setAnswer("");
    setTiles([]);
    setFeedback("");
    setAnswered(false);
    setSaveError("");
    setSpeechState("idle");
    setSpeechMessage("");
    setSpeechProgress(null);
    setComparison(null);
    setTranscript("");
    setPreparedActivity({
      index: currentActivityIndex,
      tiles: activity?.type === "build-word" ? shuffleTiles(activity.tiles) : [],
      choices: activity?.type === "sound-letter" || activity?.type === "blend-word"
        ? shuffleChoices(activity.choices)
        : [],
    });
    if (activity?.type === "decodable-sentence") retryReading();
  }

  async function startRecording() {
    setRecordingMessage("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setRecordingMessage("Recording is not available in this browser. You can continue without scoring.");
      return;
    }

    let nextStream: MediaStream | null = null;
    try {
      const microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
      nextStream = microphone;
      let nextRecorder: MediaRecorder | null = null;
      let capture: typeof pcmCapture.current = null;
      if (typeof AudioContext !== "undefined") {
        let context: AudioContext | null = null;
        try {
          context = new AudioContext({ sampleRate: SPEECH_SAMPLE_RATE, latencyHint: "interactive" });
          await context.resume();
          await context.audioWorklet.addModule("/workers/pcm-capture.worklet.js");
          const source = context.createMediaStreamSource(microphone);
          const processor = new AudioWorkletNode(context, "pcm-capture", {
            channelCount: 1,
            channelCountMode: "explicit",
            channelInterpretation: "speakers",
          });
          const gain = context.createGain();
          gain.gain.value = 0;
          capture = { context, source, processor, gain, samples: [] };
          processor.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
            capture?.samples.push(new Float32Array(event.data));
          };
          source.connect(processor);
          processor.connect(gain);
          gain.connect(context.destination);
        } catch (error) {
          if (context) await context.close();
          console.error("PCM microphone capture unavailable:", error);
        }
      }
      if (!capture && typeof MediaRecorder !== "undefined") nextRecorder = new MediaRecorder(microphone);
      if (!nextRecorder && !capture) throw new Error("This browser cannot record audio.");
      stream.current = microphone;
      recorder.current = nextRecorder;
      pcmCapture.current = capture;
      recordingChunks.current = [];
      if (nextRecorder) {
        nextRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) recordingChunks.current.push(event.data);
        };
        nextRecorder.onerror = () => {
          setRecordingMessage("The recording stopped because of a microphone problem. You can try again or continue without scoring.");
          if (nextRecorder.state === "recording") nextRecorder.stop();
        };
      }
      const finishRecording = () => {
        const audioCapture = pcmCapture.current;
        pcmCapture.current = null;
        audioCapture?.source.disconnect();
        audioCapture?.processor.disconnect();
        audioCapture?.processor.port.close();
        audioCapture?.gain.disconnect();
        const clip = audioCapture
          ? encodePcmWav(joinAudioChunks(audioCapture.samples), audioCapture.context.sampleRate)
          : new Blob(recordingChunks.current, { type: nextRecorder?.mimeType || "audio/webm" });
        void audioCapture?.context.close();
        microphone.getTracks().forEach((track) => track.stop());
        stream.current = null;
        recorder.current = null;
        setRecordingState("idle");
        if (clip.size === 0) {
          setRecordingMessage("No audio was recorded. You can try again or continue without scoring.");
          return;
        }
        setRecording(clip);
        saveLessonRecording(lesson.id, recordingActivityId, clip).catch(() => {
          setRecordingMessage("The recording can play here, but could not be saved on this device.");
        });
      };
      if (nextRecorder) {
        nextRecorder.onstop = finishRecording;
        nextRecorder.start();
      }
      cancelSpeechCheck("");
      setSpeechMessage("");
      setSpeechProgress(null);
      setComparison(null);
      setTranscript("");
      setRecording(null);
      deleteLessonRecording(lesson.id, recordingActivityId).catch(() => {
        setRecordingMessage("The old recording could not be replaced on this device.");
      });
      audioPlayer.current?.pause();
      setRecordingState("recording");
    } catch (error) {
      nextStream?.getTracks().forEach((track) => track.stop());
      pcmCapture.current?.context.close();
      pcmCapture.current = null;
      stream.current = null;
      setRecordingMessage(error instanceof Error && error.name === "NotAllowedError"
        ? "Microphone access was not allowed. You can continue without scoring."
        : "The microphone is not available. You can continue without scoring.");
    }
  }

  function stopRecording() {
    if (recorder.current?.state === "recording") recorder.current.stop();
    else if (pcmCapture.current) {
      const audioCapture = pcmCapture.current;
      pcmCapture.current = null;
      audioCapture.source.disconnect();
      audioCapture.processor.disconnect();
      audioCapture.processor.port.close();
      audioCapture.gain.disconnect();
      const clip = encodePcmWav(joinAudioChunks(audioCapture.samples), audioCapture.context.sampleRate);
      void audioCapture.context.close();
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
      setRecordingState("idle");
      if (clip.size <= 44) {
        setRecordingMessage("No audio was recorded. You can try again or continue without scoring.");
        return;
      }
      setRecording(clip);
      saveLessonRecording(lesson.id, recordingActivityId, clip).catch(() => {
        setRecordingMessage("The recording can play here, but could not be saved on this device.");
      });
    }
  }

  function cancelSpeechCheck(message = "The speech check was canceled. You can try again or continue without scoring.") {
    speechRun.current += 1;
    worker.current?.terminate();
    worker.current = null;
    rejectSpeech.current?.(new Error("Speech check canceled."));
    rejectSpeech.current = null;
    setSpeechState("idle");
    setSpeechMessage(message);
    setSpeechProgress(null);
  }

  function requestTranscription(samples: Float32Array): Promise<string> {
    const speechWorker = worker.current ?? new Worker(
      new URL("../../workers/whisper.worker.js", import.meta.url),
      { type: "module" },
    );
    worker.current = speechWorker;

    return new Promise((resolve, reject) => {
      rejectSpeech.current = reject;
      speechWorker.onmessage = (event: MessageEvent<SpeechWorkerMessage>) => {
        const message = event.data;
        if (message.type === "progress") {
          setSpeechState("loading");
          setSpeechProgress({
            file: message.progress.file ?? "Speech model files",
            ...(typeof message.progress.progress === "number"
              ? { percent: Math.round(message.progress.progress) }
              : {}),
          });
        } else if (message.type === "result") {
          rejectSpeech.current = null;
          resolve(message.text);
        } else {
          rejectSpeech.current = null;
          reject(new Error(message.message));
        }
      };
      speechWorker.onerror = (event) => {
        speechWorker.terminate();
        if (worker.current === speechWorker) worker.current = null;
        rejectSpeech.current = null;
        reject(new Error(event.message || "The on-device speech check is unavailable."));
      };
      speechWorker.postMessage({
        type: "transcribe",
        audio: samples,
        sampleRate: SPEECH_SAMPLE_RATE,
        channels: 1,
      });
    });
  }

  async function startSpeechCheck() {
    if (!SPEECH_CHECK_ENABLED || !recording) return;
    const run = ++speechRun.current;
    setSpeechState("loading");
    setSpeechMessage("Preparing your recording on this device.");
    setSpeechProgress(null);
    setComparison(null);

    try {
      const samples = await makeSpeechSamples(recording);
      if (run !== speechRun.current) return;
      setSpeechMessage("");
      setSpeechState("transcribing");
      const spoken = await requestTranscription(samples);
      if (run !== speechRun.current || !activity || activity.type !== "decodable-sentence") return;
      setTranscript(spoken);
      setComparison(compareSentenceWords(activity.sentence, spoken));
      setSpeechState("ready");
      setSpeechMessage("The speech check can make mistakes. Check the words below.");
    } catch (error) {
      if (run !== speechRun.current) return;
      if (error instanceof SpeechAudioQualityError) {
        setSpeechState("quiet");
        setSpeechMessage(error.reason === "empty"
          ? "No sound was captured. Please record the sentence again."
          : "I could not hear enough speech. Please try again and speak clearly into the microphone.");
        return;
      }
      console.error("On-device speech check failed:", error);
      setSpeechState("failed");
      setSpeechMessage(error instanceof Error && error.message !== "Speech check canceled."
        ? "The on-device speech check is not available. You can play your recording or continue without scoring."
        : "The on-device speech check is not available. You can play your recording or continue without scoring.");
    }
  }

  function retryReading() {
    cancelSpeechCheck("");
    setComparison(null);
    setTranscript("");
    setRecording(null);
    if (audioPlayer.current) {
      audioPlayer.current.pause();
      audioPlayer.current.currentTime = 0;
    }
    deleteLessonRecording(lesson.id, recordingActivityId).catch(() => {
      setRecordingMessage("The old recording could not be removed from this device.");
    });
  }

  function commitSentenceResult() {
    if (!comparison || !activity || activity.type !== "decodable-sentence") return;
    recordAnswer(comparison.allMatched, transcript);
  }

  function continueWithoutScore() {
    if (answered) return;
    setAnswered(true);
    setFeedback("That is okay. This sentence was not counted.");
  }

  if (completed) {
    return (
      <section className="lesson-complete" aria-labelledby="complete-heading">
        <h1 id="complete-heading">Lesson complete</h1>
        <p>You answered {correctCount} of {lesson.activities.length} activities correctly.</p>
        <p>{missed.length > 0 ? `${missed.length} item${missed.length === 1 ? "" : "s"} added to review. They are ready now.` : "No items were added to review."}</p>
        <div className="lesson-actions">
          <Link className="lesson-link" href="/learn"><span aria-hidden="true">←</span> Return to Learn</Link>
          {missed.length > 0 && <Link className="lesson-link" href="/learn#review-heading"><span aria-hidden="true">↻</span> Review items</Link>}
        </div>
      </section>
    );
  }

  if (!activity) {
    return <section><h1>Lesson unavailable</h1><p>This lesson has no activities to show.</p></section>;
  }

  return (
    <section className="lesson-player" aria-labelledby={reviewItem ? activityHeadingId : "lesson-heading"}>
      {!reviewItem && (
        <>
          <Link href="/learn" className="back-link">← Back to Learn</Link>
          <p className="lesson-stage">Stage {lesson.stage} · Sample lesson · Not yet reviewed</p>
          <h1 id="lesson-heading">{lesson.title}</h1>
          <p>{lesson.focus}</p>
          <p className="activity-count">Activity {currentActivityIndex + 1} of {lesson.activities.length}</p>
        </>
      )}

      <section className="activity-card" aria-labelledby={activityHeadingId}>
        <h2 id={activityHeadingId}>{activity.type === "build-word" ? "Build the word" : activity.prompt}</h2>
        {activity.type === "sound-letter" && (
          <>
            <AudioClipButton fileName={activity.soundClip} />
            {choiceOrder.length === 0 ? <p>Getting the choices ready.</p> : (
              <div className="choice-buttons" role="group" aria-label="Answer choices">
                {choiceOrder.map((choice, index) => (
                  <button type="button" key={`${choice}-${index}`} disabled={answered} onClick={() => checkAnswer(choice)}>
                    <span aria-hidden="true">○</span> Choose {choice}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {activity.type === "blend-word" && (
          <>
            <p className="sound-parts">{activity.sounds.map((sound, index) => <span key={`${sound}-${index}`}>{sound}</span>)}</p>
            {choiceOrder.length === 0 ? <p>Getting the choices ready.</p> : (
              <div className="choice-buttons" role="group" aria-label="Answer choices">
                {choiceOrder.map((choice, index) => (
                  <button type="button" key={`${choice}-${index}`} disabled={answered} onClick={() => checkAnswer(choice)}>
                    <span aria-hidden="true">○</span> Choose {choice}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {activity.type === "build-word" && (
          <>
            <AudioClipButton fileName={activity.audioFile} label="Hear the word" />
            <p className="built-word" aria-live="polite">{selectedTiles || "Choose tiles to build the word."}</p>
            <div className="tile-buttons" role="group" aria-label="Letter tiles">
              {tileOrder.map((tile, index) => (
                <button type="button" key={`${tile}-${index}`} disabled={answered || tiles.includes(index)} onClick={() => setTiles((current) => [...current, index])}>
                  <span aria-hidden="true">＋</span> {tile}
                </button>
              ))}
            </div>
            <div className="lesson-actions">
              <button type="button" disabled={answered || tiles.length === 0} onClick={() => setTiles([])}>
                <span aria-hidden="true">↺</span> Clear tiles
              </button>
              <button type="button" disabled={answered || tiles.length === 0} onClick={() => checkAnswer(selectedTiles)}>
                <span aria-hidden="true">✓</span> Check word
              </button>
            </div>
          </>
        )}
        {activity.type === "dictation" && (
          <>
            <AudioClipButton fileName={activity.audioFile} />
            <form className="dictation-form" onSubmit={(event) => {
              event.preventDefault();
              checkAnswer(answer);
            }}>
              <label htmlFor="dictation-answer">Type the word you heard</label>
              <input id="dictation-answer" value={answer} disabled={answered} onChange={(event) => setAnswer(event.target.value)} />
              <button type="submit" disabled={answered || !answer.trim()}><span aria-hidden="true">✓</span> Check word</button>
            </form>
          </>
        )}
        {activity.type === "decodable-sentence" && (
          <>
            <p className="decodable-sentence">{activity.sentence}</p>
            {recordingState === "recording" ? (
              <button type="button" onClick={stopRecording}><span aria-hidden="true">■</span> Stop recording</button>
            ) : (
              <button type="button" disabled={answered} onClick={() => void startRecording()}>
                <span aria-hidden="true">●</span> {recording ? "Record again" : "Record reading"}
              </button>
            )}
            {recording && recordingState !== "recording" && (
              <div className="recording-actions">
                <button type="button" disabled={answered} onClick={() => {
                  void audioPlayer.current?.play().catch(() => {
                    setRecordingMessage("The recording could not be played. You can continue without scoring.");
                  });
                }}>
                  <span aria-hidden="true">▶</span> Play back
                </button>
                <button type="button" disabled={answered} onClick={retryReading}>
                  <span aria-hidden="true">↺</span> Try again
                </button>
                <audio ref={audioPlayer} src={recordingUrl || undefined} preload="none" aria-label="Your recording" hidden />
              </div>
            )}
            {SPEECH_CHECK_ENABLED && recording && !answered && speechState === "idle" && (
              <button type="button" onClick={() => setSpeechState("consent")}>
                <span aria-hidden="true">✓</span> Check my reading
              </button>
            )}
            {SPEECH_CHECK_ENABLED && speechState === "consent" && !answered && (
              <div className="speech-consent">
                <p>The on-device speech checker downloads {WHISPER_MODEL_DOWNLOAD_SIZE} once. Your recording stays on this device. Do you want to download it?</p>
                <div className="lesson-actions">
                  <button type="button" onClick={() => void startSpeechCheck()}>
                    <span aria-hidden="true">↓</span> Download and check
                  </button>
                  <button type="button" onClick={() => setSpeechState("idle")}>
                    <span aria-hidden="true">×</span> Not now
                  </button>
                </div>
              </div>
            )}
            {SPEECH_CHECK_ENABLED && (speechState === "loading" || speechState === "transcribing") && !answered && (
              <div className="speech-progress" role="status" aria-live="polite">
                <p>{speechState === "loading" ? "Loading the on-device speech checker." : "Checking your reading on this device."}</p>
                {speechProgress && (
                  <p>
                    {speechProgress.file}
                    {speechProgress.percent !== undefined ? `: ${speechProgress.percent}%` : ""}
                  </p>
                )}
                {speechProgress?.percent !== undefined && (
                  <progress value={speechProgress.percent} max={100} aria-label="Speech checker download progress" />
                )}
                <button type="button" onClick={() => cancelSpeechCheck()}>
                  <span aria-hidden="true">×</span> Cancel check
                </button>
              </div>
            )}
            {SPEECH_CHECK_ENABLED && speechState === "failed" && !answered && (
              <button type="button" onClick={() => setSpeechState("consent")}>
                <span aria-hidden="true">↺</span> Try speech check again
              </button>
            )}
            {SPEECH_CHECK_ENABLED && speechState === "quiet" && !answered && (
              <button type="button" onClick={retryReading}>
                <span aria-hidden="true">↺</span> Try recording again
              </button>
            )}
            {SPEECH_CHECK_ENABLED && comparison && !answered && (
              <>
                <p>The speech check may not hear every word. You can try again or continue without scoring.</p>
                <ol className="word-check">
                  {comparison.words.map((word, index) => (
                    <li key={`${word.expected}-${word.heard ?? ""}-${index}`}>
                      {word.status === "matched" && (
                        <><span aria-hidden="true">✓</span> Matched: {word.expected}
                          {word.heard && word.heard.toLowerCase() !== word.expected.toLowerCase()
                            ? ` (heard ${word.heard})`
                            : ""}</>
                      )}
                      {word.status === "missed" && <><span aria-hidden="true">○</span> Missed: {word.expected}</>}
                      {word.status === "different" && (
                        <><span aria-hidden="true">↔</span> Sounded different: {word.expected
                          ? `expected ${word.expected}; heard ${word.heard}`
                          : `heard extra word ${word.heard}`}</>
                      )}
                    </li>
                  ))}
                </ol>
                <button type="button" onClick={commitSentenceResult}>
                  <span aria-hidden="true">{comparison.allMatched ? "✓" : "↻"}</span>
                  {comparison.allMatched ? "Use this result" : "Count this attempt"}
                </button>
              </>
            )}
            {SPEECH_CHECK_ENABLED && speechMessage && <p role="status" aria-live="polite">{speechMessage}</p>}
            {recordingMessage && <p role="status" aria-live="polite">{recordingMessage}</p>}
            {!answered && recordingState !== "recording" && (!SPEECH_CHECK_ENABLED || (speechState !== "loading" && speechState !== "transcribing")) && (
              <button type="button" onClick={continueWithoutScore}>
                <span aria-hidden="true">→</span> Continue
              </button>
            )}
          </>
        )}

        {feedback && <p className="lesson-feedback" role="status" aria-live="polite">{feedback}</p>}
        {answered && (
          reviewItem ? (
            <button type="button" className="next-activity" onClick={tryReviewActivityAgain} disabled={saving}>
              <span aria-hidden="true">↺</span> Try this activity again
            </button>
          ) : (
            <button type="button" className="next-activity" onClick={nextActivity} disabled={saving}>
              <span aria-hidden="true">{currentActivityIndex + 1 === lesson.activities.length ? "✓" : "→"}</span>
              {saving ? "Saving…" : currentActivityIndex + 1 === lesson.activities.length ? "Finish lesson" : "Next activity"}
            </button>
          )
        )}
        {saveError && <p role="alert">{saveError}</p>}
      </section>
    </section>
  );
}
