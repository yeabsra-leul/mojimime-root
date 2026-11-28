// What changes once a guesser is right: they see the phrase, and their chat stays among those who know it.
// Starts its own server on port 4080: npm run test:solved
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { io } from "../../client/node_modules/socket.io-client/build/esm/index.js";
import { maskPhrase } from "../../shared/types";
import { Room } from "../src/room";

const SECRET = "kept between solvers";

/** Four players mid-round: Ann describes, the others guess. */
function liveRound(isPublic = false) {
  const room = new Room("TEST", () => {}, isPublic);
  const add = (name: string) => {
    const p = room.addPlayer(name, "😎", `socket-${name}`);
    assert.ok(typeof p !== "string");
    return p;
  };
  const [ann, bob, cy, dee] = ["Ann", "Bob", "Cy", "Dee"].map(add);
  if (isPublic) room.tick(room.deadline!); else room.start(ann.id);
  room.choose(ann.id, 0);
  const phrase = room.secret!.phrase;
  return { room, add, ann, bob, cy, dee, phrase };
}
const blanks = (room: Room, id: string, phrase: string) => {
  const v = room.viewFor(id);
  assert.equal(v.phrase, null);
  assert.deepEqual(v.masked, maskPhrase(phrase, room.revealed));
  assert.ok(v.masked!.flat().some((c) => c.hidden));
};
const texts = (room: Room, id: string) => room.viewFor(id).chat.map((m) => m.text);

describe("the phrase", () => {
  test("reaches the describer and correct guessers only", () => {
    const { room, ann, bob, cy, dee, phrase } = liveRound();
    room.guess(bob.id, phrase);
    for (const id of [ann.id, bob.id]) {
      const v = room.viewFor(id);
      assert.equal(v.phrase, phrase);
      assert.ok(v.masked!.flat().every((c) => !c.hidden));
    }
    assert.equal(room.viewFor(bob.id).banned, null, "the banned list stays with the describer");
    for (const id of [cy.id, dee.id]) blanks(room, id, phrase);
  });

  test("a late joiner sees blanks", () => {
    const { room, add, bob, phrase } = liveRound(true);
    room.guess(bob.id, phrase);
    room.guess(bob.id, SECRET);
    const late = add("Eve");
    blanks(room, late.id, phrase);
    assert.ok(!texts(room, late.id).includes(SECRET));
  });

  test("is withdrawn at round end and stays withdrawn next round", () => {
    const { room, ann, bob, phrase } = liveRound();
    room.guess(bob.id, phrase);
    room.guess(bob.id, SECRET);
    room.endRound();
    for (const p of room.players.values()) assert.equal(room.viewFor(p.id).phrase, null);
    room.skipWait(ann.id);
    room.choose(bob.id, 0);
    const next = room.secret!.phrase;
    for (const p of room.players.values()) {
      if (p.id !== bob.id) blanks(room, p.id, next);
      assert.deepEqual(room.viewFor(p.id).chat, []);
      assert.equal(p.hasGuessed, false);
    }
  });
});

describe("chat after guessing", () => {
  test("reaches the describer and earlier solvers, never anyone still guessing", () => {
    const { room, ann, bob, cy, dee, phrase } = liveRound();
    room.guess(bob.id, phrase);
    room.guess(cy.id, phrase);
    room.guess(bob.id, SECRET);
    for (const id of [ann.id, bob.id, cy.id]) {
      const m = room.viewFor(id).chat.find((x) => x.text === SECRET)!;
      assert.equal(m.guessedOnly, true);
      assert.deepEqual(Object.keys(m).sort(), ["guessedOnly", "id", "kind", "playerId", "text"], "recipient list isn't sent");
    }
    assert.ok(!texts(room, dee.id).includes(SECRET));
    room.endRound(); // the break must not hand it over either
    assert.ok(!texts(room, dee.id).includes(SECRET));
    assert.ok(texts(room, cy.id).includes(SECRET));
  });

  test("is never judged: repeating or nearly repeating the answer does nothing", () => {
    const { room, bob, cy, phrase } = liveRound();
    room.guess(bob.id, phrase);
    const score = bob.score, announced = room.chat.length;
    bob.guessLimit.take = () => true;
    assert.equal(room.guess(bob.id, phrase), undefined);
    assert.equal(room.guess(bob.id, `${phrase}x`), undefined, "no close check");
    assert.equal(bob.score, score);
    assert.equal(room.chat.length, announced + 2);
    assert.ok(room.chat.slice(announced).every((m) => m.guessedOnly));
    assert.ok(!texts(room, cy.id).includes(phrase));
  });

  test("is rate limited", () => {
    const { room, bob, phrase } = liveRound();
    room.guess(bob.id, phrase);
    for (let i = 0; i < 20; i++) room.guess(bob.id, `spam ${i}`);
    assert.ok(room.chat.filter((m) => m.guessedOnly).length <= 3);
  });

  test("can't push messages out of other players' history", () => {
    const { room, bob, cy, phrase } = liveRound();
    room.guess(cy.id, "an early wrong guess");
    room.guess(bob.id, phrase);
    bob.guessLimit.take = () => true;
    for (let i = 0; i < 150; i++) room.guess(bob.id, `spam ${i}`);
    assert.ok(texts(room, cy.id).includes("an early wrong guess"));
    assert.equal(room.chat.filter((m) => m.guessedOnly).length, 100);
  });

  test("is filtered in public rooms", () => {
    const { room, bob, phrase } = liveRound(true);
    room.guess(bob.id, phrase);
    room.guess(bob.id, "shit");
    assert.equal(room.chat.at(-1)!.text, "***");
  });
});

describe("over the wire", () => {
  const PORT = 4080;
  let server: ChildProcess;
  const sockets: ReturnType<typeof io>[] = [];
  before(async () => {
    server = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
      cwd: fileURLToPath(new URL("..", import.meta.url)), env: { ...process.env, PORT: String(PORT), NODE_ENV: "test" },
    });
    await new Promise<void>((resolve, reject) => {
      server.on("exit", (code) => reject(new Error(`server exited with ${code}`)));
      server.stdout!.on("data", (d) => { if (String(d).includes(`:${PORT}`)) resolve(); });
    });
  });
  after(() => { sockets.forEach((s) => s.disconnect()); server.kill(); });

  const until = async (ok: () => boolean) => {
    for (let i = 0; !ok(); i++) { assert.ok(i < 200, "timed out"); await new Promise((r) => setTimeout(r, 20)); }
  };
  function client() {
    const socket = io(`http://localhost:${PORT}`, { forceNew: true });
    sockets.push(socket);
    const c = { socket, view: null as any, heard: [] as unknown[][], ask: (e: string, p: unknown) => new Promise<any>((r) => socket.emit(e, p, r)) };
    socket.onAny((...event) => c.heard.push(event));
    socket.on("room:state", (v: unknown) => { c.view = v; });
    return c;
  }

  test("a non-guesser is never sent the phrase or solver chat; a reconnecting solver still gets both", async () => {
    const ann = client(), bob = client(), cy = client();
    const { code } = await ann.ask("room:create", { name: "Ann", avatar: "😎" });
    const { token } = await bob.ask("room:join", { code, name: "Bob", avatar: "😎" });
    await cy.ask("room:join", { code, name: "Cy", avatar: "😎" });
    ann.socket.emit("game:start");
    await until(() => !!ann.view?.choices);
    ann.socket.emit("phrase:choose", 0);
    await until(() => ann.view.phase === "round" && bob.view?.phase === "round" && cy.view?.phase === "round");
    const phrase: string = ann.view.phrase;

    bob.socket.emit("guess:send", phrase);
    await until(() => bob.view.phrase === phrase);
    bob.socket.emit("guess:send", SECRET);
    await until(() => ann.view.chat.some((m: any) => m.text === SECRET));

    bob.socket.disconnect();
    const again = client();
    assert.equal((await again.ask("room:join", { code, token, name: "", avatar: "" })).ok, true);
    await until(() => again.view?.phrase === phrase);
    assert.ok(again.view.chat.some((m: any) => m.text === SECRET));

    again.socket.emit("guess:send", `${SECRET} again`);
    await until(() => ann.view.chat.some((m: any) => m.text === `${SECRET} again`));
    cy.socket.emit("guess:send", "still wondering"); // forces one more broadcast to Cy
    await until(() => cy.view.chat.some((m: any) => m.text === "still wondering"));

    const heard = JSON.stringify(cy.heard);
    assert.ok(!heard.includes(SECRET), "solver chat reached a non-guesser");
    assert.ok(!heard.includes(phrase), "the phrase reached a non-guesser");
  });
});
