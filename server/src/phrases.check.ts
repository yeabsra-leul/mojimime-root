import { PHRASES } from "./phrases";
import { norm } from "./match";
let bad = false;
for (const [cat, list] of Object.entries(PHRASES)) {
  const seen = new Set<string>();
  const dups = list.filter((p) => { const k = norm(p); if (seen.has(k)) return true; seen.add(k); return false; });
  console.log(cat, list.length, dups.length ? `DUPLICATES: ${dups.join(", ")}` : "ok");
  if (list.length < 100 || dups.length) bad = true;
}
process.exit(bad ? 1 : 0);
