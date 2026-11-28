// Matchmaking and public games end to end, with real sockets and shortened real timers.
// Starts its own servers on ports 4050 to 4052: npm run test:public
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { after, afterEach, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { io } from "../../client/node_modules/socket.io-client/build/esm/index.js";

const cwd = fileURLToPath(new URL("..", import.meta.url));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function startServer(port: number, env: Record<string, string>): Promise<ChildProcess> {
  const server = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { cwd, env: { ...process.env, ...env, PORT: String(port), NODE_ENV: "test" } });
  await new Promise<void>((resolve, reject) => {
    server.on("exit", (code) => reject(new Error(`server exited with ${code}`)));
    server.stdout!.on("data", (d) => { if (String(d).includes(`:${port}`)) resolve(); });
  });
  return server;
}

type View = any;
function client(port: number) {
  const socket = io(`http://localhost:${port}`, { forceNew: true, autoConnect: false });
  const c = {
    socket,
    view: null as View,
    views: [] as View[],
    online: -1,
    ask: (event: string, payload?: unknown) => new Promise<any>((r) => socket.emit(event, payload, r)),
    play: (name = "Pat") => c.ask("room:play", { name, avatar: "😎" }),
    create: (name = "Priv") => c.ask("room:create", { name, avatar: "😎" }),
    join: (code: string, extra: object = {}) => c.ask("room:join", { code, name: "Joiner", avatar: "😎", ...extra }),
  };
  socket.on("room:state", (v: View) => { c.view = v; c.views.push(v); });
  socket.on("public:online", (n: number) => { c.online = n; });
  socket.connect();
  return c;
}
type Client = ReturnType<typeof client>;

async function until(what: string, ok: () => boolean, ms = 6000) {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) assert.fail(`timed out waiting for: ${what}`);
    await wait(20);
  }
}

describe("public games", () => {
  const PORT = 4050, COUNTDOWN = 1500, PODIUM = 1200, GRACE = 800;
  let server: ChildProcess;
  let open: Client[] = [];
  const player = () => { const c = client(PORT); open.push(c); return c; };
  const closeAll = async () => { open.forEach((c) => { c.socket.emit("room:leave"); }); await wait(100); open.forEach((c) => c.socket.disconnect()); open = []; await wait(200); };

  before(async () => {
    server = await startServer(PORT, {
      PUBLIC_START_COUNTDOWN_S: String(COUNTDOWN / 1000), PUBLIC_PODIUM_MS: String(PODIUM), GRACE_MS: String(GRACE),
      CHOOSING_MS: "4000", TURN_END_MS: "400", MATCHES_PER_MIN: "1000", CREATES_PER_MIN: "1000", JOINS_PER_MIN: "1000",
    });
  });
  afterEach(closeAll); // even after a failure, so one test's players are never matched into the next
  after(() => { server.kill(); });

  /** Three players matched together (the third joins during the countdown), waited until the game starts. */
  async function startedGame() {
    const three = [player(), player(), player()];
    for (const [i, c] of three.entries()) assert.equal((await c.play(`P${i + 1}`)).ok, true);
    await until("game start", () => three.every((c) => c.view?.phase === "choosing"));
    return three;
  }

  /** Plays the current turn to its end: the describer picks, then every guesser answers correctly. */
  async function playTurn(all: Client[]) {
    const describer = all.find((c) => c.view.meId === c.view.describerId)!;
    if (describer.view.phase === "choosing") describer.socket.emit("phrase:choose", 0);
    await until("turn", () => all.every((c) => c.view.phase === "turn"));
    for (const c of all) {
      if (c !== describer && !c.view.players.find((p: any) => p.id === c.view.meId).hasGuessed) c.socket.emit("guess:send", describer.view.phrase);
    }
    await until("turn end", () => all.every((c) => c.view.phase === "turnEnd"));
    return describer.view.meId as string;
  }

  test("two players pressing Play land in the same public room, with no host and fixed settings", async () => {
    const [a, b] = [player(), player()];
    const first = await a.play("Ann");
    await until("seen", () => !!a.view);
    assert.equal(a.view.minPlayers, 2);
    assert.equal(a.view.deadline, null, "no countdown below the minimum");
    const second = await b.play("Bob");
    assert.equal(first.code, second.code);
    await until("both seen", () => a.view.players.length === 2);
    assert.equal(a.view.isPublic, true);
    assert.equal(a.view.phase, "lobby");
    assert.ok(a.view.deadline, "the second player starts the countdown");
    assert.deepEqual(a.view.players.map((p: any) => p.isHost), [false, false]);
    assert.deepEqual(a.view.settings, { rounds: 3, turnSeconds: 60, categories: ["movies", "songs", "countries", "food", "animals"], language: "en" });
    a.socket.emit("room:settings", { ...a.view.settings, rounds: 1, turnSeconds: 90 });
    a.socket.emit("game:start");
    await wait(300);
    assert.equal(a.view.settings.turnSeconds, 60, "nobody can change settings");
    assert.equal(a.view.phase, "lobby", "nobody can start it by hand");
  });

  test("the 11th player goes to a new room, and the fullest room with space is chosen", async () => {
    const people = Array.from({ length: 11 }, () => player());
    const codes: string[] = [];
    for (const c of people) codes.push((await c.play()).code);
    assert.equal(new Set(codes.slice(0, 10)).size, 1);
    assert.notEqual(codes[10], codes[0]);
    await until("full room", () => people[0].view.players.length === 10);
    // a seat frees up in the big room: it beats the room with one player, even mid-game
    await until("big game running", () => people[0].view.phase !== "lobby");
    people[9].socket.emit("room:leave");
    await wait(200);
    assert.equal((await player().play()).code, codes[0]);
  });

  test("a private room is never matched", async () => {
    const host = player(), friend = player();
    const priv = await host.create();
    await friend.join(priv.code);
    const stranger = player();
    const matched = await stranger.play();
    assert.notEqual(matched.code, priv.code);
    await wait(200);
    assert.equal(host.view.players.length, 2);
    assert.equal(host.view.isPublic, false);
    assert.equal(stranger.view.isPublic, true);
  });

  test("players online counts public rooms only", async () => {
    const watcher = player();
    const host = player();
    await host.create();
    await wait(400);
    assert.equal(watcher.online, 0, "private players are not counted");
    const [a, b] = [player(), player()];
    await a.play(); await b.play();
    await until("2 online", () => watcher.online === 2);
    b.socket.emit("room:leave");
    await until("1 online", () => watcher.online === 1);
    await until("leaver gets the count again", () => b.online === 1);
  });

  test("the countdown carries a server timestamp, cancels below the minimum and restarts", async () => {
    const [a, b] = [player(), player()];
    await a.play();
    const before = Date.now();
    const second = await b.play("Bob");
    await until("countdown", () => !!a.view.deadline);
    const first = a.view.deadline;
    assert.ok(Math.abs(first - before - COUNTDOWN) < 500, "deadline is now + countdown");
    b.socket.disconnect();
    await until("cancelled", () => a.view.deadline === null);
    await wait(COUNTDOWN + 400);
    assert.equal(a.view.phase, "lobby", "a cancelled countdown never fires");
    const again = player();
    assert.equal((await again.play()).code, second.code);
    await until("restarted", () => !!a.view.deadline);
    assert.ok(a.view.deadline > first + COUNTDOWN, "a fresh countdown, not the old one");
    await until("starts", () => a.view.phase === "choosing");
  });

  test("the countdown length is the configured one, and a join during it doesn't reset it", async () => {
    const two = [player(), player()];
    for (const c of two) await c.play();
    await until("countdown", () => !!two[0].view.deadline);
    const { deadline, serverNow, startCountdownSeconds } = two[0].view;
    assert.equal(startCountdownSeconds, COUNTDOWN / 1000);
    assert.ok(Math.abs(deadline - serverNow - COUNTDOWN) < 300, `${deadline - serverNow}ms left`);

    await wait(COUNTDOWN / 2);
    const third = player();
    await third.play("Cy");
    await until("third seen", () => two[0].view.players.length === 3);
    assert.equal(third.view.phase, "lobby");
    assert.equal(two[0].view.deadline, deadline, "same deadline");

    await until("start", () => third.view.phase === "choosing", COUNTDOWN);
    assert.ok(Date.now() >= deadline - 100 && Date.now() < deadline + 700, "starts on the original deadline");
    assert.equal(third.view.roundNo, 1);
    assert.equal(third.view.turnsInRound, 3, "joined before the first round began");
  });

  test("leaving below the minimum cancels the countdown", async () => {
    const two = [player(), player()];
    for (const c of two) await c.play();
    await until("countdown", () => !!two[0].view.deadline);
    two[1].socket.emit("room:leave");
    await until("cancelled", () => two[0].view.deadline === null);
    await wait(COUNTDOWN + 400);
    assert.equal(two[0].view.phase, "lobby");
    assert.equal(two[0].view.players.length, 1);
  });

  test("late join mid-turn: guesser with 0 points now, describer from the next round; phrase stays secret", async () => {
    const three = await startedGame();
    const describer = three.find((c) => c.view.meId === c.view.describerId)!;
    const phrase: string = describer.view.choices[0].phrase;
    const secrets = new Set<string>(describer.view.choices.map((c: any) => c.phrase));
    describer.socket.emit("phrase:choose", 0);
    await until("turn", () => three.every((c) => c.view.phase === "turn"));

    const late = player();
    await late.play("Late");
    await until("late joiner sees the turn", () => late.view?.phase === "turn");
    const me = () => late.view.players.find((p: any) => p.id === late.view.meId);
    assert.equal(me().score, 0);
    assert.notEqual(late.view.describerId, late.view.meId);
    assert.equal(late.view.phrase, null);
    assert.equal(late.view.choices, null);
    assert.ok(late.view.masked.flat().some((x: any) => x.hidden));
    assert.deepEqual([late.view.roundNo, late.view.turnNo, late.view.turnsInRound], [1, 1, 3], "the round in progress keeps its 3 turns");

    late.socket.emit("guess:send", phrase);
    await until("late joiner scores", () => me().score >= 100);
    const all = [...three, late];
    const describers = [await playTurn(all)];
    for (let turn = 2; turn <= 11; turn++) {
      // turns 1-3 make up round 1; the late joiner makes rounds 2 and 3 four turns each
      const expected = turn <= 3 ? [1, turn, 3] : turn <= 7 ? [2, turn - 3, 4] : [3, turn - 7, 4];
      await until(`turn ${turn}`, () => all.every((c) => c.view.phase === "choosing" && c.view.roundNo === expected[0] && c.view.turnNo === expected[1]));
      for (const c of all) if (c.view.meId === c.view.describerId) c.view.choices.forEach((x: any) => secrets.add(x.phrase));
      assert.equal(all[0].view.turnsInRound, expected[2]);
      describers.push(await playTurn(all));
      assert.equal(all[0].view.upNext, turn === 11 ? "final" : turn === 3 || turn === 7 ? "round" : "turn");
    }
    assert.equal(new Set(describers.slice(0, 3)).size, 3);
    assert.ok(!describers.slice(0, 3).includes(late.view.meId), "not in the round they joined");
    for (const round of [describers.slice(3, 7), describers.slice(7)]) {
      assert.equal(new Set(round).size, 4);
      assert.ok(round.includes(late.view.meId), "describes from the next round on");
    }

    // every payload any player got while not describing and not yet right, over the whole game
    let checked = 0;
    for (const c of all) {
      for (const v of c.views) {
        if ((v.phase !== "choosing" && v.phase !== "turn") || v.meId === v.describerId) continue;
        if (v.phase === "turn" && v.players.find((p: any) => p.id === v.meId).hasGuessed) continue; // they're told
        checked++;
        assert.equal(v.phrase, null);
        assert.equal(v.choices, null);
        assert.equal(v.result, null);
        const sent = JSON.stringify(v);
        for (const s of secrets) assert.ok(!sent.includes(`"${s}"`), `"${s}" reached a guesser`);
      }
    }
    assert.ok(checked > 20);

    // podium, then the waiting lobby with fresh scores, then it starts again by itself
    await until("podium", () => all.every((c) => c.view.phase === "final"));
    const shown = Date.now();
    assert.ok(all[0].view.deadline > Date.now());
    assert.ok(all[0].view.players.some((p: any) => p.score > 0));
    all[0].socket.emit("game:again");
    await until("waiting lobby", () => all.every((c) => c.view.phase === "lobby"));
    assert.ok(Date.now() - shown >= PODIUM - 400, "the podium stays up");
    assert.ok(all[0].view.players.every((p: any) => p.score === 0));
    assert.ok(all[0].view.deadline, "countdown running again");
    await until("next game", () => all.every((c) => c.view.phase === "choosing"));
  });

  test("dropping to one player returns to the waiting lobby, not the podium", async () => {
    for (const how of ["leave", "disconnect"] as const) {
      const [a, b, c] = await startedGame();
      const describer = [a, b, c].find((x) => x.view.meId === x.view.describerId)!;
      describer.socket.emit("phrase:choose", 0);
      await until("turn", () => a.view.phase === "turn");
      const stays = [a, b, c].find((x) => x !== describer)!;
      stays.socket.emit("guess:send", describer.view.phrase);
      await wait(200);
      stays.views.length = 0;
      for (const other of [a, b, c].filter((x) => x !== stays)) {
        if (how === "leave") other.socket.emit("room:leave"); else other.socket.disconnect();
      }
      await until(`lobby after ${how}`, () => stays.view.phase === "lobby", GRACE + 2000);
      assert.ok(!stays.views.some((v) => v.phase === "final"), "no podium");
      assert.equal(stays.view.players.find((p: any) => p.id === stays.view.meId).score, 0);
      assert.equal(stays.view.deadline, null);
      await closeAll();
    }
  });

  test("an empty public room is not matched into", async () => {
    const a = player();
    const first = await a.play();
    a.socket.disconnect();
    await wait(200);
    assert.notEqual((await player().play()).code, first.code);
  });

  test("one seat per connection", async () => {
    const watcher = player(), a = player();
    await a.create();
    await a.play();
    assert.equal((await a.play()).ok, false, "already in a public game");
    await until("counted once", () => watcher.online === 1);
  });
});

describe("matchmaking limits", () => {
  let server: ChildProcess;
  const open: Client[] = [];
  const player = () => { const c = client(4051); open.push(c); return c; };
  before(async () => { server = await startServer(4051, { EMPTY_ROOM_MS: "800" }); });
  after(() => { open.forEach((c) => c.socket.disconnect()); server.kill(); });

  test("10 Play presses a minute per IP, never counted as failed code guesses", async () => {
    const results = [];
    for (let i = 0; i < 12; i++) results.push(await player().play());
    assert.equal(results.filter((r) => r.ok).length, 10);
    assert.match(results[11].error, /Too many/);
    // the code-guess allowance is untouched: still 10 wrong codes before the lockout
    const guesser = player();
    const errors = [];
    for (let i = 0; i < 11; i++) errors.push((await guesser.join(`ZZ${String(i).padStart(2, "A")}`)).error);
    assert.equal(errors.filter((e) => e === "Room not found").length, 10);
    assert.match(errors[10], /Too many/);
  });

  test("room cleanup applies to public rooms", async () => {
    const health = async () => (await fetch("http://localhost:4051/health")).json() as Promise<{ rooms: number }>;
    assert.ok((await health()).rooms > 0);
    open.forEach((c) => c.socket.disconnect());
    await wait(1600);
    assert.equal((await health()).rooms, 0);
  });
});

describe("default settings", () => {
  test("two players: Play, a 5 second countdown, the game, and back to waiting when one leaves", async (t) => {
    const server = await startServer(4052, {});
    const [ann, bob] = [client(4052), client(4052)];
    t.after(() => { ann.socket.disconnect(); bob.socket.disconnect(); server.kill(); });

    const first = await ann.play("Ann");
    await until("waiting", () => ann.view?.phase === "lobby");
    assert.equal(ann.view.minPlayers, 2);
    assert.equal(ann.view.deadline, null, "one player: still waiting");

    assert.equal((await bob.play("Bob")).code, first.code);
    await until("countdown", () => !!ann.view.deadline);
    assert.equal(ann.view.startCountdownSeconds, 5);
    assert.ok(Math.abs(ann.view.deadline - ann.view.serverNow - 5000) < 300);
    const began = Date.now();
    await until("start", () => ann.view.phase === "choosing" && bob.view.phase === "choosing", 7000);
    assert.ok(Date.now() - began > 4500 && Date.now() - began < 5800);
    assert.equal(ann.view.turnsInRound, 2);

    bob.socket.emit("room:leave");
    await until("back to waiting", () => ann.view.phase === "lobby", 2000);
    assert.equal(ann.view.players.length, 1);
    assert.equal(ann.view.deadline, null);
    assert.equal(ann.view.players[0].score, 0);
  });

  test("a bad value stops the server", async () => {
    await assert.rejects(startServer(4052, { PUBLIC_START_COUNTDOWN_S: "soon" }), /server exited with 1/);
  });
});
