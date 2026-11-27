// Which emojis would hand over a phrase on their own: those whose official name is the whole phrase.
// Matching one word of a longer phrase is fine ("The Lion King" bans nothing).
import emojiNames from "./emoji-names.json"; // generated: client/scripts/build-emoji-data.mjs
import { BAN_OVERRIDES } from "./ban-overrides";
import { ENGLISH_RULES, norm } from "./match";

/** Lowercase, no leading article, no punctuation or spaces. */
export const banKey = (s: string) => norm(s.trim().toLowerCase().replace(ENGLISH_RULES.articles!, ""));

/** The word as written plus its likely singulars, so "grape" and "grapes" meet. */
const forms = (key: string) => [
  key,
  ...[/(?<=[^s])s$/, /(?<=ch|sh|ss|x|z|o)es$/].filter((r) => r.test(key)).map((r) => key.replace(r, "")),
  ...(/ies$/.test(key) ? [key.replace(/ies$/, "y")] : []),
].filter((f) => f === key || f.length > 2);

const byName = new Map<string, Set<string>>(); // name form -> emojis
for (const [emoji, label, ...shortcodes] of emojiNames) {
  // Flags go by the country name only: their shortcodes include codes like "et", which is also the film "E.T."
  const flag = label.startsWith("flag: ");
  for (const name of flag ? [label.slice("flag: ".length)] : [label, ...shortcodes]) {
    for (const f of forms(banKey(name))) {
      if (!f) continue;
      if (!byName.has(f)) byName.set(f, new Set());
      byName.get(f)!.add(emoji);
    }
  }
}

const overrides = new Map(Object.entries(BAN_OVERRIDES).map(([phrase, o]) => [banKey(phrase), o]));

/** Emojis the describer may not use for this phrase. */
export function bansFor(phrase: string): string[] {
  const key = banKey(phrase);
  if (!key) return [];
  const banned = new Set(forms(key).flatMap((f) => [...(byName.get(f) ?? [])]));
  const o = overrides.get(key);
  o?.add?.forEach((e) => banned.add(e));
  o?.remove?.forEach((e) => banned.delete(e));
  return [...banned];
}
