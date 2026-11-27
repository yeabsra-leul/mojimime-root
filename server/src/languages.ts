// Loads every file in ./phrases at startup (.ts under tsx, .js in the bundled build).
import { readdirSync } from "node:fs";
import type { LanguageInfo } from "../../shared/types";
import type { LanguagePack } from "./language-pack";

const dir = new URL("./phrases/", import.meta.url);
const ext = import.meta.url.endsWith(".ts") ? ".ts" : ".js";

export const LANGUAGES = new Map<string, LanguagePack>();
for (const file of readdirSync(dir).filter((f) => f.endsWith(ext)).sort()) {
  const pack: { default: LanguagePack } = await import(new URL(file, dir).href);
  LANGUAGES.set(file.slice(0, -ext.length), pack.default);
}

export const LANGUAGE_LIST: LanguageInfo[] = [...LANGUAGES]
  .map(([id, { label, wideGlyphs }]) => ({ id, label, wideGlyphs }))
  .sort((a, b) => Number(b.id === "en") - Number(a.id === "en")); // English first
