// Banned emojis: derivation, server rejection, and that only the describer ever hears about them.
// Starts its own server on port 4070: npm run test:bans
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { io } from "../../client/node_modules/socket.io-client/build/esm/index.js";
import { findBanned, isBannedEmoji } from "../../shared/ban";
import { BAN_OVERRIDES } from "../src/ban-overrides";
import { banKey, bansFor } from "../src/bans";
import { LANGUAGES } from "../src/languages";
import { Room } from "../src/room";

describe("which emojis a phrase bans", () => {
  test("the emoji named after the phrase", () => {
    assert.deepEqual(bansFor("Pizza"), ["🍕"]);
    assert.deepEqual(bansFor("Hot Dog"), ["🌭"]);
  });
  test("a country bans its own flag and no other", () => assert.deepEqual(bansFor("Ethiopia"), ["🇪🇹"]));
  test("case, leading articles, punctuation and plurals don't matter", () => {
    for (const p of ["PIZZA", "the pizza", "A Pizza!", "Pizzas"]) assert.deepEqual(bansFor(p), ["🍕"], p);
    assert.ok(bansFor("Cherry").includes("🍒")); // "cherries"
  });
  test("matching part of a phrase bans nothing", () => {
    for (const p of ["The Lion King", "Spider-Man", "Chocolate Cake", "E.T."]) assert.deepEqual(bansFor(p), [], p);
  });
  test("overrides add near-misses", () => {
    assert.deepEqual(bansFor("Turkey").sort(), ["🦃", "🇹🇷"].sort()); // the flag is listed as "Türkiye"
  });
  test("overrides can remove a ban", () => {
    // Pizza has no removal in the file; add one for the test and rebuild the module
    BAN_OVERRIDES.Pizza = { remove: ["🍕"] };
    return import(`../src/bans.ts?removal`).then((m) => assert.deepEqual(m.bansFor("Pizza"), []))
      .finally(() => { delete BAN_OVERRIDES.Pizza; });
  });
  test("every override names a real phrase", () => {
    const phrases = new Set([...LANGUAGES.values()].flatMap((l) => Object.values(l.phrases).flat()).map((p) => banKey(p.text)));
    assert.deepEqual(Object.keys(BAN_OVERRIDES).filter((p) => !phrases.has(banKey(p))), []);
  });
});

describe("matching a clue", () => {
  const banned = (phrase: string, clue: string) => findBanned(clue, bansFor(phrase)) !== undefined;
  test("combined with others", () => {
    assert.ok(banned("Ethiopia", "☕🇪🇹"));
    assert.ok(!banned("Ethiopia", "☕🇪🇷🇹🇪"));
  });
  test("variation selectors, skin tones and ZWJ joins don't dodge it", () => {
    assert.ok(banned("Pizza", "🍕️"));
    assert.ok(banned("Pizza", "🍕︎"));
    assert.ok(banned("Pizza", "🍕‍☕"));
    assert.ok(banned("Spider", "🕷")); // banned form carries FE0F, this one doesn't
    assert.ok(banned("Polar Bear", "🐻‍❄"));
    assert.ok(banned("Cat", "🐈‍⬛"));
    assert.ok(isBannedEmoji("👶🏽", bansFor("Baby")));
  });
  test("parts of a banned sequence are fine on their own", () => assert.ok(!banned("Polar Bear", "🐻❄️")));
});

/** A room mid-turn on a chosen phrase. Player 0 describes. */
function playing(phrase: string) {
  const room = new Room("TEST", () => {});
  const players = ["A", "B", "C"].map((n, i) => room.addPlayer(n, "😎", `s${i}`) as Exclude<ReturnType<Room["addPlayer"]>, string>);
  room.start(players[0].id);
  room.choices = [{ phrase, category: "food" }];
  room.choose(players[0].id, 0);
  const send = (clue: string) => { players[0].clueLimit.take = () => true; return room.sendClue(players[0].id, clue); };
  return { room, players, send };
}

describe("in a turn", () => {
  test("the server rejects the clue and says which emoji", () => {
    const { room, send } = playing("Pizza");
    for (const clue of ["🍕", "🧀🍕🔥", "🍕️", "🧀 🍕"]) assert.match(send(clue) ?? "", /^🍕️? can't be used for this phrase$/u, clue);
    assert.equal(room.clues.length, 0);
    assert.equal(send("🧀🔥"), null);
    assert.equal(room.clues.length, 1);
  });
  test("a space can't split a flag past the check", () => {
    const { send } = playing("Ethiopia");
    assert.equal(send("\u{1F1EA} \u{1F1F9}"), "🇪🇹 can't be used for this phrase");
  });
  test("only the describer's view ever has the list, and it clears after the turn", () => {
    const { room, players } = playing("Pizza");
    assert.deepEqual(room.viewFor(players[0].id).banned, ["🍕"]);
    const guessersSee = () => players.slice(1).map((p) => room.viewFor(p.id));
    for (const v of guessersSee()) { assert.equal(v.banned, null); assert.ok(!JSON.stringify(v).includes("🍕")); }
    room.endTurn();
    for (const p of players) assert.equal(room.viewFor(p.id).banned, null);
    room.nextTurn(); // next describer is choosing: nothing carries over
    for (const p of players) assert.equal(room.viewFor(p.id).banned, null);
    assert.deepEqual(room.banned, []);
  });
});

describe("over the wire", () => {
  const PORT = 4070;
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

  test("guessers receive no banned list; the describer does, and gets the rejection", async () => {
    const host = client(), guest = client();
    const made = await host.ask("room:create", { name: "Host", avatar: "😎" });
    await guest.ask("room:join", { code: made.code, name: "Guest", avatar: "😎" });
    // every country bans its flag, so whichever is chosen there is something to leak
    host.socket.emit("room:settings", { rounds: 1, turnSeconds: 60, categories: ["countries"], language: "en" });
    host.socket.emit("game:start");
    await until(() => host.view?.phase === "choosing" && !!host.view.choices);
    host.socket.emit("phrase:choose", 0);
    await until(() => host.view.phase === "turn" && guest.view?.phase === "turn");
    const banned: string[] = host.view.banned;
    assert.ok(banned.length > 0);

    assert.equal(await host.ask("clue:send", `☕${banned[0]}`).then((r) => r.error), `${banned[0]} can't be used for this phrase`);
    await new Promise((r) => setTimeout(r, 1100)); // clue rate limit
    assert.equal((await host.ask("clue:send", "☕")).ok, true);
    await until(() => guest.view.clues.length === 1);

    const heard = JSON.stringify(guest.heard);
    for (const e of banned) assert.ok(!heard.includes(e), "a banned emoji reached the guesser");
    for (const [event, view] of guest.heard) if (event === "room:state") assert.equal((view as any).banned, null);
  });
});
