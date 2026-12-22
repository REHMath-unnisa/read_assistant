export function cleanText(text: string): string {
  const lines = text
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.trim());

  let cleaned = "";
  for (const line of lines) {
    if (!line) continue;
    if (!cleaned) {
      cleaned = line;
      continue;
    }
    const previous = cleaned.trim().split(/\n/).pop() ?? "";
    if (/[.!?]["'”’)\]}]?$/.test(previous) && /^[A-Z]/.test(line)) {
      cleaned += `\n${line}`;
    } else if (/[A-Za-z0-9]$/.test(previous) && /^[a-z]/.test(line)) {
      cleaned = `${cleaned}${previous.endsWith("-") ? "" : " "}${line}`;
    } else {
      cleaned += ` ${line}`;
    }
  }

  return cleaned.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

export function splitSentences(text: string): string[] {
  const matches = text.match(/[^.!?]+(?:[.!?]+["'”’)]?|$)/g);
  return (matches ?? [text]).map((sentence) => sentence.trim()).filter(Boolean);
}
