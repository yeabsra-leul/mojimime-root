// How a typed guess is compared with the secret phrase.

export const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
const stripArticle = (s: string) => s.toLowerCase().replace(/^(the|a|an)\s+/, "");
export const sameAnswer = (guess: string, phrase: string) =>
  norm(guess) === norm(phrase) || norm(stripArticle(guess)) === norm(stripArticle(phrase));

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const graphemes = (s: string) => Array.from(segmenter.segment(s), (x) => x.segment);

/** Damerau-Levenshtein distance (insert, delete, substitute, swap neighbours) over graphemes. */
export function distance(a: string[], b: string[]): number {
  const far = a.length + b.length;
  // d is offset by one so row/column 0 hold the "no earlier match" sentinel
  const d = Array.from({ length: a.length + 2 }, () => new Array<number>(b.length + 2).fill(far));
  for (let i = 0; i <= a.length; i++) d[i + 1][1] = i;
  for (let j = 0; j <= b.length; j++) d[1][j + 1] = j;
  const lastRow = new Map<string, number>();
  for (let i = 1; i <= a.length; i++) {
    let lastCol = 0;
    for (let j = 1; j <= b.length; j++) {
      const row = lastRow.get(b[j - 1]) ?? 0, col = lastCol;
      const same = a[i - 1] === b[j - 1];
      if (same) lastCol = j;
      d[i + 1][j + 1] = Math.min(
        d[i][j] + (same ? 0 : 1),
        d[i + 1][j] + 1,
        d[i][j + 1] + 1,
        d[row][col] + (i - row - 1) + 1 + (j - col - 1), // transposition
      );
    }
    lastRow.set(a[i - 1], i);
  }
  return d[a.length + 1][b.length + 1];
}

/**
 * Wrong, but nearly right: 1 edit for phrases of 4-7 characters, 2 for 8 or more, never for 3 or fewer.
 * Length is counted after normalisation (no spaces, punctuation or leading article).
 */
export function isClose(guess: string, phrase: string): boolean {
  if (sameAnswer(guess, phrase)) return false;
  const length = graphemes(norm(stripArticle(phrase))).length;
  if (length < 4) return false;
  const allowed = length >= 8 ? 2 : 1;
  const within = (g: string, p: string) => distance(graphemes(norm(g)), graphemes(norm(p))) <= allowed;
  return within(guess, phrase) || within(stripArticle(guess), stripArticle(phrase));
}
