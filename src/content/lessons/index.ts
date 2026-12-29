import shortVowels from "./01-short-vowels-cvc.json";
import digraphs from "./02-consonant-digraphs.json";
import blends from "./03-blends.json";
import silentE from "./04-silent-e.json";
import vowelTeams from "./05-vowel-teams.json";
import rControlled from "./06-r-controlled-vowels.json";
import syllables from "./07-syllable-types.json";
import affixes from "./08-prefixes-suffixes.json";
import { validateLessonSet, type Lesson } from "./lesson-schema";

const rawLessons: unknown[] = [
  shortVowels,
  digraphs,
  blends,
  silentE,
  vowelTeams,
  rControlled,
  syllables,
  affixes,
];

export const lessonCatalog = validateLessonSet(rawLessons);
export const lessons = lessonCatalog.lessons;

export function getLesson(id: string): Lesson | undefined {
  return lessons.find((lesson) => lesson.id === id);
}
