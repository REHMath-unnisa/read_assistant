"use client";

import { useEffect, useState } from "react";
import { getLesson } from "@/content/lessons";
import type { Lesson } from "@/content/lessons/lesson-schema";
import { LessonPlayer } from "@/components/lesson/lesson-player";

export default function LessonPage() {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      const id = new URL(window.location.href).searchParams.get("id");
      const selected = id ? getLesson(id) : undefined;
      if (selected) setLesson(selected);
      else setNotFound(true);
    });
  }, []);

  if (notFound) {
    return <section><h1>Lesson not found</h1><p>Return to Learn and choose a lesson.</p></section>;
  }
  if (!lesson) return <section><p role="status">Opening lesson…</p></section>;
  return <LessonPlayer lesson={lesson} />;
}
