import type { Socket } from "socket.io";
import { LIMITS } from "./config";
import { TokenBucket } from "./limit";

interface IpState { creates: TokenBucket; joins: TokenBucket; matches: TokenBucket; fails: number; failsResetAt: number; seen: number }
const byIp = new Map<string, IpState>();

/** Client IP. Behind a reverse proxy set TRUST_PROXY_HOPS=1 so we read the address the proxy appended. */
export function clientIp(socket: Socket): string {
  if (LIMITS.trustProxyHops > 0) {
    const xff = String(socket.handshake.headers["x-forwarded-for"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const ip = xff[xff.length - LIMITS.trustProxyHops];
    if (ip) return ip;
  }
  return socket.handshake.address;
}

function state(ip: string): IpState {
  let s = byIp.get(ip);
  if (!s) {
    s = {
      creates: new TokenBucket(LIMITS.createsPerMin, LIMITS.createsPerMin / 60),
      joins: new TokenBucket(LIMITS.joinsPerMin, LIMITS.joinsPerMin / 60),
      matches: new TokenBucket(LIMITS.matchesPerMin, LIMITS.matchesPerMin / 60),
      fails: 0, failsResetAt: Date.now() + LIMITS.failedJoinsWindowMs, seen: Date.now(),
    };
    byIp.set(ip, s);
  }
  s.seen = Date.now();
  if (Date.now() > s.failsResetAt) { s.fails = 0; s.failsResetAt = Date.now() + LIMITS.failedJoinsWindowMs; }
  return s;
}

export const TOO_MANY = "Too many attempts. Please wait a bit and try again.";

export const allowCreate = (ip: string) => state(ip).creates.take();

/** Matchmaking ("Play"). The server picks the room, so it never touches the code-guess lockout. */
export const allowMatch = (ip: string) => state(ip).matches.take();

/** Gate for any join attempt. Locked out once the IP has too many failed joins in the window. */
export function allowJoin(ip: string): boolean {
  const s = state(ip);
  if (s.fails >= LIMITS.failedJoinsMax) return false;
  return s.joins.take();
}
/** Call for every failed join (unknown code, full, in progress...). Successes never reset the counter. */
export const recordFailedJoin = (ip: string) => { state(ip).fails++; };

setInterval(() => {
  const cutoff = Date.now() - Math.max(LIMITS.failedJoinsWindowMs, 60_000) * 2;
  for (const [ip, s] of byIp) if (s.seen < cutoff) byIp.delete(ip);
}, 60_000).unref();
