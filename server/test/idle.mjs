import { mk, emit, wait, ok, until } from "./lib.mjs";
const a = mk(4002), b = mk(4002);
const r = await emit(a, "room:create", { name: "Ann", avatar: "😎" });
await emit(b, "room:join", { code: r.code, name: "Bob", avatar: "🐱" });
await wait(1500);
a.emit("room:settings", { cycles: 2, roundSeconds: 60, categories: ["food"] }); // activity resets idle clock
await wait(2000);
ok(!a.closed, "room alive 2s after last action (idle limit 3s)");
const t = await until(() => a.closed && b.closed, 4000);
ok(t > 0, `idle room closed with notice to both players: "${a.closed}"`);
const p = mk(4002); const j = await emit(p, "room:join", { code: r.code, name: "X", avatar: "😎" });
ok(!j.ok, "idle-closed room can't be joined");
process.exit(process.exitCode ?? 0);
