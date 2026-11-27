// Leaving a room: immediate removal, the existing hand-over / skip rules, and no way back in with the old token.
// Starts its own server on port 4060: npm run test:leave
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { after, afterEach, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { io } from "../../client/node_modules/socket.io-client/build/esm/index.js";

const PORT = 4060;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let server: ChildProcess;
let open: Client[] = [];

before(async () => {
  server = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    // a long grace period, so anything that happens at once can't be the disconnect timer
    env: { ...process.env, PORT: String(PORT), NODE_ENV: "test", GRACE_MS: "30000", LOBBY_GRACE_MS: "30000",
      PUBLIC_START_COUNTDOWN_S: "0.5", CREATES_PER_MIN: "1000", JOINS_PER_MIN: "1000", MATCHES_PER_MIN: "1000", FAILED_JOINS_MAX: "1000" },
  });
  await new Promise<void>((resolve, reject) => {
    server.on("exit", (code) => reject(new Error(`server exited with ${code}`)));
    server.stdout!.on("data", (d) => { if (String(d).includes(`:${PORT}`)) resolve(); });
  });
});
afterEach(() => { open.forEach((c) => { c.socket.emit("room:leave"); c.socket.disconnect(); }); open = []; });
after(() => { server.kill(); });

function client() {
  const socket = io(`http://localhost:${PORT}`, { forceNew: true });
  const c = {
    socket, view: null as any, token: "", code: "",
    ask: (event: string, payload: unknown) => new Promise<any>((r) => socket.emit(event, payload, r)),
    async enter(event: "room:create" | "room:join" | "room:play", name: string, code?: string) {
      const r = await c.ask(event, { name, avatar: "😎", code });
      assert.equal(r.ok, true, r.error);
      c.token = r.token; c.code = r.code;
    },
    /** What the app does on Leave. */
    leave: () => socket.emit("room:leave", { code: c.code, token: c.token }),
    /** What the app would do on refresh if it had kept the token. */
    rejoin: () => client().ask("room:join", { code: c.code, token: c.token, name: "", avatar: "" }),
  };
  socket.on("room:state", (v: unknown) => { c.view = v; });
  open.push(c);
  return c;
}
type Client = ReturnType<typeof client>;

async function privateRoom() {
  const [ann, bob, cy] = [client(), client(), client()];
  await ann.enter("room:create", "Ann");
  await bob.enter("room:join", "Bob", ann.code);
  await cy.enter("room:join", "Cy", ann.code);
  await wait(150);
  return [ann, bob, cy];
}
async function liveRound() {
  const people = await privateRoom();
  people[0].socket.emit("game:start");
  await wait(150);
  people[0].socket.emit("phrase:choose", 0); // the host describes first
  await wait(150);
  assert.equal(people[0].view.phase, "round");
  return people;
}
const names = (c: Client) => c.view.players.map((p: any) => p.name);
const host = (c: Client) => c.view.players.find((p: any) => p.isHost)?.name;
async function assertGone(c: Client) {
  assert.equal((await c.rejoin()).ok, false, "the old token gets nobody back in");
}

test("lobby: gone at once", async () => {
  const [ann, bob, cy] = await privateRoom();
  bob.leave();
  await wait(150);
  assert.deepEqual(names(ann), ["Ann", "Cy"]);
  assert.equal(cy.view.phase, "lobby");
  await assertGone(bob);
});

test("lobby host: host passes on", async () => {
  const [ann, bob, cy] = await privateRoom();
  ann.leave();
  await wait(150);
  assert.deepEqual(names(bob), ["Bob", "Cy"]);
  assert.equal(host(cy), "Bob");
  await assertGone(ann);
});

test("live round, guesser: removed, round goes on", async () => {
  const [ann, bob, cy] = await liveRound();
  bob.leave();
  await wait(150);
  assert.deepEqual(names(ann), ["Ann", "Cy"]);
  assert.equal(cy.view.phase, "round");
  assert.equal(ann.view.describerId, ann.view.meId);
  assert.ok(cy.view.chat.some((m: any) => m.text === "Bob left"));
  await assertGone(bob);
});

test("live round, last guesser still guessing: round ends", async () => {
  const [ann, bob, cy] = await liveRound();
  bob.socket.emit("guess:send", ann.view.phrase);
  await wait(150);
  cy.leave();
  await wait(150);
  assert.equal(bob.view.phase, "roundEnd");
});

test("live round, describer who is also host: round skipped and host passes on", async () => {
  const [ann, bob, cy] = await liveRound();
  ann.leave();
  await wait(150);
  assert.equal(bob.view.phase, "roundEnd");
  assert.equal(bob.view.result.skipped, true);
  assert.deepEqual(names(cy), ["Bob", "Cy"]);
  assert.equal(host(cy), "Bob");
  await assertGone(ann);
});

test("host who is not describing: host passes on, round goes on", async () => {
  const [ann, bob, cy] = await privateRoom();
  ann.socket.emit("game:start");
  await wait(150);
  ann.socket.emit("phrase:choose", 0);
  await wait(150);
  ann.socket.emit("round:next"); // not in the break yet: ignored
  bob.socket.emit("guess:send", ann.view.phrase);
  cy.socket.emit("guess:send", ann.view.phrase);
  await wait(150);
  ann.socket.emit("round:next");
  await wait(150);
  bob.socket.emit("phrase:choose", 0); // Bob describes round 2
  await wait(150);
  assert.equal(cy.view.phase, "round");
  ann.leave();
  await wait(150);
  assert.equal(cy.view.phase, "round");
  assert.equal(host(cy), "Bob");
  assert.deepEqual(names(bob), ["Bob", "Cy"]);
});

test("public game down to one player: back to waiting", async () => {
  const [a, b, c] = [client(), client(), client()];
  await a.enter("room:play", "Pa"); await b.enter("room:play", "Pb"); await c.enter("room:play", "Pc");
  await wait(1200);
  assert.equal(a.view.phase, "choosing");
  b.leave(); c.leave();
  await wait(200);
  assert.equal(a.view.phase, "lobby");
  assert.deepEqual(names(a), ["Pa"]);
  await assertGone(b);
});

test("Leave pressed while offline applies once the connection is back", async () => {
  const [ann, bob] = await liveRound();
  const bobsId = bob.view.meId;
  bob.socket.disconnect();
  await wait(150);
  assert.equal(ann.view.players.find((p: any) => p.id === bobsId).connected, false, "only disconnected so far");
  bob.leave(); // queued by socket.io
  bob.socket.connect(); // a new server-side connection that has no seat
  await wait(400);
  assert.deepEqual(names(ann), ["Ann", "Cy"]);
  await assertGone(bob);
});

test("a wrong token removes nobody", async () => {
  const [ann, bob] = await privateRoom();
  const stranger = client();
  stranger.socket.emit("room:leave", { code: ann.code, token: "nope" });
  bob.socket.emit("room:leave", { code: ann.code, token: "nope" }); // nor the sender's own seat
  await wait(150);
  assert.equal(names(ann).length, 3);
});
