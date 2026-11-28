// Rounds, turns and the break views, driving Room directly. No server needed: npm run test:turns
import assert from "node:assert/strict";
import { test } from "node:test";
import { Room } from "../src/room";

function liveTurn() {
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

test("a correct guess gives that player their points, mid-turn", () => {
  const { room, host, bob, cy, phrase } = liveTurn();
  assert.equal(room.viewFor(bob.id).myPoints, null);
  room.guess(bob.id, phrase);
  const mine = room.viewFor(bob.id);
  assert.equal(mine.phase, "turn");
  assert.ok(mine.myPoints! >= 100);
  assert.equal(mine.myPoints, bob.score);
  assert.equal(room.viewFor(cy.id).myPoints, null);
  assert.equal(room.viewFor(host.id).myPoints, null);
  assert.equal(mine.phrase, phrase, "a correct guesser gets the phrase");
  assert.equal(room.viewFor(cy.id).phrase, null);
});

test("the break keeps chat and clues and carries the result and a server deadline", () => {
  const { room, host, bob, cy, phrase } = liveTurn();
  room.sendClue(host.id, "🎬");
  room.guess(cy.id, "definitely wrong");
  room.guess(bob.id, phrase);
  room.tick(room.deadline!); // time runs out
  const v = room.viewFor(cy.id);
  assert.equal(v.phase, "turnEnd");
  assert.equal(v.describerId, host.id);
  assert.equal(v.result!.phrase, phrase);
  assert.equal(v.result!.deltas.find((d) => d.playerId === bob.id)!.guessed, true);
  assert.ok(v.deadline! > v.serverNow, "next-turn countdown has a server timestamp");
  assert.equal(v.clues.length, 1);
  assert.ok(v.chat.some((m) => m.text === "definitely wrong"));
  assert.equal(v.myPoints, null);
});

type Me = Exclude<ReturnType<Room["addPlayer"]>, string>;
function seated(names: string[], isPublic = false) {
  const room = new Room("TEST", () => {}, isPublic);
  const add = (name: string) => {
    const p = room.addPlayer(name, "😎", `socket-${name}`);
    assert.ok(typeof p !== "string");
    return p as Me;
  };
  const people = names.map(add);
  if (isPublic) room.tick(room.deadline!); else room.start(people[0].id);
  return { room, people, add };
}
/** "round.turn/turns", read from a player's view. */
const at = (room: Room, who: Me) => {
  const v = room.viewFor(who.id);
  return `${v.roundNo}.${v.turnNo}/${v.turnsInRound}`;
};
/** Finish the current turn (the describer picks, time runs out) and say what follows it. */
function playTurn(room: Room) {
  if (room.phase === "choosing") room.choose(room.describerId!, 0);
  room.endTurn();
  return room.viewFor([...room.players.keys()][0]).upNext;
}

test("4 players, 3 rounds: four turns each of Round 1/3, 2/3, 3/3, over after 12", () => {
  const { room, people } = seated(["Ann", "Bob", "Cy", "Dee"]);
  assert.equal(room.settings.rounds, 3);
  const seen: string[] = [], next: (string | null)[] = [], describers: string[] = [];
  while (room.phase !== "final") {
    assert.ok(seen.length < 20, "never ends");
    seen.push(at(room, people[1]));
    describers.push(room.describerId!);
    next.push(playTurn(room));
    room.nextTurn();
  }
  assert.deepEqual(seen, [1, 2, 3].flatMap((r) => [1, 2, 3, 4].map((t) => `${r}.${t}/4`)));
  assert.deepEqual(describers, [1, 2, 3].flatMap(() => people.map((p) => p.id)));
  assert.deepEqual(next, ["turn", "turn", "turn", "round", "turn", "turn", "turn", "round", "turn", "turn", "turn", "final"]);
});

for (const isPublic of [false, true]) {
  const kind = isPublic ? "public" : "private";

  test(`${kind}: leaving before your turn lowers the turns in this round and the next`, () => {
    const { room, people: [ann, bob, cy, dee] } = seated(["Ann", "Bob", "Cy", "Dee"], isPublic);
    room.choose(ann.id, 0);
    assert.equal(at(room, bob), "1.1/4");
    room.removePlayer(cy.id);
    assert.equal(at(room, bob), "1.1/3");
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) { playTurn(room); room.nextTurn(); seen.push(at(room, bob)); }
    assert.deepEqual(seen, ["1.2/3", "1.3/3", "2.1/3", "2.2/3"]);
    assert.equal(room.describerId, bob.id);
    assert.ok(dee);
  });

  test(`${kind}: leaving after your turn leaves this round's count alone`, () => {
    const { room, people: [ann, bob, cy] } = seated(["Ann", "Bob", "Cy", "Dee"], isPublic);
    playTurn(room); room.nextTurn(); // Ann has described, Bob is up
    room.choose(bob.id, 0);
    room.removePlayer(ann.id);
    assert.equal(at(room, cy), "1.2/4", "never ends up at turn 4 of 3");
    for (let i = 0; i < 2; i++) { playTurn(room); room.nextTurn(); }
    assert.equal(at(room, cy), "1.4/4");
    assert.equal(playTurn(room), "round");
    room.nextTurn();
    assert.equal(at(room, cy), "2.1/3");
  });

  test(`${kind}: the describer leaving skips their turn, which still counts`, () => {
    const { room, people: [ann, bob] } = seated(["Ann", "Bob", "Cy", "Dee"], isPublic);
    room.choose(ann.id, 0);
    room.removePlayer(ann.id);
    assert.equal(room.viewFor(bob.id).result!.skipped, true);
    assert.equal(at(room, bob), "1.1/4");
    room.nextTurn();
    assert.equal(at(room, bob), "1.2/4");
  });
}

test("the last player of a round leaving during the break turns it into a new round", () => {
  const { room, people: [, bob, cy] } = seated(["Ann", "Bob", "Cy"]);
  playTurn(room); room.nextTurn();
  assert.equal(playTurn(room), "turn");
  room.removePlayer(cy.id);
  const v = room.viewFor(bob.id);
  assert.deepEqual([v.upNext, v.turnNo, v.turnsInRound], ["round", 2, 2]);
});

test("a late joiner in a public room joins the rotation from the next round", () => {
  const { room, people, add } = seated(["Ann", "Bob", "Cy"], true);
  room.choose(room.describerId!, 0);
  const late = add("Eve");
  const seen = [at(room, late)];
  const first = [room.describerId!];
  for (let i = 0; i < 2; i++) { playTurn(room); room.nextTurn(); seen.push(at(room, late)); first.push(room.describerId!); }
  assert.deepEqual(seen, ["1.1/3", "1.2/3", "1.3/3"]);
  assert.deepEqual(first, people.map((p) => p.id));
  assert.equal(playTurn(room), "round");
  const second: string[] = [];
  for (let i = 0; i < 4; i++) {
    room.nextTurn();
    assert.equal(at(room, late), `2.${i + 1}/4`);
    second.push(room.describerId!);
    playTurn(room);
  }
  assert.ok(second.includes(late.id));
});

test("the host can still pick 1 to 3 rounds, nothing else", () => {
  const room = new Room("LOBB", () => {});
  const owner = room.addPlayer("Ann", "😎", "s1");
  assert.ok(typeof owner !== "string");
  for (const [asked, got] of [[1, 1], [2, 2], [4, 2], [0, 2], [3, 3]]) {
    room.updateSettings(owner.id, { ...room.settings, rounds: asked as 1 });
    assert.equal(room.settings.rounds, got);
  }
});
