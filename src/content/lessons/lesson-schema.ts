import commonWordList from "./common-words.json";

export type LessonActivity =
  | {
      type: "sound-letter";
      prompt: string;
      grapheme: string;
      soundClip: string;
      choices: string[];
      answer: string;
    }
  | {
      type: "blend-word";
      prompt: string;
      sounds: string[];
      choices: string[];
      answer: string;
    }
  | {
      type: "build-word";
      prompt: string;
      tiles: string[];
    audioFile: string;
      answer: string;
    }
  | {
      type: "dictation";
      prompt: string;
      audioFile: string;
      answer: string;
    }
  | {
      type: "decodable-sentence";
      prompt: string;
      sentence: string;
    };

export interface Lesson {
  id: string;
  stage: number;
  title: string;
  reviewed: false;
  focus: string;
  patterns: string[];
  wordBank: string[];
  activities: LessonActivity[];
}

const activityTypes = [
  "sound-letter",
  "blend-word",
  "build-word",
  "dictation",
  "decodable-sentence",
] as const;
const commonWords = new Set(commonWordList);

function isString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

function isAudioFile(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9-]+\.wav$/i.test(value);
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function isActivity(value: unknown): LessonActivity | null {
  if (!value || typeof value !== "object") return null;
  const activity = value as Record<string, unknown>;
  if (!isString(activity.prompt)) return null;

  switch (activity.type) {
    case "sound-letter":
      return hasOnlyKeys(activity, ["type", "prompt", "grapheme", "soundClip", "choices", "answer"]) &&
        isString(activity.grapheme) &&
        isAudioFile(activity.soundClip) &&
        isStringArray(activity.choices) &&
        activity.choices.length >= 2 &&
        isString(activity.answer) &&
        activity.choices.includes(activity.answer)
        ? activity as LessonActivity
        : null;
    case "blend-word":
      return hasOnlyKeys(activity, ["type", "prompt", "sounds", "choices", "answer"]) &&
        isStringArray(activity.sounds) &&
        activity.sounds.length >= 2 &&
        isStringArray(activity.choices) &&
        activity.choices.length >= 2 &&
        isString(activity.answer) &&
        activity.choices.includes(activity.answer)
        ? activity as LessonActivity
        : null;
    case "build-word":
      return hasOnlyKeys(activity, ["type", "prompt", "tiles", "audioFile", "answer"]) &&
        isStringArray(activity.tiles) &&
        activity.tiles.length >= 2 &&
        isAudioFile(activity.audioFile) &&
        isString(activity.answer) &&
        activity.tiles.join("") === activity.answer
        ? activity as LessonActivity
        : null;
    case "dictation":
      return hasOnlyKeys(activity, ["type", "prompt", "audioFile", "answer"]) &&
        isAudioFile(activity.audioFile) && isString(activity.answer)
        ? activity as LessonActivity
        : null;
    case "decodable-sentence":
      return hasOnlyKeys(activity, ["type", "prompt", "sentence"]) && isString(activity.sentence)
        ? activity as LessonActivity
        : null;
    default:
      return null;
  }
}

export function validateLesson(value: unknown, previouslyTaught: ReadonlySet<string> = new Set()): string[] {
  if (!value || typeof value !== "object") return ["Lesson must be an object."];
  const lesson = value as Record<string, unknown>;
  const errors: string[] = [];

  if (!hasOnlyKeys(lesson, ["id", "stage", "title", "reviewed", "focus", "patterns", "wordBank", "activities"])) {
    errors.push("Lesson has an unknown property.");
  }
  if (!isString(lesson.id)) errors.push("Lesson id must be a non-empty string.");
  else if (!/^[a-z0-9-]+$/.test(lesson.id)) errors.push("Lesson id must use lowercase letters, numbers, and hyphens.");
  if (!Number.isInteger(lesson.stage) || (lesson.stage as number) < 1 || (lesson.stage as number) > 8) {
    errors.push("Lesson stage must be a number from 1 to 8.");
  }
  if (!isString(lesson.title) || !isString(lesson.focus)) errors.push("Lesson title and focus are required.");
  if (lesson.reviewed !== false) errors.push("Sample lessons must have reviewed set to false.");
  if (!isStringArray(lesson.patterns) || lesson.patterns.length === 0) errors.push("Lesson patterns are required.");
  if (!isStringArray(lesson.wordBank) || lesson.wordBank.some((word) => !/^[a-z]+$/.test(word))) {
    errors.push("Lesson wordBank must contain lowercase words.");
  } else if (new Set(lesson.wordBank).size !== lesson.wordBank.length) {
    errors.push("Lesson wordBank must not contain duplicates.");
  }
  if (!Array.isArray(lesson.activities)) {
    errors.push("Lesson activities must be an array.");
    return errors;
  }

  const activities = lesson.activities.map(isActivity);
  activities.forEach((activity, index) => {
    if (!activity) errors.push(`Activity ${index + 1} is invalid.`);
  });
  const validActivities = activities.filter((activity): activity is LessonActivity => activity !== null);
  for (const type of activityTypes) {
    if (validActivities.filter((activity) => activity.type === type).length !== 1) {
      errors.push(`Lesson must have exactly one ${type} activity.`);
    }
  }
  if (validActivities.length !== activityTypes.length) {
    errors.push(`Lesson must have exactly ${activityTypes.length} valid activities.`);
  }

  if (Array.isArray(lesson.wordBank) && Array.isArray(lesson.activities)) {
    const allowedWords = new Set([...previouslyTaught, ...lesson.wordBank.map((word) => String(word).toLowerCase())]);
    for (const activity of validActivities) {
      if (activity.type !== "decodable-sentence") continue;
      const tokens = activity.sentence.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
      const unknownWords = tokens.filter((token) => !allowedWords.has(token) && !commonWords.has(token));
      if (unknownWords.length > 0) {
        errors.push(`Decodable sentence uses words not yet taught: ${[...new Set(unknownWords)].join(", ")}.`);
      }
    }
  }

  return errors;
}

export function validateLessonSet(values: readonly unknown[]): { lessons: Lesson[]; errors: string[] } {
  const lessons: Lesson[] = [];
  const errors: string[] = [];
  const knownWords = new Set<string>();

  values.forEach((value, index) => {
    const validationErrors = validateLesson(value, knownWords);
    if (validationErrors.length > 0) {
      errors.push(`Lesson ${index + 1}: ${validationErrors.join(" ")}`);
      return;
    }

    const lesson = value as Lesson;
    if (lesson.stage !== index + 1) {
      errors.push(`Lesson ${lesson.id} must be stage ${index + 1}.`);
    }
    if (lessons.some((existing) => existing.id === lesson.id)) {
      errors.push(`Lesson id ${lesson.id} is duplicated.`);
    }
    lessons.push(lesson);
    lesson.wordBank.forEach((word) => knownWords.add(word.toLowerCase()));
  });

  return { lessons, errors };
}

