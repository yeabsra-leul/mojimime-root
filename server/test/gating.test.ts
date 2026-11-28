// ENABLED_LANGUAGES: what clients can see and pick, and when the server refuses to start.
// Starts its own servers on ports 4040 and 4041: npm run test:gating
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { io } from "../../client/node_modules/socket.io-client/build/esm/index.js";
import { LANGUAGES, languageProblems, parseEnabled } from "../src/languages";

const cwd = fileURLToPath(new URL("..", import.meta.url));
const startServer = (port: number, enabled: string | undefined) => {
  const env: NodeJS.ProcessEnv = { ...process.env, PORT: String(port), NODE_ENV: "test", ENABLED_LANGUAGES: enabled };
  if (enabled === undefined) delete env.ENABLED_LANGUAGES;
  return spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { cwd, env });
};

/** A host in a fresh room on a server with this ENABLED_LANGUAGES. */
async function hostOn(t: TestContext, port: number, enabled: string | undefined) {
  const server = startServer(port, enabled);
  const socket = io(`http://localhost:${port}`, { forceNew: true, autoConnect: false });
  t.after(() => { socket.disconnect(); server.kill(); });
  await new Promise<void>((resolve, reject) => {
    server.on("exit", (code) => reject(new Error(`server exited with ${code}`)));
    server.stdout.on("data", (d) => { if (String(d).includes(`:${port}`)) resolve(); });
  });
  const state: { view?: any } = {};
  socket.on("room:state", (v: unknown) => { state.view = v; });
  socket.connect();
  await new Promise((r) => socket.emit("room:create", { name: "Ann", avatar: "😎" }, r));
  const wait = () => new Promise((r) => setTimeout(r, 200));
  await wait();
  return {
    view: () => state.view,
    ask: async (language: string) => {
      socket.emit("room:settings", { ...state.view.settings, rounds: 2, language });
      await wait();
      return state.view.settings;
    },
  };
}

test("default: only English is listed, and asking for am gets English", async (t) => {
  const host = await hostOn(t, 4040, undefined);
  assert.deepEqual(host.view().languages.map((l: { id: string }) => l.id), ["en"]);
  const settings = await host.ask("am");
  assert.equal(settings.language, "en");
  assert.equal(settings.rounds, 2, "the rest of the settings still apply");
});

test("ENABLED_LANGUAGES=en,am: both listed, am works, om does not", async (t) => {
  const host = await hostOn(t, 4041, "en,am");
  assert.deepEqual(host.view().languages.map((l: { id: string }) => l.id), ["en", "am"]);
  assert.equal((await host.ask("am")).language, "am");
  assert.equal((await host.ask("om")).language, "en");
});

test("parsing keeps English and ignores blanks and repeats", () => {
  assert.deepEqual(parseEnabled(undefined), ["en"]);
  assert.deepEqual(parseEnabled(""), ["en"]);
  assert.deepEqual(parseEnabled(" AM, om ,,am"), ["en", "am", "om"]);
});

test("an unknown or undersized language is a problem", () => {
  assert.deepEqual(languageProblems(["en", "am", "om"], LANGUAGES), []);
  const am = LANGUAGES.get("am")!;
  const short = new Map(LANGUAGES).set("am", { ...am, phrases: { ...am.phrases, food: am.phrases.food.slice(0, 99) } });
  assert.deepEqual(languageProblems(["am"], short), ['"am" has 99 food phrases, needs 100']);
  const padded = new Map(LANGUAGES).set("am", { ...am, phrases: { ...am.phrases, food: Array(100).fill({ text: "ዳቦ", level: 2 }) } });
  assert.equal(languageProblems(["am"], padded).length, 1, "repeats don't count");
  assert.match(languageProblems(["xx"], LANGUAGES)[0], /"xx" has no phrase file/);
});

test("the server refuses to start and says why", async () => {
  const server = startServer(4040, "en,xx");
  let stderr = "";
  server.stderr.on("data", (d) => { stderr += d; });
  const code = await new Promise((resolve) => server.on("close", resolve));
  assert.equal(code, 1);
  assert.match(stderr, /Refusing to start[\s\S]*"xx" has no phrase file/);
});
