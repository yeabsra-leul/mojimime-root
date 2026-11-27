// Every language: 100+ phrases per category, unique after normalisation, cleanly formatted.
import { graphemes } from "../../shared/text";
import { LANGUAGES } from "./languages";
import { norm } from "./match";
let bad = false;
for (const [id, pack] of LANGUAGES) {
  for (const [cat, list] of Object.entries(pack.phrases)) {
    const seen = new Set<string>();
    const dups = list.filter((p) => { const k = norm(p, pack); if (seen.has(k)) return true; seen.add(k); return false; });
    // fits the guess box, no stray spacing, composed form, and has something to blank
    const broken = list.filter((p) => p.length > 60 || /\s{2}/.test(p) || p !== p.normalize("NFC") || !norm(p, pack)
      || p.split(" ").some((word) => graphemes(word).length > 14));
    console.log(id, cat, list.length, dups.length ? `DUPLICATES: ${dups.join(", ")}` : broken.length ? `BROKEN: ${broken.join(", ")}` : "ok");
    if (list.length < 100 || dups.length || broken.length) bad = true;
  }
}
process.exit(bad ? 1 : 0);
