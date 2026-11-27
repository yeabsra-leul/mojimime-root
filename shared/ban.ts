// Matching a clue against a phrase's banned emojis. Shared so the picker greys out exactly what the server rejects.
import { graphemes } from "./text";

/** The pictures inside one grapheme, ignoring skin tones and variation selectors: ZWJ sequences split into their parts. */
const parts = (g: string) => g.replace(/[︎️\u{1F3FB}-\u{1F3FF}]/gu, "").split("‍").filter(Boolean);

/** Also true when a banned emoji is joined into a longer sequence, which many devices draw as separate emojis. */
export function isBannedEmoji(grapheme: string, banned: readonly string[]): boolean {
  const have = `‍${parts(grapheme).join("‍")}‍`;
  return banned.some((b) => {
    const want = parts(b);
    return want.length > 0 && have.includes(`‍${want.join("‍")}‍`);
  });
}

/** The first emoji in the clue that isn't allowed, if any. */
export const findBanned = (clue: string, banned: readonly string[]): string | undefined =>
  graphemes(clue).find((g) => isBannedEmoji(g, banned));
