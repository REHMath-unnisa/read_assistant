"use client";

import { useEffect, useState } from "react";
import { getDocument } from "@/lib/db/documents";
import type { DocumentRecord } from "@/lib/db/schema";
import { Reader } from "@/components/reader/reader";

export default function ReaderPage() {
  const [document, setDocument] = useState<DocumentRecord | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const id = new URL(window.location.href).searchParams.get("id");
    if (!id) {
      queueMicrotask(() => setMissing(true));
      return;
    }
    getDocument(id).then((result) => {
      if (!result) setMissing(true);
      else setDocument(result);
    });
  }, []);

  if (missing) return <section><h1>Text not found</h1><p>Return to the library and open a saved text.</p></section>;
  if (!document) return <section><p role="status">Opening text…</p></section>;
  return <Reader document={document} />;
}
