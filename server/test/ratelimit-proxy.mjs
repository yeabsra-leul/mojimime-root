// Server on :4004 with TRUST_PROXY_HOPS=1 and default limits. Simulates different client IPs via X-Forwarded-For
// (the value a reverse proxy appends is the LAST entry; anything the client puts before it is ignored).
import { io } from "../../client/node_modules/socket.io-client/build/esm/index.js";
import { emit, ok } from "./lib.mjs";
const as = (ip) => io("http://localhost:4004", { forceNew: true, extraHeaders: { "x-forwarded-for": ip }, transports: ["polling"] });
const owner = as("7.7.7.7"); const r = await emit(owner, "room:create", { name: "Owner", avatar: "😎" });
// IP 1.1.1.1 burns its 10 failed joins
const a = as("1.1.1.1"); let last;
for (let i = 0; i < 11; i++) last = await emit(a, "room:join", { code: "QQQ" + "ABCDEFGHIJK"[i], name: "x", avatar: "😎" });
ok(!last.ok && last.error.includes("Too many"), "IP 1.1.1.1 locked out after 10 wrong codes");
// a different IP is unaffected
const b = as("2.2.2.2"); const jb = await emit(b, "room:join", { code: r.code, name: "Other", avatar: "🐱" });
ok(jb.ok, "IP 2.2.2.2 is unaffected and can join");
// spoofing: client prepends a fake IP; the proxy-appended (last) entry still identifies it as 1.1.1.1
const sp = as("9.9.9.9, 1.1.1.1"); const js = await emit(sp, "room:join", { code: r.code, name: "Spoof", avatar: "🐱" });
ok(!js.ok && js.error.includes("Too many"), "spoofed leading X-Forwarded-For entry doesn't dodge the lockout");
// join-rate bucket: 20 valid joins (token rejoins) per minute, the 21st is refused
const c = as("3.3.3.3"); const res = [];
for (let i = 0; i < 22; i++) res.push(await emit(c, "room:join", { code: r.code, token: r.token, name: "", avatar: "" }));
const okN = res.filter(x => x.ok).length;
ok(okN === 20 && res[20].error?.includes("Too many"), `join bucket: ${okN} allowed in a burst, then refused`);
// create bucket is also per IP
const cr = []; for (let i = 0; i < 6; i++) cr.push(await emit(as("4.4.4.4"), "room:create", { name: "N" + i, avatar: "😎" }));
ok(cr.slice(0, 5).every(x => x.ok) && !cr[5].ok, "create bucket per IP: 5 ok, 6th refused");
const cr2 = await emit(as("5.5.5.5"), "room:create", { name: "Fresh", avatar: "😎" });
ok(cr2.ok, "a different IP can still create");
process.exit(process.exitCode ?? 0);
