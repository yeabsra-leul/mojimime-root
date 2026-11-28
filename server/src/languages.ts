// Loads every file in ./phrases at startup (.ts under tsx, .js in the bundled build).
import { readdirSync } from "node:fs";
import { CATEGORIES, type Category, type LanguageInfo } from "../../shared/types";
import type { LanguagePack } from "./language-pack";

const dir = new URL("./phrases/", import.meta.url);
const ext = import.meta.url.endsWith(".ts") ? ".ts" : ".js";

export const LANGUAGES = new Map<string, LanguagePack>();
for (const file of readdirSync(dir).filter((f) => f.endsWith(ext)).sort()) {
  const pack: { default: LanguagePack } = await import(new URL(file, dir).href);
  LANGUAGES.set(file.slice(0, -ext.length), pack.default);
}

/** Countries is lower: there aren't 100 that are both familiar and easy to hint at (docs/phrase-audit.md). */
export const minPhrases = (category: Category) => (category === "countries" ? 50 : 100);

/** English plus whatever ENABLED_LANGUAGES lists. English is the fallback, so it can't be turned off. */
export const parseEnabled = (raw: string | undefined) =>
  [...new Set(["en", ...(raw ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)])];

/** Why these languages can't be offered; empty when all are fine. */
export function languageProblems(ids: string[], packs: ReadonlyMap<string, LanguagePack>): string[] {
  return ids.flatMap((id) => {
    const pack = packs.get(id);
    if (!pack) return [`"${id}" has no phrase file (available: ${[...packs.keys()].join(", ")})`];
    return CATEGORIES.flatMap(({ id: category }) => {
      const count = new Set(pack.phrases[category].map((p) => p.text)).size;
      const min = minPhrases(category);
      return count >= min ? [] : [`"${id}" has ${count} ${category} phrases, needs ${min}`];
    });
  });
}

/** Languages rooms may use. Others stay on disk but are never offered or accepted. */
export const ENABLED = parseEnabled(process.env.ENABLED_LANGUAGES);

/** What clients are told about: enabled languages only, English first. */
export const LANGUAGE_LIST: LanguageInfo[] = ENABLED.flatMap((id) => {
  const pack = LANGUAGES.get(id);
  return pack ? [{ id, label: pack.label, wideGlyphs: pack.wideGlyphs }] : [];
});
