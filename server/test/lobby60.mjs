// Server on :4000 with DEFAULT timers (3 min lobby grace). Takes ~65s.
import { mk, emit, wait, ok } from "./lib.mjs";
const P = 4000;
const hostA = mk(P);                                  // scenario A: sole host
const rA = await emit(hostA, "room:create", { name: "Solo", avatar: "😎" });
const hostB = mk(P);                                  // scenario B: host + one guest
const rB = await emit(hostB, "room:create", { name: "Host", avatar: "😎" });
const guestB = mk(P); await emit(guestB, "room:join", { code: rB.code, name: "Guest", avatar: "🐱" });
await wait(200);
console.log("hosts go to the background (sockets drop) ...");
hostA.disconnect(); hostB.disconnect();
await wait(30_000);
const probe = mk(P);
// the room must still be joinable mid-absence (it is not dead)
const pj = await emit(probe, "room:join", { code: rA.code, name: "Friend", avatar: "🐸" });
ok(pj.ok, "30s in: sole-host room still exists and a friend can join via the invite link");
await wait(31_000);
console.log("60s elapsed - hosts return");
const a2 = mk(P); const ja = await emit(a2, "room:join", { code: rA.code, token: rA.token, name: "", avatar: "" });
await wait(300);
ok(ja.ok && a2.view.phase === "lobby", "A: sole host rejoins with token after 60s");
const meA = a2.view.players.find(p => p.id === a2.view.meId);
ok(meA.name === "Solo" && meA.isHost && meA.connected, "A: host role intact");
ok(a2.view.players.length === 2 && a2.view.players.some(p => p.name === "Friend"), "A: friend who joined meanwhile is in the room too");
const b2 = mk(P); const jb = await emit(b2, "room:join", { code: rB.code, token: rB.token, name: "", avatar: "" });
await wait(300);
ok(jb.ok && b2.view.players.find(p => p.id === b2.view.meId).isHost, "B: host (with guest present) still host after 60s away");
ok(guestB.view.players.find(p => p.name === "Host").connected && guestB.view.players.find(p => p.name === "Host").isHost, "B: guest sees host back, still host");
process.exit(process.exitCode ?? 0);
