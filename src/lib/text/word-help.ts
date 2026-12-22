export const wordMeanings: Record<string, string> = {
  animal: "A living creature that moves and eats.",
  answer: "A reply to a question.",
  because: "Used to tell why something happens.",
  calm: "Quiet and peaceful.",
  change: "To become different.",
  friend: "A person you know and care about.",
  help: "To make something easier.",
  idea: "A thought or plan.",
  learn: "To gain new knowledge or skill.",
  read: "To look at words and understand them.",
  school: "A place where people learn.",
  sentence: "A group of words with a complete thought.",
  story: "A made-up or real account of events.",
  word: "A unit made from letters.",
};

export function splitSyllables(word: string): string {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (clean.length <= 3) return clean;
  if (clean === "friend") return "fri-end";
  if (clean.length === 4) return `${clean.slice(0, 2)}-${clean.slice(2)}`;
  if (/(?:a|e|i|o|u)[^aeiou]+[aeiou]/i.test(clean)) {
    const match = clean.match(/^(.+?[aeiou])([^aeiou]*[aeiou].*)$/i);
    if (match) return `${match[1]}-${match[2]}`;
  }
  return clean;
}
