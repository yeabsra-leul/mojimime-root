// Phrase languages: an Amharic turn, an English regression, and Unicode text handling. npm run test:lang
import assert from "node:assert/strict";
import { test } from "node:test";
import { graphemes, isHideable } from "../../shared/text";
import { DEFAULT_SETTINGS, maskPhrase, type Category } from "../../shared/types";
import { isClose, norm, sameAnswer } from "../src/match";

// only English is on by default; this file exercises all three (set before the server modules load)
process.env.ENABLED_LANGUAGES = "en,am,om";
const { LANGUAGES, LANGUAGE_LIST } = await import("../src/languages");
const { Room } = await import("../src/room");

function game(language: string, phrase: string, category: Category) {
  const room = new Room("TEST", () => {});
  const [host, bob, cy] = ["Ann", "Bob", "Cy"].map((name) => {
    const p = room.addPlayer(name, "😎", `socket-${name}`);
    assert.ok(typeof p !== "string");
    return p;
  });
  room.updateSettings(host.id, { ...DEFAULT_SETTINGS, language });
  room.start(host.id);
  const pack = LANGUAGES.get(language)!;
  for (const c of room.choices!) assert.ok(pack.phrases[c.category].some((p) => p.text === c.phrase), `${c.phrase} is not a ${language} phrase`);
  assert.ok(pack.phrases[category].some((p) => p.text === phrase), "test phrase must be in the list");
  room.choices![0] = { phrase, category };
  room.choose(host.id, 0);
  const hidden = () => room.viewFor(bob.id).masked!.flat().filter((c) => c.hidden).length;
  return { room, host, bob, cy, hidden };
}

test("all three languages are offered when enabled, English first", () => {
  assert.deepEqual(LANGUAGE_LIST.map((l) => l.id), ["en", "am", "om"]);
});

test("Amharic turn: blanks, reveals, a close guess and a correct guess", () => {
  const { room, host, bob, cy, hidden } = game("am", "ዶሮ ወጥ", "food");
  assert.deepEqual(room.viewFor(bob.id).masked!.map((word) => word.map((c) => c.ch)), [["_", "_"], ["_", "_"]], "one slot per fidel");
  assert.deepEqual(room.viewFor(host.id).masked!.map((word) => word.map((c) => c.ch).join("")), ["ዶሮ", "ወጥ"]);
  assert.ok(!JSON.stringify(room.viewFor(bob.id).masked).match(/\p{Script=Ethiopic}/u));

  room.tick(room.deadline! - 30_000);
  assert.equal(hidden(), 3, "first reveal at 30s");
  room.tick(room.deadline! - 15_000);
  assert.equal(hidden(), 2, "second reveal at 15s keeps half hidden");
  const shown = room.viewFor(bob.id).masked!.flat().filter((c) => !c.hidden).map((c) => c.ch);
  assert.ok(shown.every((ch) => graphemes("ዶሮወጥ").includes(ch)), "whole fidel are revealed");

  const messageId = room.guess(bob.id, "ዶሮ ወጠ"); // one fidel wrong
  assert.ok(messageId, "close guess reported to the caller");
  assert.equal(room.chat.find((m) => m.id === messageId)!.text, "ዶሮ ወጠ");
  assert.equal(bob.hasGuessed, false);
  assert.equal(room.guess(cy.id, "እንጀራ"), undefined, "unrelated guess is not close");

  room.guess(bob.id, " ዶሮ፡ወጥ። "); // Ethiopic word space and full stop are ignored
  assert.equal(bob.hasGuessed, true);
  assert.ok(bob.score > 0);
});

test("English regression: blanks, reveals, article-free and close guesses", () => {
  const { room, bob, cy, hidden } = game("en", "The Lion King", "movies");
  assert.deepEqual(room.viewFor(bob.id).masked!.map((word) => word.length), [3, 4, 4]);
  assert.equal(hidden(), 11);
  room.tick(room.deadline! - 30_000);
  room.tick(room.deadline! - 15_000);
  assert.equal(hidden(), 9);
  assert.ok(room.guess(bob.id, "lion kign"));
  room.guess(bob.id, "lion king");
  assert.equal(bob.hasGuessed, true);
  room.guess(cy.id, "THE LION KING!");
  assert.equal(room.phase, "turnEnd");
});

test("a grapheme is one slot, even with combining marks", () => {
  assert.equal(maskPhrase("አ፟ለ", [])[0].length, 2);
  assert.equal(maskPhrase("Café", [])[0].length, 4);
  assert.deepEqual(maskPhrase("Israa'el", [])[0].map((c) => c.ch).join(""), "_____'__");
});

test("close detection counts graphemes, and 3 or fewer are never close", () => {
  const am = LANGUAGES.get("am")!;
  assert.equal(isClose("አንበሳ", "አንበጣ", am), true); // 4 fidel, 1 different
  assert.equal(isClose("አንሳበ", "አንበሳ", am), true); // neighbours swapped
  assert.equal(isClose("አንጠጣ", "አንበሳ", am), false);
  assert.equal(isClose("ዝሆ", "ዝሆን", am), false);
  assert.equal(isClose("አ፝በ", "አበበ", am), false);
});

test("normalisation strips only optional marks", () => {
  const am = LANGUAGES.get("am")!, om = LANGUAGES.get("om")!;
  assert.equal(sameAnswer("አ፟ለ", "አለ", am), true, "gemination mark is optional");
  assert.equal(sameAnswer("café", "cafe"), true, "Latin accents are optional");
  assert.equal(sameAnswer("Ｔｉｇｅｒ", "tiger"), true, "NFKC folds full-width forms");
  assert.notEqual(norm("कि"), norm("क"), "vowel signs in other scripts are part of the word");
  assert.equal(sameAnswer("israa’el", "Israa'el", om), true);
  assert.equal(sameAnswer("israaʼel", "Israa'el", om), true);
  assert.equal(sameAnswer("a saree", "Saree", om), false, "English articles don't apply to other languages");
});

test("language is validated and locked once the game starts", () => {
  const { room, host } = game("om", "Leenca", "animals");
  room.updateSettings(host.id, { ...room.settings, language: "en" });
  assert.equal(room.settings.language, "om", "locked in game");
  const lobby = new Room("LOBB", () => {});
  const owner = lobby.addPlayer("Ann", "😎", "s1");
  const guest = lobby.addPlayer("Bob", "😎", "s2");
  assert.ok(typeof owner !== "string" && typeof guest !== "string");
  lobby.updateSettings(owner.id, { ...DEFAULT_SETTINGS, language: "xx" });
  assert.equal(lobby.settings.language, "en");
  lobby.updateSettings(guest.id, { ...DEFAULT_SETTINGS, language: "am" });
  assert.equal(lobby.settings.language, "en", "host only");
  lobby.updateSettings(owner.id, { ...DEFAULT_SETTINGS, language: "am" });
  assert.equal(lobby.viewFor(guest.id).settings.language, "am", "synced to everyone");
  const { language: _omitted, ...old } = DEFAULT_SETTINGS;
  lobby.updateSettings(owner.id, old as typeof DEFAULT_SETTINGS);
  assert.equal(lobby.settings.language, "am", "settings without a language keep the current one");
});

test("lists use the right script", () => {
  const all = (id: string) => Object.values(LANGUAGES.get(id)!.phrases).flat().map((p) => p.text);
  assert.deepEqual(all("am").filter((p) => graphemes(p).some((g) => isHideable(g) && !/^\p{Script=Ethiopic}/u.test(g))), []);
  assert.deepEqual(all("om").filter((p) => graphemes(p).some((g) => isHideable(g) && !/^[\p{Script=Latin}\p{N}]/u.test(g))), []);
});
