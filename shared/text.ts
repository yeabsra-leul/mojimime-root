// Text handling that works in any script: one grapheme is one "letter".

/** User-perceived characters. Falls back to code points on browsers without Intl.Segmenter. */
export function graphemes(s: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s), (x) => x.segment);
  }
  return Array.from(s);
}

/** Blanked in a phrase (letters and numbers); spaces and punctuation are shown. */
export const isHideable = (grapheme: string) => /[\p{L}\p{N}]/u.test(grapheme);
