// What the describer is offered: levels, the one Skip per turn, and the pick log. No server needed: npm run test:phrases
import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { CATEGORIES, type Category } from "../../shared/types";
import type { PhraseChoice } from "../../shared/events";
import en from "../src/phrases/en";
import { bansFor } from "../src/bans";
import { LANGUAGES, languageProblems, minPhrases } from "../src/languages";
import { Room } from "../src/room";

const levels = new Map<string, number>(CATEGORIES.flatMap(({ id }) => en.phrases[id].map((p) => [`${id}:${p.text}`, p.level])));
const levelOf = (c: PhraseChoice) => levels.get(`${c.category}:${c.phrase}`)!;
const level1s = (choices: PhraseChoice[]) => choices.filter((c) => levelOf(c) === 1).length;

function choosing(categories?: Category[]) {
  const room = new Room("TEST", () => {});
  const [ann, bob] = ["Ann", "Bob"].map((name) => {
    const p = room.addPlayer(name, "😎", `socket-${name}`);
    assert.ok(typeof p !== "string");
    return p;
  });
  if (categories) room.updateSettings(ann.id, { ...room.settings, categories });
  room.start(ann.id);
  return { room, ann, bob };
}
const quiet = <T>(run: () => T): { result: T; lines: string[] } => {
  const lines: string[] = [];
  const spy = mock.method(console, "log", (...a: unknown[]) => { lines.push(a.join(" ")); });
  try { return { result: run(), lines }; } finally { spy.mock.restore(); }
};

test("outside Countries, no English phrase is just an emoji's name", () => {
  const spelled = CATEGORIES.filter((c) => c.id !== "countries").flatMap(({ id }) => en.phrases[id].filter((p) => bansFor(p.text).length).map((p) => p.text));
  assert.deepEqual(spelled, []);
});

test("every list is graded 1 or 2 and big enough", () => {
  assert.deepEqual(languageProblems(["en", "am", "om"], LANGUAGES), []);
  assert.equal(minPhrases("countries"), 50);
  assert.equal(minPhrases("movies"), 100);
  for (const { id } of CATEGORIES) {
    assert.ok(en.phrases[id].length >= minPhrases(id), `${id}: ${en.phrases[id].length}`);
    assert.ok(en.phrases[id].every((p) => p.level === 1 || p.level === 2));
    assert.ok(en.phrases[id].some((p) => p.level === 1), id);
  }
});

test("three different choices, at least two of them level 1, with no level sent to the client", () => {
  for (let i = 0; i < 500; i++) {
    const { room, ann } = choosing();
    const choices = room.viewFor(ann.id).choices!;
    assert.equal(new Set(choices.map((c) => c.phrase)).size, 3);
    assert.ok(level1s(choices) >= 2, JSON.stringify(choices));
    assert.ok(choices.every((c) => levelOf(c) === 1 || levelOf(c) === 2));
    assert.deepEqual(Object.keys(choices[0]).sort(), ["category", "phrase"]);
  }
});

test("level 2 phrases are offered too", () => {
  let two = 0;
  for (let i = 0; i < 300; i++) two += 3 - level1s(choosing().room.choices!);
  assert.ok(two > 0);
});

test("when level 1 runs out, level 2 fills in", () => {
  const { room } = choosing(["songs"]);
  const ones = en.phrases.songs.filter((p) => p.level === 1).map((p) => p.text);
  ones.slice(1).forEach((p) => room.usedPhrases.add(p));
  room.skipChoices(room.describerId!);
  room.skipped = null;
  const next = room.choices!;
  assert.equal(next.length, 3);
  assert.ok(level1s(next) <= 1);
  assert.ok(next.every((c) => !room.usedPhrases.has(c.phrase)));
});

test("Skip replaces all three, once per turn, for the describer only", () => {
  const { room, ann, bob } = choosing();
  const first = room.choices!, deadline = room.deadline;
  assert.equal(room.viewFor(ann.id).canSkip, true);
  assert.equal(room.viewFor(bob.id).canSkip, false);

  room.skipChoices(bob.id);
  assert.equal(room.choices, first, "a guesser can't skip");

  room.skipChoices(ann.id);
  const second = room.choices!;
  assert.equal(second.length, 3);
  assert.ok(!second.some((c) => first.some((f) => f.phrase === c.phrase)), "all new");
  assert.ok(level1s(second) >= 2);
  assert.equal(room.deadline, deadline, "the pick timer keeps running");
  assert.equal(room.viewFor(ann.id).canSkip, false);
  assert.equal(room.viewFor(bob.id).choices, null);

  room.skipChoices(ann.id);
  assert.equal(room.choices, second, "only once");

  // the next turn has its own Skip
  quiet(() => { room.choose(ann.id, 0); room.endTurn(); room.nextTurn(); });
  assert.equal(room.viewFor(bob.id).canSkip, true);
  room.skipChoices(ann.id);
  assert.equal(room.viewFor(bob.id).canSkip, true, "not their turn");
});

test("one log line per turn says what was offered, skipped and picked", () => {
  const { room, ann } = choosing();
  const first = room.choices!.map((c) => c.phrase);
  room.skipChoices(ann.id);
  const offered = room.choices!.map((c) => c.phrase);
  const { lines } = quiet(() => { room.choose(ann.id, 1); room.choose(ann.id, 2); });
  assert.equal(lines.length, 1);
  assert.match(lines[0], / pick \{/);
  const entry = JSON.parse(lines[0].slice(lines[0].indexOf("{")));
  assert.deepEqual(entry, {
    room: "TEST", lang: "en", phrase: offered[1], category: entry.category, position: 2, auto: false, offered, skipped: first,
  });
  assert.ok(!lines[0].includes("Ann"), "no player names");
});

test("an auto-pick is logged as one", () => {
  const { room } = choosing();
  const offered = room.choices!.map((c) => c.phrase);
  const { lines } = quiet(() => room.tick(room.deadline!));
  assert.equal(lines.length, 1);
  const entry = JSON.parse(lines[0].slice(lines[0].indexOf("{")));
  assert.deepEqual([entry.phrase, entry.position, entry.auto, entry.skipped], [offered[0], 1, true, []]);
});
