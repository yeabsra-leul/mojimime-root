// Timing knobs. Defaults are the production values; env overrides exist so tests can run fast.
const n = (k: string, d: number) => (process.env[k] ? Number(process.env[k]) : d);

export const CFG = {
  choosingMs: n("CHOOSING_MS", 15_000), // describer has this long to pick before auto-pick
  roundEndMs: n("ROUND_END_MS", 8_000),
  graceMs: n("GRACE_MS", 10_000), // in a game: how long a dropped player may reconnect before consequences
  lobbyGraceMs: n("LOBBY_GRACE_MS", 3 * 60_000), // in the lobby (host may background the tab to share the link)
  emptyRoomMs: n("EMPTY_ROOM_MS", 10 * 60_000), // no connected players
  idleRoomMs: n("IDLE_ROOM_MS", 30 * 60_000), // no player actions
  minPublicPlayers: n("MIN_PUBLIC_PLAYERS", 3), // connected players needed to auto-start a public game
  publicStartCountdownS: n("PUBLIC_START_COUNTDOWN_S", 5), // from reaching the minimum to the game starting
  publicPodiumMs: n("PUBLIC_PODIUM_MS", 10_000), // then back to the waiting lobby
};

// Per-IP abuse limits on room creation / joining.
export const LIMITS = {
  createsPerMin: n("CREATES_PER_MIN", 5),
  joinsPerMin: n("JOINS_PER_MIN", 20),
  matchesPerMin: n("MATCHES_PER_MIN", 10), // "Play" presses; separate from code joins
  failedJoinsMax: n("FAILED_JOINS_MAX", 10), // wrong code / room full / in progress ...
  failedJoinsWindowMs: n("FAILED_JOINS_WINDOW_MS", 10 * 60_000),
  trustProxyHops: n("TRUST_PROXY_HOPS", 0), // 0 = use socket address; 1 = behind one reverse proxy (reads X-Forwarded-For)
};

// Deployment config (env only).
const isProd = process.env.NODE_ENV === "production";
const origins = (process.env.CLIENT_ORIGIN ?? (isProd ? "" : "http://localhost:3000"))
  .split(",").map((o) => o.trim().replace(/\/+$/, "")).filter(Boolean);

export const DEPLOY = {
  port: Number(process.env.PORT ?? 4000),
  isProd,
  /** Exact browser origins allowed to talk to us, e.g. https://mojimime.example.com */
  clientOrigins: origins,
  logLevel: (process.env.LOG_LEVEL ?? "info").toLowerCase() as "debug" | "info",
};
