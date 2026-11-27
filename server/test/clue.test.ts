// Clue validator tests. No server needed: npm run test:clue
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkClue } from "../../shared/clue";

const accepted = (s: string) => assert.equal(checkClue(s).ok, true, `should accept ${JSON.stringify(s)}`);
const rejected = (s: string, error = "Emojis only!") =>
  assert.deepEqual(checkClue(s), { ok: false, error }, `should reject ${JSON.stringify(s)}`);
const TOO_MANY = "Max 8 emojis per clue";

test("plain emoji", () => { accepted("🐘"); accepted("🦁👑"); });
test("country and subdivision flags", () => { accepted("🇺🇸"); accepted("🇯🇵🇪🇹"); accepted("🏴󠁧󠁢󠁥󠁮󠁧󠁿"); });
test("family ZWJ sequence", () => { accepted("👨‍👩‍👧"); accepted("👨‍👩‍👧‍👦"); });
test("rainbow flag", () => accepted("🏳️‍🌈"));
test("variation selectors and skin tones", () => { accepted("❤️"); accepted("☀️✈️"); accepted("👍🏽"); accepted("👩🏽‍❤️‍💋‍👨🏻"); });
test("whitespace is dropped", () => assert.deepEqual(checkClue(" 🦁 👑 \n"), { ok: true, clue: "🦁👑" }));
test("a letter mixed in", () => { rejected("🦁a👑"); rejected("é"); rejected("🦁́"); });
test("a digit", () => { rejected("7"); rejected("🦁7"); rejected("١"); });
test("keycaps", () => { rejected("1️⃣"); rejected("🦁#️⃣"); rejected("*️⃣"); rejected("1⃣"); rejected("🦁⃣"); });
test("empty, punctuation and stray joiners", () => { for (const s of ["", "   ", "!", "★", "‍", "️", "🦁‍"]) rejected(s); });
test("letter pairs that are not flags", () => { rejected("🇭"); rejected("🇭🇮"); });
test("tag characters cannot hide text", () => rejected("🏴\u{E0068}\u{E0069}\u{E007F}"));
test("8 graphemes pass, 9 fail", () => { accepted("🐘".repeat(8)); rejected("🐘".repeat(9), TOO_MANY); });
test("compound emojis count as one", () => {
  accepted("👨‍👩‍👧".repeat(8));
  accepted("🇺🇸🏳️‍🌈👨‍👩‍👧❤️👍🏽🦁👑🎬");
  accepted("👩🏽‍❤️‍💋‍👨🏻".repeat(8));
  rejected("👨‍👩‍👧".repeat(9), TOO_MANY);
});
test("an endless ZWJ chain is not one emoji", () => rejected(Array(12).fill("👨").join("‍")));
test("huge input", () => rejected("🐘".repeat(5000), TOO_MANY));

test("every emoji in the picker is accepted", () => {
  const data: Record<string, string[][]> = JSON.parse(readFileSync(new URL("../../client/lib/emoji-data.json", import.meta.url), "utf8"));
  const all = Object.values(data).flat();
  assert.ok(all.length > 1800, `only ${all.length} emojis`);
  assert.deepEqual(all.filter(([e]) => !checkClue(e).ok), []);
});
