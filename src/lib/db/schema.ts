export type ThemeName = "cream" | "blue" | "green" | "dark";
export type FontName = "atkinson" | "verdana" | "arial";

export interface ReadingSettings {
  id: "reading";
  font: FontName;
  fontSize: number;
  letterSpacing: number;
  wordSpacing: number;
  lineHeight: number;
  theme: ThemeName;
}

export interface DocumentRecord {
  id: string;
  title: string;
  text: string;
  createdAt: number;
}

export interface LessonProgressRecord {
  lessonId: string;
  attempts: number;
  correct: number;
  lastSeen: number;
}

export interface LessonRecordingRecord {
  id: string;
  lessonId: string;
  activityId: string;
  audio: Blob;
  updatedAt: number;
}

export interface ReviewItemRecord {
  id: string;
  lessonId: string;
  activityId: string;
  questionId: string;
  prompt: string;
  answer: string;
  choices?: string[];
  audioFile?: string;
  wrongCount: number;
}

export const defaultSettings: ReadingSettings = {
  id: "reading",
  font: "atkinson",
  fontSize: 20,
  letterSpacing: 0.05,
  wordSpacing: 0.175,
  lineHeight: 1.5,
  theme: "cream",
};
