# Mojimime

- `shared/`  event + state types shared by client and server
- `server/`  Node + Socket.IO (in-memory rooms): `cd server && npm i && npm run dev`  (port 4000)
- `client/`  Next.js: `cd client && npm i && npm run dev`  (port 3000)
  - set `NEXT_PUBLIC_SERVER_URL` if the server isn't on `<same host>:4000`
  - `/demo` is the Phase 1 mock-state design playground

## Tests (server/test)
Run against a live server; see the comments in `server/package.json` for the env each one needs
(`GRACE_MS`, `EMPTY_ROOM_MS`, `IDLE_ROOM_MS` shorten the timers for the disconnect / cleanup tests).
`npm run check:phrases` validates 100+ unique phrases per category in every language; `npm run check:match` covers guess
normalisation. `npm run test:lang` plays an Amharic round and an English one.
`npm run test:clue` covers the clue validator (`shared/clue.ts`), `npm run test:rounds` the round / break views and `npm run test:close` close-guess detection
(it starts its own server on port 4020); the others need no server.

## Phrase languages

> **Before launch: the non-English phrase lists need review by a native speaker.**
> `am.ts` (Amharic) and `om.ts` (Afaan Oromo) are unreviewed drafts. Expect spelling mistakes, wrong or unnatural
> words and entries nobody would recognise. In particular:
> - `om.ts` movies and songs are just the English titles.
> - Many `om.ts` animal and food entries are loanword spellings or compounds and may not be real usage.
> - `am.ts` movies and songs are mostly international titles spelled in Ethiopic.
> - Amharic letters that sound the same (ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ, ጸ/ፀ) are **not** treated as equal, so a guess spelled
>   with the other letter counts as wrong (possibly "close"). A native speaker should decide whether to merge them.

Each language is one file in `server/src/phrases/` (the file name is its id; see `server/src/language-pack.ts`).
Adding a file is enough: the server loads it at startup and the lobby lists it. A script the current fonts don't
cover also needs a fallback font in `client/app/layout.tsx`. UI text stays English.

## Emoji data
`client/lib/emoji-data.json` is generated from `emojibase-data` (Emoji 15.0 and older, no skin-tone variants).
After upgrading the package or editing `client/scripts/build-emoji-data.mjs`, run `cd client && npm run build:emoji`.

## Deploying
See [DEPLOY.md](DEPLOY.md) (Render + Vercel, Fly.io notes, all env vars).
Server production build: `cd server && npm run build && npm start`. Docker: `docker build -f server/Dockerfile .` from the repo root.
