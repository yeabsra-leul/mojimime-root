// Server on :4003 with DEFAULT limits (5 creates/min, 20 joins/min, 10 failed joins/10min per IP).
import { mk, emit, wait, ok } from "./lib.mjs";
const P = 4003;
// --- create: 5 per minute
const c = mk(P); const codes = [];
const res = [];
for (let i = 0; i < 7; i++) { const s = mk(P); res.push(await emit(s, "room:create", { name: "R" + i, avatar: "😎" })); }
ok(res.slice(0, 5).every(r => r.ok) && res.slice(5).every(r => !r.ok), `creates: first 5 ok, 6th+ rejected (${res.map(r => r.ok ? "ok" : "no").join(",")})`);
ok(res[5].error.includes("Too many"), `rejection message: "${res[5].error}"`);
const room = res[0].code;
// --- failed-join lockout: enumerate wrong codes
const e = mk(P); const f = [];
for (let i = 0; i < 12; i++) f.push(await emit(e, "room:join", { code: "ZZ" + String(i).padStart(2, "A"), name: "Scan", avatar: "😎" }));
const notFound = f.filter(r => r.error === "Room not found").length;
ok(notFound === 10 && f.slice(10).every(r => r.error.includes("Too many")), `wrong codes: ${notFound} answered "not found", then locked out`);
const good = await emit(mk(P), "room:join", { code: room, name: "Legit", avatar: "😎" });
ok(!good.ok && good.error.includes("Too many"), "locked-out IP can't join even a REAL code (no oracle)");
// --- same checks on a fresh IP-equivalent: not possible locally, so verify the join bucket separately with the proxy-header path
process.exit(process.exitCode ?? 0);
