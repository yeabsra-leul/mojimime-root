import { io } from "../../client/node_modules/socket.io-client/build/esm/index.js";
export const mk = (port) => { const s = io(`http://localhost:${port}`, { forceNew: true }); s.view = null; s.closed = null; s.on("room:state", v => s.view = v); s.on("room:closed", r => s.closed = r); return s; };
export const emit = (s, ev, ...a) => new Promise(r => s.emit(ev, ...a, r));
export const wait = (ms) => new Promise(r => setTimeout(r, ms));
export const ok = (c, m) => { console.log(c ? "PASS" : "FAIL", m); if (!c) process.exitCode = 1; };
export async function until(fn, timeout = 5000, step = 50) { const t = Date.now(); while (Date.now() - t < timeout) { if (fn()) return Date.now() - t; await wait(step); } return -1; }
