# Mojimime

- `shared/`  event + state types shared by client and server
- `server/`  Node + Socket.IO (in-memory rooms): `cd server && npm i && npm run dev`  (port 4000)
- `client/`  Next.js: `cd client && npm i && npm run dev`  (port 3000)
  - set `NEXT_PUBLIC_SERVER_URL` if the server isn't on `<same host>:4000`
  - `/demo` is the Phase 1 mock-state design playground

## Tests (server/test)
Run against a live server; see the comments in `server/package.json` for the env each one needs
(`GRACE_MS`, `EMPTY_ROOM_MS`, `IDLE_ROOM_MS` shorten the timers for the disconnect / cleanup tests).
`npm run check:phrases` validates the phrase lists in every language (100+ unique per category, Countries 50+); `npm run check:match` covers guess
normalisation. `npm run test:lang` plays an Amharic turn and an English one.
`npm run test:clue` covers the clue validator (`shared/clue.ts`), `npm run test:turns` rounds, turns and the break views and `npm run test:close` close-guess detection
(it starts its own server on port 4020); the others need no server.

## Public games ("Play") and private rooms
A **turn** is one player describing. A **round** is everyone describing once. A game is **3 rounds** by default (a
private room's host can pick 1-3). The game header shows "Round 2/3" and, smaller, "Turn 3/4": the turn within that
round, out of its describers. That number is set when the round starts; a player who leaves before their turn lowers
it, and someone joining a public game mid-round describes from the next round.

- **Create private room**: a host, settings and a 4-letter code, as before. Never matched into.
- **Play**: the server picks the public room with the most connected players that has a free seat (10 max), or
  opens one. No host; 3 rounds, 60s turns, all categories, English. The game starts
  `PUBLIC_START_COUNTDOWN_S` seconds (default 5) after `MIN_PUBLIC_PLAYERS` (default 2) are connected. Joining
  during the countdown doesn't reset it; dropping below the minimum cancels it. People can join mid-game: they guess at once and describe from
  the next round. The podium shows for 10s, then the room waits for the next game.
- The home screen's "players online" counts public games only.
- Public names have links and control characters removed, and names and chat go through a **basic English word
  filter** (`server/src/blocklist.ts`). It is easy to get around and is not a substitute for reporting, blocking or
  human moderation, none of which exist yet.

`npm run test:public` (ports 4050-4052) and `npm run test:names` cover this.

Every in-room screen has a **Leave** button (top left). During a game it asks first, because the score is lost.
Leaving removes the player at once and forgets the saved rejoin token (`npm run test:leave`, port 4060).

## After a correct guess
That player's view (and only theirs and the describer's) carries the phrase, and the header shows it in green.
Their chat goes only to the describer and players who had already guessed; it is never judged as a guess, and the
usual rate limit applies. Guessers still working on it see blanks plus the letter count of each word, e.g. "(4, 3)": letters and digits only,
counted by grapheme, so "Spider-Man" is "(9)". The server sends just the numbers.
`npm run test:solved` (port 4080) covers this.

## Phrases and choosing
Outside Countries, no English phrase is just an emoji's name: each needs at least two ideas ("Avocado Toast", not
"Avocado"). `npm run test:phrases` fails if one slips back in.

Each phrase has a level: 1 (almost anyone knows it) or 2 (most teenagers do). The describer is offered three, at least
two of them level 1 while unused ones remain, and may **Skip** once per turn for three new ones (the pick timer keeps
running). [docs/phrase-audit.md](docs/phrase-audit.md) lists what was removed as too niche or too hard to hint at.

The server logs one `pick` line per turn with what was offered, skipped and picked (`auto` = the timer chose), so
phrases nobody picks can be found later. `npm run test:phrases` covers selection, Skip and the log.

## Banned emojis
The describer can't use an emoji that is the answer by itself: one whose official name (Unicode label, or CLDR /
emojibase shortcode) is the **whole** phrase, ignoring case, a leading article, punctuation and simple plurals.
Flags go by country name. "Ethiopia" bans 🇪🇹, in any clue, even beside other emojis. Matching
one word of a phrase is fine: "The Lion King" bans nothing. The server rejects such clues; only the describer is
told which emojis are blocked.

- `cd server && npm run report:bans` lists every phrase that bans something. Run it after editing phrases.
- `server/src/ban-overrides.ts` adds near-misses (🇹🇷 for "Turkey") or removes unfair bans.
- Names are English, so Amharic phrases (and most Afaan Oromo ones) ban nothing unless added there by hand.
- `npm run test:bans` (port 4070) covers this.

## Phrase languages

> **Before launch: the non-English phrase lists need review by a native speaker.**
> `am.ts` (Amharic) and `om.ts` (Afaan Oromo) are unreviewed drafts. Expect spelling mistakes, wrong or unnatural
> words and entries nobody would recognise. In particular:
> - `om.ts` movies and songs are just the English titles.
> - Many `om.ts` animal and food entries are loanword spellings or compounds and may not be real usage.
> - `am.ts` movies and songs are mostly international titles spelled in Ethiopic.
> - Amharic letters that sound the same (ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ, ጸ/ፀ) are **not** treated as equal, so a guess spelled
>   with the other letter counts as wrong (possibly "close"). A native speaker should decide whether to merge them.

### Enabling a language
Only English is offered by default, and the lobby shows no language selector. To offer more:

1. Have a native speaker review the language's file in `server/src/phrases/`.
2. Set the server's `ENABLED_LANGUAGES` to a comma list of file names, e.g. `ENABLED_LANGUAGES=en,am`
   (English is always included, as it is the fallback).
3. Restart the server. The client needs no rebuild: the selector appears once more than one language is enabled.

The server refuses to start if a listed language has no phrase file or fewer than 100 distinct phrases in any
category (50 for Countries). A room asking for a language that isn't enabled gets English. `npm run test:gating` covers this
(it starts servers on ports 4040 and 4041).

Each language is one file in `server/src/phrases/` (the file name is its id; see `server/src/language-pack.ts`).
Adding a file is enough: the server loads it at startup, and enabling it makes the lobby list it. A script the current fonts don't
cover also needs a fallback font in `client/app/layout.tsx`. UI text stays English.

## Emoji data
`client/lib/emoji-data.json` is generated from `emojibase-data` (Emoji 15.0 and older, no skin-tone variants).
After upgrading the package or editing `client/scripts/build-emoji-data.mjs`, run `cd client && npm run build:emoji`.
It also writes `server/src/emoji-names.json`, which the banned-emoji rule uses.

## Deploying
See [DEPLOY.md](DEPLOY.md) (Render + Vercel, Fly.io notes, all env vars).
Server production build: `cd server && npm run build && npm start`. Docker: `docker build -f server/Dockerfile .` from the repo root.
