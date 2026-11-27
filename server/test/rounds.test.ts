// Round / break view tests, driving Room directly. No server needed: npm run test:rounds
import assert from "node:assert/strict";
import { test } from "node:test";
import { Room } from "../src/room";

function liveRound() {
  const room = new Room("TEST", () => {});
  const [host, bob, cy] = ["Ann", "Bob", "Cy"].map((name) => {
    const p = room.addPlayer(name, "😎", `socket-${name}`);
    assert.ok(typeof p !== "string");
    return p;
  });
  room.start(host.id);
  room.choose(host.id, 0);
  return { room, host, bob, cy, phrase: room.secret!.phrase };
}

test("a correct guess gives that player their points, mid-round", () => {
  const { room, host, bob, cy, phrase } = liveRound();
  assert.equal(room.viewFor(bob.id).myPoints, null);
  room.guess(bob.id, phrase);
  const mine = room.viewFor(bob.id);
  assert.equal(mine.phase, "round");
  assert.ok(mine.myPoints! >= 100);
  assert.equal(mine.myPoints, bob.score);
  assert.equal(room.viewFor(cy.id).myPoints, null);
  assert.equal(room.viewFor(host.id).myPoints, null);
  assert.equal(mine.phrase, null, "guesser still never gets the phrase mid-round");
});

test("the break keeps chat and clues and carries the result and a server deadline", () => {
  const { room, host, bob, cy, phrase } = liveRound();
  room.sendClue(host.id, "🎬");
  room.guess(cy.id, "definitely wrong");
  room.guess(bob.id, phrase);
  room.tick(room.deadline!); // time runs out
  const v = room.viewFor(cy.id);
  assert.equal(v.phase, "roundEnd");
  assert.equal(v.describerId, host.id);
  assert.equal(v.result!.phrase, phrase);
  assert.equal(v.result!.deltas.find((d) => d.playerId === bob.id)!.guessed, true);
  assert.ok(v.deadline! > v.serverNow, "next-round countdown has a server timestamp");
  assert.equal(v.clues.length, 1);
  assert.ok(v.chat.some((m) => m.text === "definitely wrong"));
  assert.equal(v.myPoints, null);
});
