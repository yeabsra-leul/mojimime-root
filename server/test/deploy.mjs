// Run against a PRODUCTION-mode server on :4010 started with CLIENT_ORIGIN=https://app.example.com TRUST_PROXY_HOPS=1 LOG_LEVEL=debug.
// Args: "pre" (connect, play with websockets, keep sockets) then the caller sends SIGTERM and runs "post".
import { io } from "../../client/node_modules/socket.io-client/build/esm/index.js";
import { emit, wait, ok } from "./lib.mjs";
const URL = "http://localhost:4010";
const conn = (origin, xff, transports = ["websocket"]) => new Promise((res) => {
  const s = io(URL, { forceNew: true, reconnection: false, transports, extraHeaders: { ...(origin ? { origin } : {}), ...(xff ? { "x-forwarded-for": xff } : {}) } });
  s.on("connect", () => res({ s, ok: true })); s.on("connect_error", (e) => res({ s, ok: false, err: e.message }));
});
const bad = await conn("https://evil.example.net");
ok(!bad.ok, `websocket from a disallowed Origin is refused (${bad.err})`);
const good = await conn("https://app.example.com", "203.0.113.50, 198.51.100.7");
ok(good.ok, "websocket from CLIENT_ORIGIN connects");
const s = good.s; let restarting = null, state = null;
s.on("server:restarting", (m) => { restarting = m; console.log("   client received server:restarting:", m); });
s.on("room:state", (v) => state = v);
const r = await emit(s, "room:create", { name: "Ann", avatar: "😎" });
ok(r.ok, "create room through the container");
const h = await (await fetch(URL + "/health")).json();
ok(h.rooms === 1 && h.connections >= 1 && h.connectedPlayers === 1, `/health counts: ${JSON.stringify(h)}`);
if (process.argv[2] === "wait") {
  console.log("READY"); await wait(15000);
  ok(!!restarting, "client got the restart notice");
}
process.exit(process.exitCode ?? 0);
