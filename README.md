# Mojimime

- `shared/`  event + state types shared by client and server
- `server/`  Node + Socket.IO (in-memory rooms): `cd server && npm i && npm run dev`  (port 4000)
- `client/`  Next.js: `cd client && npm i && npm run dev`  (port 3000)
  - set `NEXT_PUBLIC_SERVER_URL` if the server isn't on `<same host>:4000`
  - `/demo` is the Phase 1 mock-state design playground

## Tests (server/test)
Run against a live server; see the comments in `server/package.json` for the env each one needs
(`GRACE_MS`, `EMPTY_ROOM_MS`, `IDLE_ROOM_MS` shorten the timers for the disconnect / cleanup tests).
`npm run check:phrases` validates 100+ unique phrases per category; `npm run check:match` covers guess normalisation.
`npm run test:clue` covers the clue validator (`shared/clue.ts`), `npm run test:rounds` the round / break views and `npm run test:close` close-guess detection
(it starts its own server on port 4020); the others need no server.

## Emoji data
`client/lib/emoji-data.json` is generated from `emojibase-data` (Emoji 15.0 and older, no skin-tone variants).
After upgrading the package or editing `client/scripts/build-emoji-data.mjs`, run `cd client && npm run build:emoji`.

## Deploying
See [DEPLOY.md](DEPLOY.md) (Render + Vercel, Fly.io notes, all env vars).
Server production build: `cd server && npm run build && npm start`. Docker: `docker build -f server/Dockerfile .` from the repo root.
