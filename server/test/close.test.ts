// Close-guess detection and delivery. Starts its own server on port 4020: npm run test:close
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { io } from "../../client/node_modules/socket.io-client/build/esm/index.js";
import { distance, isClose } from "../src/match";

const close = (guess: string, phrase: string) => assert.equal(isClose(guess, phrase), true, `"${guess}" should be close to "${phrase}"`);
const notClose = (guess: string, phrase: string) => assert.equal(isClose(guess, phrase), false, `"${guess}" should not be close to "${phrase}"`);

test("distance counts edits and neighbour swaps", () => {
  const d = (a: string, b: string) => distance([...a], [...b]);
  assert.equal(d("tiger", "tiger"), 0);
  assert.equal(d("tigre", "tiger"), 1);
  assert.equal(d("tger", "tiger"), 1);
  assert.equal(d("ca", "abc"), 2); // true Damerau-Levenshtein, not the restricted variant
  assert.equal(d("", "abc"), 3);
});
test("typos: 1 edit for 4-7 characters", () => {
  close("tger", "Tiger"); close("tigerr", "Tiger"); close("tiper", "Tiger"); close("lion", "Lions");
  notClose("tipr", "Tiger"); notClose("zebra", "Tiger");
});
test("typos: 2 edits for 8 or more", () => {
  close("elefant", "Elephant"); notClose("elefent", "Elephant"); close("pengiun s", "Penguins"); close("the lion kin", "The Lion King"); close("lion kng", "The Lion King");
  notClose("elefen", "Elephant");
});
test("length boundaries", () => {
  close("pizz", "Piza"); // 4 characters: 1 edit
  notClose("abcdexx", "abcdefg"); // 7: 2 edits is too many
  close("abcdefxx", "abcdefgh"); // 8: 2 edits
});
test("transposition", () => { close("tigre", "Tiger"); close("Japna", "Japan"); });
test("3 characters or fewer are never close", () => {
  notClose("ca", "Cat"); notClose("cats", "Cat"); notClose("cta", "Cat"); notClose("the an", "The Ant");
});
test("correct guesses are not close", () => {
  for (const [g, p] of [["Tiger", "Tiger"], ["  TIGER!! ", "Tiger"], ["lion king", "The Lion King"], ["spider man", "Spider-Man"]]) notClose(g, p);
});

type Seen = { event: string; args: unknown[] };
const PORT = 4020;

test("the close event reaches only the guesser's own socket", async (t) => {
  const server = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)), env: { ...process.env, PORT: String(PORT), NODE_ENV: "test" },
  });
  const sockets: ReturnType<typeof io>[] = [];
  t.after(() => { sockets.forEach((s) => s.disconnect()); server.kill(); });
  await new Promise<void>((resolve, reject) => {
    server.on("exit", (code) => reject(new Error(`server exited with ${code}`)));
    server.stdout.on("data", (d) => { if (String(d).includes(`:${PORT}`)) resolve(); });
  });

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const player = () => {
    const socket = io(`http://localhost:${PORT}`, { forceNew: true });
    sockets.push(socket);
    const seen: Seen[] = [];
    const state: { view?: any } = {};
    socket.onAny((event: string, ...args: any[]) => { seen.push({ event, args }); if (event === "room:state") state.view = args[0]; });
    const ask = (event: string, payload: unknown) => new Promise<any>((r) => socket.emit(event, payload, r));
    return { socket, seen, state, ask };
  };
  const [describer, guesser, other, bystander] = [player(), player(), player(), player()];
  const { code } = await describer.ask("room:create", { name: "Ann", avatar: "😎" });
  await guesser.ask("room:join", { code, name: "Bob", avatar: "😎" });
  await other.ask("room:join", { code, name: "Cy", avatar: "😎" });
  await bystander.ask("room:create", { name: "Elsewhere", avatar: "😎" });
  describer.socket.emit("game:start");
  await wait(300);
  const choices: { phrase: string }[] = describer.state.view.choices;
  const index = choices.findIndex((c) => c.phrase.replace(/^(the|a|an) /i, "").length >= 5);
  assert.ok(index >= 0, "no long enough phrase offered");
  const typo = choices[index].phrase.slice(0, -1);
  describer.socket.emit("phrase:choose", index);
  await wait(300);

  const closeEvents = (p: ReturnType<typeof player>) => p.seen.filter((e) => e.event === "guess:close");
  guesser.socket.emit("guess:send", "qqqqqqqqqqqqqqqqqqqq");
  await wait(250);
  assert.equal(closeEvents(guesser).length, 0, "a far guess gets no event");
  guesser.socket.emit("guess:send", typo);
  await wait(400);

  assert.equal(closeEvents(guesser).length, 1);
  const payload = closeEvents(guesser)[0].args[0] as { messageId: string };
  assert.deepEqual(Object.keys(payload), ["messageId"], "no distance or letter hints");
  const message = other.state.view.chat.find((m: { id: string }) => m.id === payload.messageId);
  assert.equal(message.text, typo);
  for (const p of [describer, other, bystander]) assert.equal(closeEvents(p).length, 0, "never delivered to other sockets");
  for (const p of [describer, guesser, other]) {
    const sent = p.state.view.chat.find((m: { id: string }) => m.id === payload.messageId);
    assert.deepEqual(Object.keys(sent).sort(), ["id", "kind", "playerId", "text"], "shared chat carries no closeness flag");
    assert.equal(sent.kind, "guess");
  }
});
