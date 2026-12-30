export type SentenceWordResult = {
  expected: string;
  heard?: string;
  status: "matched" | "missed" | "different";
};

export interface SentenceComparison {
  words: SentenceWordResult[];
  allMatched: boolean;
}

const homophoneGroups = [
  ["to", "too", "two"],
  ["there", "their", "they're"],
  ["your", "you're"],
  ["its", "it's"],
  ["hear", "here"],
  ["one", "won"],
  ["know", "no"],
  ["see", "sea"],
  ["be", "bee"],
  ["for", "four", "fore"],
  ["by", "buy", "bye"],
  ["sun", "son"],
  ["blue", "blew"],
  ["new", "knew"],
  ["whole", "hole"],
  ["week", "weak"],
  ["pair", "pear"],
  ["meet", "meat"],
  ["flower", "flour"],
  ["night", "knight"],
  ["plain", "plane"],
  ["road", "rode"],
  ["tail", "tale"],
  ["break", "brake"],
  ["mail", "male"],
  ["peace", "piece"],
  ["wear", "where", "ware"],
  ["sell", "cell"],
  ["dear", "deer"],
  ["allowed", "aloud"],
  ["which", "witch"],
  ["weather", "whether"],
  ["stair", "stare"],
  ["fair", "fare"],
  ["course", "coarse"],
  ["sail", "sale"],
  ["waist", "waste"],
];
const homophoneCanonical = new Map(
  homophoneGroups.flatMap((group) => {
    const canonical = normalize(group[0]);
    return group.map((word) => [normalize(word), canonical] as const);
  }),
);

export function compareSentenceWords(expected: string, heard: string): SentenceComparison {
  const expectedWords = tokenize(expected);
  const heardWords = tokenize(heard);
  const costs = Array.from({ length: expectedWords.length + 1 }, () =>
    Array<number>(heardWords.length + 1).fill(0),
  );

  for (let row = 0; row <= expectedWords.length; row += 1) costs[row][0] = row;
  for (let column = 0; column <= heardWords.length; column += 1) costs[0][column] = column;

  for (let row = 1; row <= expectedWords.length; row += 1) {
    for (let column = 1; column <= heardWords.length; column += 1) {
      const substitution = costs[row - 1][column - 1] +
        (wordsMatch(expectedWords[row - 1], heardWords[column - 1]) ? 0 : 1);
      costs[row][column] = Math.min(
        substitution,
        costs[row - 1][column] + 1,
        costs[row][column - 1] + 1,
      );
    }
  }

  const results: SentenceWordResult[] = [];
  let row = expectedWords.length;
  let column = heardWords.length;

  while (row > 0 || column > 0) {
    if (
      row > 0 &&
      column > 0 &&
      wordsMatch(expectedWords[row - 1], heardWords[column - 1]) &&
      costs[row][column] === costs[row - 1][column - 1]
    ) {
      results.push({ expected: expectedWords[--row], heard: heardWords[--column], status: "matched" });
    } else if (
      row > 0 &&
      column > 0 &&
      costs[row][column] === costs[row - 1][column - 1] + 1
    ) {
      results.push({ expected: expectedWords[--row], heard: heardWords[--column], status: "different" });
    } else if (row > 0 && costs[row][column] === costs[row - 1][column] + 1) {
      results.push({ expected: expectedWords[--row], status: "missed" });
    } else {
      results.push({ expected: "", heard: heardWords[--column], status: "different" });
    }
  }

  results.reverse();
  return {
    words: results,
    allMatched: expectedWords.length === heardWords.length &&
      results.length === expectedWords.length &&
      results.every((word) => word.status === "matched"),
  };
}

function wordsMatch(expected: string, heard: string): boolean {
  const expectedNormalized = normalize(expected);
  const heardNormalized = normalize(heard);
  return expectedNormalized === heardNormalized ||
    (homophoneCanonical.has(expectedNormalized) &&
      homophoneCanonical.get(expectedNormalized) === homophoneCanonical.get(heardNormalized));
}

function tokenize(sentence: string): string[] {
  return sentence.match(/[a-z0-9]+(?:['’][a-z0-9]+)*/gi) ?? [];
}

function normalize(word: string): string {
  return word.toLowerCase().replace(/[^a-z0-9]/g, "");
}
