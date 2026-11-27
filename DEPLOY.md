# Deploying Mojimime

Two pieces, deployed separately:

| Piece | What | Where (suggested) |
|---|---|---|
| **Server** (`server/`) | Node + Socket.IO, rooms in memory | Render (Docker) or Fly.io |
| **Client** (`client/`) | Next.js app | Vercel (or any Node host) |

> **Run exactly ONE server instance.** Room state lives in that process's memory, so a second instance
> would not see the first one's rooms. Don't enable autoscaling. Restarts and deploys end all running
> games (players get a "server restarting" notice first).

## Environment variables

**Server** (`server/.env.example`)

| Var | Required | Value |
|---|---|---|
| `CLIENT_ORIGIN` | **yes** (server refuses to start in production without it) | Exact browser origin of the client, no trailing slash, e.g. `https://mojimime.vercel.app`. Comma-separate several. Used for CORS **and** to reject websocket connections from other origins. |
| `TRUST_PROXY_HOPS` | yes behind a proxy | `1` on Render/Fly (one reverse proxy). Makes per-IP rate limits use the real client IP. Verify it, see below. |
| `PORT` | no | Injected by the platform (Render: `10000`). Default `4000`. |
| `ENABLED_LANGUAGES` | no | Phrase languages hosts may pick. Default `en` (no selector). See README before adding others. |
| `MIN_PUBLIC_PLAYERS` | no | Connected players needed to auto-start a public game. Default `3`, range 2-10. |
| `PUBLIC_START_COUNTDOWN_S` | no | Seconds from reaching that number to the game starting. Default `5`. |
| `LOG_LEVEL` | no | `info` (default) or `debug` (logs each connection's detected IP). |
| `NODE_ENV` | set by the Dockerfile | `production` |

Optional tuning (defaults are the production values): `CREATES_PER_MIN=5`, `JOINS_PER_MIN=20`,
`FAILED_JOINS_MAX=10`, `FAILED_JOINS_WINDOW_MS=600000`, `GRACE_MS=10000`, `LOBBY_GRACE_MS=180000`,
`EMPTY_ROOM_MS=600000`, `IDLE_ROOM_MS=1800000`, `MATCHES_PER_MIN=10`, `PUBLIC_PODIUM_MS=10000`.

**Client** (`client/.env.example`)

| Var | Required | Value |
|---|---|---|
| `NEXT_PUBLIC_SERVER_URL` | **yes** | Public URL of the server, e.g. `https://mojimime-server.onrender.com`. **Inlined at build time**: changing it means rebuilding/redeploying the client. |

## Order of operations (there is a chicken-and-egg)

The client needs the server's URL at build time; the server needs the client's origin at start.

1. Deploy the **server** with a placeholder `CLIENT_ORIGIN` (e.g. `https://placeholder.invalid`). Note its URL.
2. Deploy the **client** with `NEXT_PUBLIC_SERVER_URL` = that URL. Note its URL.
3. Set the server's `CLIENT_ORIGIN` to the client's real origin. The server restarts.
4. Open the client, create a room, join from a second device.

---

## Render (server)

1. Push the repo to GitHub/GitLab.
2. Render dashboard → **New +** → **Web Service** → pick the repo.
3. Settings:
   - **Language**: `Docker`
   - **Dockerfile Path**: `./server/Dockerfile`
   - **Docker Build Context Directory**: `.` (the repo root: the Dockerfile copies `shared/` and `server/`)
   - **Instance type**: a paid instance (Starter). Free instances spin down after a period of inactivity,
     which drops every room and makes the first player wait through a cold start.
   - **Region**: closest to your players.
   - **Health Check Path**: `/health`
   - **Auto-Deploy**: your call. Each deploy restarts the server and ends running games.
4. **Environment**:
   ```
   CLIENT_ORIGIN=https://placeholder.invalid        # replace in step 3 above
   TRUST_PROXY_HOPS=1
   LOG_LEVEL=debug                                  # only until you've verified the IP, then remove
   ```
   (`PORT` is injected by Render.)
5. **Create Web Service**. When it's live: `curl https://<service>.onrender.com/health`
   → `{"ok":true,"rooms":0,"connections":0,...}`.
6. Leave **Scaling** at 1 instance (no autoscaling).

WebSockets work on Render web services without extra config.

## Vercel (client)

1. **Add New → Project**, import the repo.
2. **Root Directory**: `client`.
3. Enable **"Include source files outside of the Root Directory in the Build Step"** (Project Settings → General).
   The client imports `../shared`.
4. Environment variable `NEXT_PUBLIC_SERVER_URL=https://<service>.onrender.com`.
5. Deploy, then do step 3 of "Order of operations".

(Any Node host works too: `cd client && NEXT_PUBLIC_SERVER_URL=... npm run build && npm start`.)

## Verify TRUST_PROXY_HOPS on the real host

The per-IP limits (5 creates/min, 20 joins/min, 10 failed joins per 10 min) are only meaningful if the server
sees each player's real IP. With `LOG_LEVEL=debug`, every connection logs one line:

```
DEBUG connect id=Ab12... ip=203.0.113.9 socketAddress=10.x.x.x x-forwarded-for="203.0.113.9" trustProxyHops=1
```

- `ip` must be **the player's real public IP** (check against https://ifconfig.me from your phone on mobile data).
- If `ip` is a platform/proxy address (same value for different people, or private ranges): your host has an extra
  proxy in front, so raise `TRUST_PROXY_HOPS` until `ip` is correct. (The server takes the Nth entry from the *right*
  of `X-Forwarded-For`; entries to the left can be spoofed by clients and are ignored.)
- If `x-forwarded-for` is `null`: the host doesn't set it; set `TRUST_PROXY_HOPS=0` (and check the platform's
  client-IP header docs).
- A wrong value can fail in two ways: too low means all players share one proxy IP and lock each other out; too high
  means a client can pick its own IP and dodge the limits.

When it's right, remove `LOG_LEVEL=debug`.

## Fly.io (notes; not tested here)

Fly builds from the same Dockerfile. From the **repo root**, a `fly.toml` along these lines:

```toml
app = "mojimime-server"          # pick a unique name
primary_region = "iad"           # nearest your players
kill_signal = "SIGTERM"          # Fly's default is SIGINT; the server handles both, SIGTERM is cleaner
kill_timeout = 10

[build]
  dockerfile = "server/Dockerfile"

[env]
  PORT = "4000"
  TRUST_PROXY_HOPS = "1"
  # LOG_LEVEL = "debug"          # temporarily, to verify the client IP

[http_service]
  internal_port = 4000
  force_https = true
  auto_stop_machines = "off"     # never stop an idle machine: it would drop rooms
  auto_start_machines = true
  min_machines_running = 1

  [[http_service.checks]]
    method = "GET"
    path = "/health"
    interval = "15s"
    timeout = "2s"
    grace_period = "10s"
```

```
fly launch --no-deploy --copy-config        # create the app from fly.toml (repo root)
fly secrets set CLIENT_ORIGIN=https://placeholder.invalid
fly deploy
fly scale count 1                           # exactly one machine
```

- Fly's proxy adds `X-Forwarded-For` (and `Fly-Client-IP`); start with `TRUST_PROXY_HOPS=1` and confirm with the debug log.
- Don't let Fly create a second machine for HA: rooms are per-process memory.
- `fly deploy` replaces the machine, which ends running games (clients get the restart notice).
- Update `CLIENT_ORIGIN` later with `fly secrets set CLIENT_ORIGIN=https://your-client` (this restarts the app).

## Local production-mode run

```
# server
cd server && npm ci && npm run build
NODE_ENV=production PORT=4020 CLIENT_ORIGIN=http://localhost:3200 TRUST_PROXY_HOPS=0 node dist/index.js

# client
cd client && npm ci && NEXT_PUBLIC_SERVER_URL=http://localhost:4020 npm run build && npx next start -p 3200

# docker (from the repo root)
docker build -f server/Dockerfile -t mojimime-server .
docker run -p 4000:4000 -e CLIENT_ORIGIN=http://localhost:3200 mojimime-server
```

## Operations

- `GET /health` → `{"ok":true,"rooms":N,"connections":N,"players":N,"connectedPlayers":N,"uptimeSeconds":N}`
  (HTTP 503 with `"ok":false` once SIGTERM has been received).
- On SIGTERM/SIGINT the server emits `server:restarting` to every client, refuses new rooms/joins, and exits ~1.5 s later.
  Clients show the notice; when they reconnect to the new process their room no longer exists and they land on the home
  screen with an explanation.
