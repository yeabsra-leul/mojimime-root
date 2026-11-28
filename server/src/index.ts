import { createServer } from "node:http";
import { Server } from "socket.io";
import type { ClientToServerEvents, ServerToClientEvents } from "../../shared/events";
import { SESSION_LIMITS } from "../../shared/events";
import { MAX_PLAYERS } from "../../shared/types";
import { Room, makeCode } from "./room";
import { ENABLED, LANGUAGES, languageProblems } from "./languages";
import { CFG, DEPLOY, LIMITS } from "./config";
import { log } from "./log";
import { TOO_MANY, allowCreate, allowJoin, allowMatch, clientIp, recordFailedJoin } from "./ipLimit";

if (DEPLOY.isProd && DEPLOY.clientOrigins.length === 0) {
  console.error("CLIENT_ORIGIN is required in production (e.g. https://your-app.vercel.app). Refusing to start with open CORS.");
  process.exit(1);
}

const problems = languageProblems(ENABLED, LANGUAGES);
if (problems.length) {
  console.error(`Refusing to start, ENABLED_LANGUAGES can't be served:\n  - ${problems.join("\n  - ")}`);
  process.exit(1);
}

const { minPublicPlayers } = CFG;
if (!Number.isInteger(minPublicPlayers) || minPublicPlayers < 2 || minPublicPlayers > MAX_PLAYERS) {
  console.error(`Refusing to start: MIN_PUBLIC_PLAYERS must be a whole number from 2 to ${MAX_PLAYERS}.`);
  process.exit(1);
}

if (!(CFG.publicStartCountdownS > 0 && Number.isFinite(CFG.publicStartCountdownS))) {
  console.error("Refusing to start: PUBLIC_START_COUNTDOWN_S must be a number of seconds above 0.");
  process.exit(1);
}

let shuttingDown = false;
const rooms = new Map<string, Room>();

const http = createServer((req, res) => {
  const path = (req.url ?? "").split("?")[0];
  if (req.method === "GET" && path === "/health") {
    let players = 0, connected = 0;
    for (const r of rooms.values()) for (const p of r.players.values()) { players++; if (p.connected) connected++; }
    const body = {
      ok: !shuttingDown, rooms: rooms.size, connections: io.of("/").sockets.size,
      players, connectedPlayers: connected, uptimeSeconds: Math.round(process.uptime()),
    };
    res.writeHead(shuttingDown ? 503 : 200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify(body));
  } else { res.writeHead(404); res.end(); }
});

const io = new Server<ClientToServerEvents, ServerToClientEvents>(http, {
  // Browsers must come from CLIENT_ORIGIN. (CORS covers the polling transport; allowRequest also
  // covers the websocket upgrade, which CORS doesn't.) Requests with no Origin header are non-browser clients.
  cors: { origin: DEPLOY.clientOrigins.length ? DEPLOY.clientOrigins : false },
  allowRequest: (req, cb) => {
    const origin = req.headers.origin;
    if (!origin || DEPLOY.clientOrigins.length === 0 || DEPLOY.clientOrigins.includes(origin)) return cb(null, true);
    log.warn(`rejected connection from origin ${origin}`);
    cb("origin not allowed", false);
  },
});

function broadcast(room: Room) {
  for (const p of room.players.values()) {
    if (p.socketId) io.to(p.socketId).emit("room:state", room.viewFor(p.id));
  }
}
const newRoom = (isPublic = false) => {
  const code = makeCode((c) => rooms.has(c));
  const room = new Room(code, broadcast, isPublic);
  rooms.set(code, room);
  return room;
};

/** The fullest public room that still has a seat and someone in it. Private rooms are never considered. */
const findPublicRoom = () =>
  [...rooms.values()]
    .filter((r) => r.isPublic && r.players.size < MAX_PLAYERS && r.connectedCount > 0)
    .sort((a, b) => b.connectedCount - a.connectedCount)[0];

const publicOnline = () => [...rooms.values()].reduce((n, r) => n + (r.isPublic ? r.connectedCount : 0), 0);
const HOME = "home"; // sockets not in a game; room codes are uppercase, so this can't collide
let lastOnline = 0;

function closeRoom(code: string, reason: string) {
  const room = rooms.get(code);
  if (!room) return;
  for (const p of room.players.values()) {
    if (!p.socketId) continue;
    io.to(p.socketId).emit("room:closed", reason);
    io.in(p.socketId).socketsJoin(HOME);
  }
  rooms.delete(code);
}

// one loop drives every room's timers and garbage-collects dead rooms
setInterval(() => {
  const now = Date.now();
  const online = publicOnline();
  if (online !== lastOnline) io.to(HOME).emit("public:online", (lastOnline = online));
  for (const [code, room] of [...rooms]) {
    room.tick(now);
    if (room.players.size === 0) rooms.delete(code);
    else if (room.noConnectedSince && now - room.noConnectedSince > CFG.emptyRoomMs) rooms.delete(code);
    else if (now - room.lastActive > CFG.idleRoomMs) closeRoom(code, "Room closed due to inactivity");
  }
}, 250);

io.on("connection", (socket) => {
  let current: { room: Room; playerId: string } | null = null;
  const ip = clientIp(socket);
  // Verify TRUST_PROXY_HOPS on the real host: "ip" must be the real client address, not the proxy's.
  log.debug(`connect id=${socket.id} ip=${ip} socketAddress=${socket.handshake.address} x-forwarded-for=${JSON.stringify(socket.handshake.headers["x-forwarded-for"] ?? null)} trustProxyHops=${LIMITS.trustProxyHops}`);
  const goHome = () => { socket.join(HOME); socket.emit("public:online", publicOnline()); };
  goHome();
  // false once the room was closed or the seat removed, even though `current` still points at it
  const seated = () => !!current && rooms.get(current.room.code) === current.room && current.room.players.has(current.playerId);
  const leaveRoom = () => {
    if (!current) return;
    const { room, playerId } = current;
    socket.leave(room.code);
    current = null;
    room.removePlayer(playerId);
    // the code may have been reused if this room is already gone
    if (room.players.size === 0 && rooms.get(room.code) === room) rooms.delete(room.code);
  };
  const bind = (room: Room, playerId: string) => {
    // one seat per socket: never leave a "connected" ghost behind in another room
    if (current && (current.room !== room || current.playerId !== playerId)) leaveRoom();
    current = { room, playerId };
    socket.leave(HOME);
    room.activity(); // only successful joins/rejoins count as activity
    socket.join(room.code);
  };
  const ctx = () => current;

  const clean = (s: unknown, max: number) => (typeof s === "string" ? s.trim().slice(0, max) : "");

  socket.on("room:create", (p, cb) => {
    const name = clean(p?.name, SESSION_LIMITS.nameMax);
    if (!name) return cb?.({ ok: false, error: "Enter a name" });
    if (shuttingDown) return cb({ ok: false, error: "Server is restarting. Try again in a moment." });
    if (!allowCreate(ip)) return cb({ ok: false, error: TOO_MANY });
    const room = newRoom();
    room.activity();
    const player = room.addPlayer(name, clean(p.avatar, 8), socket.id);
    if (typeof player === "string") return cb({ ok: false, error: player });
    bind(room, player.id);
    cb({ ok: true, token: player.token, code: room.code });
    room.touch();
  });

  socket.on("room:play", (p, cb) => {
    if (typeof cb !== "function") return;
    // names are sanitised by the room, which needs to see more than the final 16 characters
    const name = clean(p?.name, 200);
    if (!name) return cb({ ok: false, error: "Enter a name" });
    if (shuttingDown) return cb({ ok: false, error: "Server is restarting. Try again in a moment." });
    if (seated() && current!.room.isPublic) return cb({ ok: false, error: "You're already in a game" });
    if (!allowMatch(ip)) return cb({ ok: false, error: TOO_MANY });
    const room = findPublicRoom() ?? newRoom(true);
    room.activity();
    const player = room.addPlayer(name, clean(p.avatar, 8), socket.id);
    if (typeof player === "string") return cb({ ok: false, error: player });
    bind(room, player.id);
    cb({ ok: true, token: player.token, code: room.code });
    room.touch();
  });

  socket.on("room:join", (p, cb) => {
    if (shuttingDown) return cb?.({ ok: false, error: "Server is restarting. Try again in a moment." });
    if (!allowJoin(ip)) return cb?.({ ok: false, error: TOO_MANY });
    // Every failure path goes through fail() so "not found", "full" and "in progress"
    // (which all reveal that a code exists) count toward the per-IP lockout.
    const fail = (error: string) => { recordFailedJoin(ip); cb?.({ ok: false, error }); };
    const room = rooms.get(clean(p?.code, 4).toUpperCase());
    if (!room) return fail("Room not found");
    // returning player (refresh): rebind by secret token, keeps score
    const returning = room.byToken(typeof p.token === "string" ? p.token : undefined);
    if (returning) {
      bind(room, returning.id);
      cb({ ok: true, token: returning.token, code: room.code });
      return room.markReconnected(returning, socket.id);
    }
    const name = clean(p?.name, SESSION_LIMITS.nameMax);
    if (!name) return cb?.({ ok: false, error: "Enter a name" });
    // public rooms sanitise the name themselves, from the untruncated text
    const player = room.addPlayer(room.isPublic ? clean(p.name, 200) : name, clean(p.avatar, 8), socket.id);
    if (typeof player === "string") return fail(player);
    bind(room, player.id);
    cb({ ok: true, token: player.token, code: room.code });
    room.touch();
  });

  socket.on("room:leave", (seat) => {
    const room = seat ? rooms.get(clean(seat.code, 4).toUpperCase()) : undefined;
    const player = room?.byToken(typeof seat?.token === "string" ? seat.token : undefined);
    if (current && (!seat || (current.room === room && current.playerId === player?.id))) {
      leaveRoom();
      return goHome();
    }
    // Not this connection's seat: sent while offline and delivered after reconnecting. The token proves ownership.
    if (!room || !player) return;
    if (player.socketId) io.to(player.socketId).emit("room:closed", "You left the game");
    room.removePlayer(player.id);
    if (room.players.size === 0) rooms.delete(room.code);
  });

  socket.on("room:settings", (s) => { const c = ctx(); if (c && s) { c.room.activity(); c.room.updateSettings(c.playerId, s); } });
  socket.on("game:start", () => { const c = ctx(); if (c) { c.room.activity(); c.room.start(c.playerId); } });
  socket.on("game:again", () => { const c = ctx(); if (c) { c.room.activity(); c.room.playAgain(c.playerId); } });
  socket.on("phrase:choose", (i) => { const c = ctx(); if (c && Number.isInteger(i)) { c.room.activity(); c.room.choose(c.playerId, i); } });
  socket.on("phrase:skip", () => { const c = ctx(); if (c) { c.room.activity(); c.room.skipChoices(c.playerId); } });
  socket.on("turn:next", () => { const c = ctx(); if (c) { c.room.activity(); c.room.skipWait(c.playerId); } });
  socket.on("guess:send", (t) => {
    const c = ctx();
    if (!c || typeof t !== "string") return;
    c.room.activity();
    const messageId = c.room.guess(c.playerId, t);
    if (messageId) socket.emit("guess:close", { messageId }); // this socket only, never the room
  });
  socket.on("clue:send", (e, cb) => {
    const c = ctx();
    if (!c || typeof e !== "string") return cb?.({ ok: false, error: "Bad request" });
    c.room.activity();
    const err = c.room.sendClue(c.playerId, e);
    cb?.(err ? { ok: false, error: err } : { ok: true });
  });

  socket.on("disconnect", () => {
    const c = ctx(); if (!c) return;
    const p = c.room.players.get(c.playerId);
    if (p && p.socketId === socket.id) c.room.markDisconnected(p.id);
  });
});

// Graceful shutdown: tell everyone, give the messages a moment to flush, then exit.
// Rooms live in memory, so a restart ends all games; players get a clear notice instead of a silent drop.
function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  log.info(`${signal} received: notifying ${io.of("/").sockets.size} connection(s), ${rooms.size} room(s) will be lost`);
  io.emit("server:restarting", "The server is restarting. Your game will be interrupted; please rejoin in a moment.");
  setTimeout(() => { io.close(() => process.exit(0)); setTimeout(() => process.exit(0), 1000).unref(); }, 1500);
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

http.listen(DEPLOY.port, () => {
  log.info(`Mojimime server on :${DEPLOY.port} (${DEPLOY.isProd ? "production" : "development"}), CORS origins: ${DEPLOY.clientOrigins.join(", ") || "(none)"}, trustProxyHops=${LIMITS.trustProxyHops}, logLevel=${DEPLOY.logLevel}, languages=${ENABLED.join(",")}`);
});
