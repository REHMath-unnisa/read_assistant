import Dexie, { type EntityTable } from "dexie";
import type {
  DocumentRecord,
  LessonProgressRecord,
  LessonRecordingRecord,
  ReadingSettings,
  ReviewItemRecord,
} from "./schema";
import { lessons } from "@/content/lessons";
import { migrateLegacyReviewItems } from "@/lib/lessons/review-schedule";

export class ReadingDatabase extends Dexie {
  settings!: EntityTable<ReadingSettings, "id">;
  documents!: EntityTable<DocumentRecord, "id">;
  lessonProgress!: EntityTable<LessonProgressRecord, "lessonId">;
  lessonRecordings!: EntityTable<LessonRecordingRecord, "id">;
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
    this.version(3).stores({
      settings: "id",
      documents: "id,createdAt",
      chunks: "id,documentId,order",
      lessonProgress: "lessonId,lastSeen",
      lessonRecordings: "id,lessonId",
      reviewItems: "id,lessonId,[lessonId+activityId+questionId]",
      benchRuns: "++id,createdAt",
    }).upgrade(async (transaction) => {
      const oldItems = await transaction.table("reviewItems").toArray();
      const migrated = migrateLegacyReviewItems(oldItems, lessons);
      await transaction.table("reviewItems").clear();
      if (migrated.length > 0) {
        await transaction.table("reviewItems").bulkPut(migrated);
      }
    });
  }
}

export const db = new ReadingDatabase();
