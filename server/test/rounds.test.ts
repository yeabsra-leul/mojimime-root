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
  assert.equal(mine.phrase, phrase, "a correct guesser gets the phrase");
  assert.equal(room.viewFor(cy.id).phrase, null);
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

test("a game is 3 cycles by default, public and private, and the view says which cycle it is in", () => {
  assert.equal(new Room("PUBL", () => {}, true).settings.cycles, 3);
  const { room, host, bob } = liveRound();
  assert.equal(room.settings.cycles, 3);
  assert.equal(room.totalRounds, 9);
  const seen: number[] = [];
  for (let round = 1; round <= 9; round++) {
    seen.push(room.viewFor(bob.id).cycleNo);
    if (room.phase === "choosing") room.choose(room.describerId!, 0);
    room.endRound();
    room.skipWait(host.id);
  }
  assert.deepEqual(seen, [1, 1, 1, 2, 2, 2, 3, 3, 3]);
  assert.equal(room.phase, "final");
});

test("the host can still pick 1 to 3 cycles, nothing else", () => {
  const room = new Room("LOBB", () => {});
  const owner = room.addPlayer("Ann", "😎", "s1");
  assert.ok(typeof owner !== "string");
  for (const [asked, got] of [[1, 1], [2, 2], [4, 2], [0, 2], [3, 3]]) {
    room.updateSettings(owner.id, { ...room.settings, cycles: asked as 1 });
    assert.equal(room.settings.cycles, got);
  }
});
