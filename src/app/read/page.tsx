"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deleteDocument, listDocuments, saveDocument } from "@/lib/db/documents";
import type { DocumentRecord } from "@/lib/db/schema";
import { cleanText } from "@/lib/text/clean-text";

export default function ReadPage() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setDocuments(await listDocuments());
  }

  useEffect(() => { queueMicrotask(() => void refresh()); }, []);

  async function importText() {
    if (!title.trim() || !text.trim()) {
      setMessage("Add a title and text.");
      return;
    }
    await saveDocument({
      id: crypto.randomUUID(),
      title: title.trim(),
      text: cleanText(text),
      createdAt: Date.now(),
    });
    setTitle("");
    setText("");
    setMessage("Text saved on this device.");
    await refresh();
  }

  async function importFile(file: File) {
    setBusy(true);
    setMessage("");
    try {
      let extracted = "";
      if (file.type === "text/plain" || file.name.toLowerCase().endsWith(".txt")) {
        extracted = await file.text();
      } else if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const source = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
        const pages: string[] = [];
        for (let pageNumber = 1; pageNumber <= source.numPages; pageNumber += 1) {
          const page = await source.getPage(pageNumber);
          const content = await page.getTextContent();
          pages.push(content.items
            .map((item) => ("str" in item ? item.str : ""))
            .join(" "));
        }
        extracted = pages.join("\n");
        if (extracted.trim().length < 20) {
          setMessage("This PDF appears to be scanned and has no readable text.");
          return;
        }
      } else {
        setMessage("Choose a TXT or PDF file.");
        return;
      }
      await saveDocument({
        id: crypto.randomUUID(),
        title: file.name.replace(/\.(txt|pdf)$/i, ""),
        text: cleanText(extracted),
        createdAt: Date.now(),
      });
      setMessage("File saved on this device.");
      await refresh();
    } catch {
      setMessage("The file could not be read.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <h1>Read</h1>
      <div className="reader-layout">
        <section className="panel" aria-labelledby="import-heading">
          <h2 id="import-heading">Add text</h2>
          <label>Title<input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
          <label>Paste text<textarea rows={8} value={text} onChange={(event) => setText(event.target.value)} /></label>
          <button type="button" onClick={importText}>Save text</button>
          <label className="file-label">Upload TXT or PDF
            <input type="file" accept=".txt,.pdf,text/plain,application/pdf" disabled={busy} onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importFile(file);
              event.currentTarget.value = "";
            }} />
          </label>
          {busy && <p role="status">Reading the file…</p>}
          {message && <p role="status" aria-live="polite">{message}</p>}
        </section>
        <section className="panel" aria-labelledby="library-heading">
          <h2 id="library-heading">Your library</h2>
          {documents.length === 0 ? <p>No saved text yet.</p> : (
            <ul className="document-list">
              {documents.map((document) => (
                <li key={document.id}>
                  <Link href={`/read/view?id=${encodeURIComponent(document.id)}`}>{document.title}</Link>
                  <button type="button" className="small-button" onClick={async () => {
                    await deleteDocument(document.id);
                    await refresh();
                  }}>Delete</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}
