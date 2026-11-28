// The shape of a file in ./phrases. To add a language, add one file there; its name is the language id.
import type { Category } from "../../shared/types";
import type { MatchRules } from "./match";

export interface LanguagePack extends MatchRules {
  /** Name shown in the lobby, in the language itself. */
  label: string;
  /** Glyphs are about as wide as they are tall, so letter slots need more room. */
  wideGlyphs?: boolean;
  /** See minPhrases() in languages.ts for how many each category needs. */
  phrases: Record<Category, Phrase[]>;
}

/** 1 = almost anyone knows it, 2 = most teenagers do. Harder phrases don't belong in the lists. */
export interface Phrase {
  text: string;
  level: 1 | 2;
}

const parse = (s: string, level: Phrase["level"]): Phrase[] =>
  s.split("|").map((x) => x.trim().normalize("NFC")).filter(Boolean).map((text) => ({ text, level }));

/** Phrases separated with "|", all level 2 (for lists nobody has graded yet). */
export const list = (s: string) => parse(s, 2);
/** A graded category: the level 1 phrases, then the level 2 ones. */
export const leveled = (one: string, two: string) => [...parse(one, 1), ...parse(two, 2)];
