// How a typed guess is compared with the secret phrase, in any script.
import { graphemes } from "../../shared/text";

/** Per-language extras; each phrase file supplies its own. */
export interface MatchRules {
  /** Leading words that may be left out, matched against lowercased text. */
  articles?: RegExp;
  /** What "&" is read as. */
  and?: string;
}
export const ENGLISH_RULES: MatchRules = { articles: /^(the|a|an)\s+/u, and: "and" };

export const norm = (s: string, rules: MatchRules = ENGLISH_RULES) =>
  s.normalize("NFKC")
    .toLowerCase()
    .replace(/&/g, ` ${rules.and ?? ""} `)
    .normalize("NFD")
    // Combining marks are dropped only where typing them is optional. Elsewhere they are part of the spelling.
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1") // accents: café = cafe
    .replace(/[\u135D-\u135F]/g, "") // Ethiopic gemination marks
    .replace(/\p{Variation_Selector}/gu, "")
    .replace(/[\u02BC\u02B9]/g, "") // apostrophe look-alikes that Unicode counts as letters
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}]/gu, "");
const stripArticle = (s: string, rules: MatchRules) => {
  const t = s.normalize("NFKC").toLowerCase().trim();
  return rules.articles ? t.replace(rules.articles, "") : t;
};
export const sameAnswer = (guess: string, phrase: string, rules: MatchRules = ENGLISH_RULES) =>
  norm(guess, rules) === norm(phrase, rules) || norm(stripArticle(guess, rules), rules) === norm(stripArticle(phrase, rules), rules);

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
 * Characters are graphemes, counted after normalisation (no spaces, punctuation or leading article).
 */
export function isClose(guess: string, phrase: string, rules: MatchRules = ENGLISH_RULES): boolean {
  if (sameAnswer(guess, phrase, rules)) return false;
  const letters = (s: string) => graphemes(norm(s, rules));
  const length = letters(stripArticle(phrase, rules)).length;
  if (length < 4) return false;
  const allowed = length >= 8 ? 2 : 1;
  const within = (g: string, p: string) => distance(letters(g), letters(p)) <= allowed;
  return within(guess, phrase) || within(stripArticle(guess, rules), stripArticle(phrase, rules));
}
