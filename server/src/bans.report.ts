// Every phrase with at least one banned emoji, for review: npm run report:bans
import { CATEGORIES } from "../../shared/types";
import { BAN_OVERRIDES } from "./ban-overrides";
import { banKey, bansFor } from "./bans";
import { ENABLED, LANGUAGES } from "./languages";

const added = new Map(Object.entries(BAN_OVERRIDES).map(([p, o]) => [banKey(p), new Set(o.add)]));

for (const [id, pack] of LANGUAGES) {
  const lines: string[] = [];
  let total = 0, banned = 0;
  for (const { id: category } of CATEGORIES) {
    for (const { text: phrase } of pack.phrases[category]) {
      total++;
      const emojis = bansFor(phrase);
      if (!emojis.length) continue;
      banned++;
      const byHand = added.get(banKey(phrase));
      lines.push(`  ${category.padEnd(10)}${phrase.padEnd(26)}${emojis.map((e) => (byHand?.has(e) ? `${e} (override)` : e)).join("  ")}`);
    }
  }
  console.log(`\n${id} ${pack.label}${ENABLED.includes(id) ? "" : " (not enabled)"}: ${banned} of ${total} phrases ban something`);
  console.log(lines.join("\n"));
}
