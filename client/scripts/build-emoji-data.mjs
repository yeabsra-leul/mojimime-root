// Generates lib/emoji-data.json, the slim picker data, from emojibase-data.
// Also writes server/src/emoji-names.json, which the banned-emoji rule compares phrases against.
// Re-run after upgrading the package: npm run build:emoji
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const data = createRequire(import.meta.url)("emojibase-data/en/data.json");

/** Newest Emoji version we offer, so older Android/Windows devices show fewer empty boxes. */
const MAX_VERSION = 15.0;
// emojibase group number -> picker tab. Group 2 (components) and ungrouped entries are left out.
const TABS = { 0: "smileys", 1: "people", 3: "animals", 4: "food", 5: "travel", 6: "activities", 7: "objects", 8: "symbols", 9: "flags" };
// Search words people type that the package's tags don't include.
const ALIASES = { "🇺🇸": "usa america", "🇬🇧": "uk britain" };

const out = Object.fromEntries(Object.values(TABS).map((t) => [t, []]));
// Only the base emoji is read, so skin-tone variants (nested under `skins`) are skipped.
for (const e of [...data].sort((a, b) => a.order - b.order)) {
  const tab = TABS[e.group];
  if (!tab || e.version > MAX_VERSION || e.emoji.includes("⃣")) continue; // U+20E3 = keycap, rejected by the server
  const keywords = [e.label, ...(e.tags ?? []), ALIASES[e.emoji] ?? ""].join(" ").toLowerCase().trim();
  out[tab].push([e.emoji, e.label, keywords]);
}

writeFileSync(new URL("../lib/emoji-data.json", import.meta.url), JSON.stringify(out) + "\n");
console.log(Object.entries(out).map(([t, l]) => `${t} ${l.length}`).join(", "));

// Official names for the server: [emoji, label, ...shortcodes]. Every version, not just the ones in the picker,
// because a clue can be typed or sent without it. Shortcodes: CLDR (Unicode's own) and emojibase's preset.
const require = createRequire(import.meta.url);
const presets = ["cldr", "emojibase"].map((p) => require(`emojibase-data/en/shortcodes/${p}.json`));
const names = data
  .filter((e) => e.group !== undefined && e.group !== 2)
  .sort((a, b) => a.order - b.order)
  .map((e) => [e.emoji, ...new Set([e.label, ...presets.flatMap((p) => p[e.hexcode] ?? [])])]);
writeFileSync(new URL("../../server/src/emoji-names.json", import.meta.url), JSON.stringify(names) + "\n");
console.log(`server names ${names.length}`);
