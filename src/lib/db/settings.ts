import { db } from "./database";
import { defaultSettings, type ReadingSettings } from "./schema";

export async function loadSettings(): Promise<ReadingSettings> {
  const saved = await db.settings.get("reading");
  return saved ?? defaultSettings;
}

export async function saveSettings(settings: ReadingSettings): Promise<void> {
  await db.settings.put(settings);
}
