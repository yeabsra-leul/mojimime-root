// Server on :4001 with LOBBY_GRACE_MS=1500 EMPTY_ROOM_MS=3000: proves the sole-player rule beyond the grace window.
import { mk, emit, wait, ok } from "./lib.mjs";
const P = 4001;
const a = mk(P); const r = await emit(a, "room:create", { name: "Solo", avatar: "😎" });
a.disconnect(); await wait(2600);   // > lobby grace (1.5s), < empty-room window (3s)
const a2 = mk(P); const j = await emit(a2, "room:join", { code: r.code, token: r.token, name: "", avatar: "" }); await wait(200);
ok(j.ok && a2.view.players.length === 1 && a2.view.players[0].isHost, "sole host gone > lobby grace is NOT removed; rejoins as host");
// two players: host gone past grace while guest stays -> host passes (normal rule still works)
const h = mk(P); const rh = await emit(h, "room:create", { name: "H", avatar: "😎" });
const g = mk(P); await emit(g, "room:join", { code: rh.code, name: "G", avatar: "🐱" }); await wait(100);
h.disconnect(); await wait(2300);
ok(g.view.players.length === 1 && g.view.players[0].isHost, "host gone > lobby grace with a guest present -> removed, guest becomes host");
process.exit(process.exitCode ?? 0);
