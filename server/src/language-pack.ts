// The shape of a file in ./phrases. To add a language, add one file there; its name is the language id.
import type { Category } from "../../shared/types";
import type { MatchRules } from "./match";

export interface LanguagePack extends MatchRules {
  /** Name shown in the lobby, in the language itself. */
  label: string;
  /** Glyphs are about as wide as they are tall, so letter slots need more room. */
  wideGlyphs?: boolean;
  /** At least 100 per category; separate with "|". */
  phrases: Record<Category, string[]>;
}

export const list = (s: string) => s.split("|").map((x) => x.trim().normalize("NFC")).filter(Boolean);
