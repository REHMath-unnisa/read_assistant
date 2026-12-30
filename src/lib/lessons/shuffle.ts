export function shuffleChoices<T>(values: readonly T[], random = Math.random): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function shuffleTiles<T>(values: readonly T[], random = Math.random): T[] {
  const shuffled = shuffleChoices(values, random);
  if (shuffled.length > 1 && shuffled.every((value, index) => value === values[index])) {
    shuffled.push(shuffled.shift()!);
  }
  return shuffled;
}

export function isAnswerValueCorrect(choice: string, answer: string): boolean {
  return normalize(choice) === normalize(answer);
}

function normalize(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]/g, "");
}
