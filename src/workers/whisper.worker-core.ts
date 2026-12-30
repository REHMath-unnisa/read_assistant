import { pipeline, type AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";
import { SPEECH_SAMPLE_RATE } from "../lib/speech/speech-audio";
import { WHISPER_MODEL_ID } from "../lib/speech/whisper-model";

interface ModelProgress {
  status?: string;
  file?: string;
  progress?: number;
}

interface TranscriptionRequest {
  type: "transcribe";
  audio: Float32Array;
  sampleRate: number;
  channels: 1;
}

type WorkerMessage =
  | { type: "progress"; progress: ModelProgress }
  | { type: "result"; text: string }
  | { type: "error"; message: string };

const worker = self as unknown as {
  addEventListener(type: "message", listener: (event: MessageEvent<TranscriptionRequest>) => void): void;
  postMessage(message: WorkerMessage): void;
};

let transcriberPromise: Promise<AutomaticSpeechRecognitionPipeline> | undefined;

worker.addEventListener("message", async (event) => {
  if (event.data.type !== "transcribe") return;

  try {
    if (event.data.sampleRate !== SPEECH_SAMPLE_RATE || event.data.channels !== 1) {
      throw new Error(`Speech audio must be mono at ${SPEECH_SAMPLE_RATE} Hz.`);
    }
    if (event.data.audio.length === 0) throw new Error("The recording is empty.");

    transcriberPromise ??= pipeline("automatic-speech-recognition", WHISPER_MODEL_ID, {
      dtype: "q8",
      device: "wasm",
      progress_callback: (progress) => worker.postMessage({ type: "progress", progress }),
    });
    const transcriber = await transcriberPromise;
    const result = await transcriber(event.data.audio);
    worker.postMessage({ type: "result", text: result.text });
  } catch (error) {
    transcriberPromise = undefined;
    worker.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : "The on-device speech check is unavailable.",
    });
  }
});
