import { db } from "./database";
import type { DocumentRecord } from "./schema";

export async function saveDocument(document: DocumentRecord): Promise<void> {
  await db.documents.put(document);
}

export async function listDocuments(): Promise<DocumentRecord[]> {
  return db.documents.orderBy("createdAt").reverse().toArray();
}

export async function getDocument(id: string): Promise<DocumentRecord | undefined> {
  return db.documents.get(id);
}

export async function deleteDocument(id: string): Promise<void> {
  await db.documents.delete(id);
}
