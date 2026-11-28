// Every language: enough phrases per category (minPhrases), graded 1 or 2, unique after normalisation, cleanly formatted.
import { graphemes } from "../../shared/text";
import type { Category } from "../../shared/types";
import { LANGUAGES, minPhrases } from "./languages";
import { norm } from "./match";
let bad = false;
for (const [id, pack] of LANGUAGES) {
  for (const [cat, entries] of Object.entries(pack.phrases)) {
    const list = entries.map((p) => p.text);
    const ungraded = entries.filter((p) => p.level !== 1 && p.level !== 2);
    const seen = new Set<string>();
    const dups = list.filter((p) => { const k = norm(p, pack); if (seen.has(k)) return true; seen.add(k); return false; });
    // fits the guess box, no stray spacing, composed form, and has something to blank
    const broken = list.filter((p) => p.length > 60 || /\s{2}/.test(p) || p !== p.normalize("NFC") || !norm(p, pack)
      || p.split(" ").some((word) => graphemes(word).length > 14));
    const ones = entries.filter((p) => p.level === 1).length;
    console.log(id, cat, list.length, `(level 1: ${ones})`, dups.length ? `DUPLICATES: ${dups.join(", ")}` : broken.length ? `BROKEN: ${broken.join(", ")}` : "ok");
    const min = minPhrases(cat as Category);
    if (list.length < min) console.log(`  TOO FEW: ${list.length}, needs ${min}`);
    if (list.length < min || dups.length || broken.length || ungraded.length) bad = true;
  }
}
process.exit(bad ? 1 : 0);
