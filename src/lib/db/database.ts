import Dexie, { type EntityTable } from "dexie";
import type {
  DocumentRecord,
  LessonProgressRecord,
  ReadingSettings,
  ReviewItemRecord,
} from "./schema";

export class ReadingDatabase extends Dexie {
  settings!: EntityTable<ReadingSettings, "id">;
  documents!: EntityTable<DocumentRecord, "id">;
  lessonProgress!: EntityTable<LessonProgressRecord, "lessonId">;
  reviewItems!: EntityTable<ReviewItemRecord, "id">;

  constructor() {
    super("dyslexia-reading-assistant");
    this.version(1).stores({
      settings: "id",
      documents: "id,createdAt",
      chunks: "id,documentId,order",
      lessonProgress: "lessonId,lastSeen",
      reviewItems: "id,lessonId,dueAt",
      benchRuns: "++id,createdAt",
    });
    this.version(2).stores({
      settings: "id",
      documents: "id,createdAt",
      chunks: "id,documentId,order",
      lessonProgress: "lessonId,lastSeen",
      reviewItems: "id,lessonId,dueAt",
      benchRuns: "++id,createdAt",
    });
  }
}

export const db = new ReadingDatabase();
