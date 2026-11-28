// Name sanitising and the chat word filter used in public rooms. npm run test:names
import assert from "node:assert/strict";
import { test } from "node:test";
import { censor, publicName } from "../src/moderation";
import en from "../src/phrases/en";
import { Room } from "../src/room";

test("ordinary names are kept, trimmed to 16 characters", () => {
  for (const n of ["Ann", "Captain Charades", "Dickens", "Cassandra", "Scunthorpe Sam", "አበበ", "Zoë 🎉"]) assert.equal(publicName(n), n);
  assert.equal(publicName("  Ann    Lee  "), "Ann Lee");
  assert.equal(publicName("A".repeat(40)), "A".repeat(16));
});

test("links and invisible characters are removed from names", () => {
  assert.equal(publicName("http://spam.example/x"), "Player");
  assert.equal(publicName("Bob www.spam.com"), "Bob");
  assert.equal(publicName("win-prizes.xyz"), "Player");
  assert.equal(publicName("a very long name spam.com"), "a very long name");
  assert.equal(publicName("Ann‮\u0007​"), "Ann");
  assert.equal(publicName("   "), "Player");
  assert.equal(publicName("..."), "Player");
});

test("blocked words in names", () => {
  for (const n of ["shit", "SH1T head", "xxfuckxx", "s h i t", "Bitches"]) assert.equal(publicName(n), "Player", n);
});

test("chat masks blocked words and leaves innocent ones alone", () => {
  assert.equal(censor("oh shit, a lion"), "oh ***, a lion");
  assert.equal(censor("Shiiiit! f.u.c.k that"), "***! *** that");
  assert.equal(censor("fuuuuck"), "***");
  for (const ok of ["classic assassin", "spices and grapes", "scrape the cockpit", "Moby Dick", "a b c d"]) assert.equal(censor(ok), ok);
});

test("no English phrase is masked", () => {
  assert.deepEqual(Object.values(en.phrases).flat().map((p) => p.text).filter((p) => censor(p) !== p), []);
});

test("public rooms moderate names and chat; private rooms are unchanged", () => {
  for (const isPublic of [true, false]) {
    const room = new Room("TEST", () => {}, isPublic);
    const [a, b] = ["shit www.x.com", "Bob"].map((n) => room.addPlayer(n, "😎", n));
    assert.ok(typeof a !== "string" && typeof b !== "string");
    assert.equal(a.name, isPublic ? "Player" : "shit www.x.com");
    room.phase = "turn";
    room.describerId = b.id;
    room.secret = { phrase: "Tiger", category: "animals" };
    room.guess(a.id, "shit");
    assert.equal(room.chat.at(-1)!.text, isPublic ? "***" : "shit");
  }
});
