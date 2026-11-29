import { randomBytes, randomInt, randomUUID } from "node:crypto";
import {
  AVATAR_COLORS, AVATAR_EMOJIS, CATEGORIES, DEFAULT_SETTINGS, MAX_PLAYERS, MIN_PLAYERS, maskPhrase, wordLengths,
  type Category, type ChatMessage, type Clue, type Phase, type PlayerPublic, type TurnDelta, type TurnResult, type Settings,
} from "../../shared/types";
import { graphemes, isHideable } from "../../shared/text";
import { SESSION_LIMITS, type PhraseChoice, type RoomView } from "../../shared/events";
import { checkClue } from "../../shared/clue";
import { findBanned } from "../../shared/ban";
import { bansFor } from "./bans";
import { censor, publicName } from "./moderation";
import { isClose, sameAnswer } from "./match";
import { ENABLED, LANGUAGES, LANGUAGE_LIST } from "./languages";
import { CFG } from "./config";
import { log } from "./log";
import { TokenBucket } from "./limit";

export interface ServerPlayer extends PlayerPublic {
  token: string; // secret, never sent to anyone
  socketId: string | null;
  disconnectedAt: number | null;
  guessLimit: TokenBucket; // ~3 guesses/second
  clueLimit: TokenBucket; // 1 clue/second
}

/** `to` limits who ever receives a message (player ids); it is never sent. */
type StoredMessage = ChatMessage & { to?: ReadonlySet<string> };
const CHAT_KEPT = 100;

/** Public rooms have no host, so their settings are fixed. */
export const PUBLIC_SETTINGS: Readonly<Settings> = {
  rounds: DEFAULT_SETTINGS.rounds, turnSeconds: 60, categories: CATEGORIES.map((c) => c.id), language: "en",
};

const REVEAL_AT = [30, 15]; // seconds remaining
const DESCRIBER_POINTS_PER_GUESSER = 75;

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function makeCode(taken: (c: string) => boolean): string {
  for (;;) {
    const c = Array.from({ length: 4 }, () => CODE_CHARS[randomBytes(1)[0] % CODE_CHARS.length]).join("");
    if (!taken(c)) return c;
  }
}

export class Room {
  players = new Map<string, ServerPlayer>(); // insertion order = join order
  settings: Settings = { ...DEFAULT_SETTINGS };
  phase: Phase = "lobby";
  hostId = "";

  // game state. A round is everyone describing once; a turn is one player describing.
  /** Private rooms: who describes, in order, fixed when the game starts. Public rooms use whoever is seated. */
  order: string[] = [];
  /** Describers still to go this round. Filled when the round starts, so later arrivals wait for the next one. */
  queue: string[] = [];
  roundNo = 0;
  /** Turns started in the current round. */
  turnNo = 0;
  describerId: string | null = null;
  usedPhrases = new Set<string>();
  choices: PhraseChoice[] | null = null;
  /** The choices the describer swapped away this turn; set once they've used their one Skip. */
  skipped: PhraseChoice[] | null = null;
  secret: PhraseChoice | null = null;
  /** Emojis that would give the phrase away; only the describer is told. */
  banned: string[] = [];
  revealed = new Set<number>();
  revealsDone = 0;
  clues: Clue[] = [];
  chat: StoredMessage[] = [];
  deltas = new Map<string, TurnDelta>();
  deadline: number | null = null;
  turnStartedAt = 0;
  result: TurnResult | null = null;
  /** last *player* action (timers don't count), for idle cleanup */
  lastActive = Date.now();
  noConnectedSince: number | null = null;
  lowSince: number | null = null;

  constructor(public code: string, private onChange: (r: Room) => void, readonly isPublic = false) {
    if (isPublic) this.settings = { ...PUBLIC_SETTINGS, categories: [...PUBLIC_SETTINGS.categories] };
  }

  get connectedCount() { return [...this.players.values()].filter((p) => p.connected).length; }

  /* ---------- membership ---------- */
  addPlayer(name: string, avatar: string, socketId: string): ServerPlayer | string {
    // public rooms take late joiners: they guess now and describe from the next round
    if (this.phase !== "lobby" && !this.isPublic) return "Game already in progress";
    if (this.players.size >= MAX_PLAYERS) return "Room is full";
    const used = new Set([...this.players.values()].map((p) => p.color));
    const color = AVATAR_COLORS.find((c) => !used.has(c)) ?? AVATAR_COLORS[this.players.size % AVATAR_COLORS.length];
    const p: ServerPlayer = {
      id: randomUUID().slice(0, 8), token: randomBytes(16).toString("hex"), socketId, disconnectedAt: null,
      guessLimit: new TokenBucket(3, 3), clueLimit: new TokenBucket(1, 1),
      name: this.isPublic ? publicName(name) : name.trim().slice(0, SESSION_LIMITS.nameMax) || "Player",
      avatar: AVATAR_EMOJIS.includes(avatar) ? avatar : AVATAR_EMOJIS[0],
      color, score: 0, connected: true, isHost: !this.isPublic && this.players.size === 0, hasGuessed: false,
    };
    if (p.isHost) this.hostId = p.id;
    this.players.set(p.id, p);
    this.updateCountdown();
    this.touch();
    return p;
  }

  byToken(token?: string) {
    if (!token) return undefined;
    return [...this.players.values()].find((p) => p.token === token);
  }
  bySocket(socketId: string) {
    return [...this.players.values()].find((p) => p.socketId === socketId);
  }

  touch() { this.onChange(this); }
  activity() { this.lastActive = Date.now(); }

  markDisconnected(id: string) {
    const p = this.players.get(id);
    if (!p) return;
    p.connected = false; p.socketId = null; p.disconnectedAt = Date.now();
    if (this.phase === "turn") this.pushChat({ kind: "system", text: `${p.name} disconnected 💤` });
    this.updateCountdown();
    this.touch();
  }
  markReconnected(p: ServerPlayer, socketId: string) {
    const wasAway = !p.connected;
    p.connected = true; p.socketId = socketId; p.disconnectedAt = null;
    if (wasAway && this.phase === "turn") this.pushChat({ kind: "system", text: `${p.name} is back! 👋` });
    this.updateCountdown();
    this.touch();
  }

  private passHost() {
    if (this.isPublic) return;
    const next = [...this.players.values()].find((p) => p.connected) ?? [...this.players.values()][0];
    this.hostId = next?.id ?? "";
  }

  /** Explicit leave, or removal after the grace period in the lobby. */
  removePlayer(id: string) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (this.hostId === id) this.passHost();
    if (this.phase === "turn") this.pushChat({ kind: "system", text: `${p.name} left` });
    if (this.isPublic && this.phase !== "lobby" && this.players.size < 2) return this.toLobby();
    if (this.phase === "choosing" || this.phase === "turn") {
      if (id === this.describerId) this.skipTurn();
      else if (this.phase === "turn" && this.allGuessed()) this.endTurn();
    }
    this.updateCountdown();
    this.touch();
  }

  /** Describer is gone: abandon this turn (points already earned stay). */
  private skipTurn() {
    if (this.phase === "choosing") return this.nextTurn();
    if (this.phase === "turn") this.endTurn(true);
  }

  private goFinal() {
    this.phase = "final";
    this.resetTurnState();
    if (this.isPublic) this.deadline = Date.now() + CFG.publicPodiumMs;
    this.touch();
  }

  /** Reset scores and wait for the next game. */
  private toLobby() {
    this.phase = "lobby";
    this.resetTurnState();
    this.players.forEach((p) => { p.score = 0; p.hasGuessed = false; });
    this.order = [];
    this.queue = [];
    this.roundNo = 0;
    this.turnNo = 0;
    this.lowSince = null;
    this.updateCountdown();
    this.touch();
  }

  /** Public lobby only: run the auto-start countdown exactly while enough players are connected. */
  private updateCountdown(now = Date.now()): boolean {
    if (!this.isPublic || this.phase !== "lobby") return false;
    const enough = this.connectedCount >= CFG.minPublicPlayers;
    if (enough === (this.deadline !== null)) return false;
    this.deadline = enough ? now + CFG.publicStartCountdownS * 1000 : null;
    return true;
  }

  /* ---------- settings ---------- */
  updateSettings(by: string, s: Settings) {
    if (this.isPublic || by !== this.hostId || this.phase !== "lobby") return;
    const cats = [...new Set(s.categories)].filter((c) => CATEGORIES.some((x) => x.id === c));
    const wanted = s.language ?? this.settings.language; // older clients don't send it
    const language = ENABLED.includes(wanted) ? wanted : "en"; // never trust the client's choice
    if (![1, 2, 3].includes(s.rounds) || ![45, 60, 90].includes(s.turnSeconds) || cats.length === 0) return;
    this.settings = { rounds: s.rounds, turnSeconds: s.turnSeconds, categories: cats, language };
    this.touch();
  }

  /* ---------- game flow ---------- */
  start(by: string) {
    if (this.isPublic || by !== this.hostId || this.phase !== "lobby") return;
    if (this.connectedCount >= 2) this.beginGame();
  }

  private beginGame() {
    const ready = [...this.players.values()].filter((p) => p.connected);
    this.order = ready.map((p) => p.id);
    this.queue = [];
    this.roundNo = 0;
    this.turnNo = 0;
    this.usedPhrases.clear();
    this.players.forEach((p) => { p.score = 0; p.hasGuessed = false; });
    this.nextTurn();
  }

  playAgain(by: string) {
    if (this.isPublic || by !== this.hostId || this.phase !== "final") return;
    this.toLobby();
  }

  private resetTurnState() {
    this.describerId = null; this.choices = null; this.skipped = null; this.secret = null; this.banned = []; this.revealed.clear(); this.revealsDone = 0;
    this.clues = []; this.chat = []; this.deltas.clear(); this.deadline = null; this.result = null;
  }

  private get language() { return LANGUAGES.get(this.settings.language)!; }

  /**
   * Three different phrases, at least two of them level 1 while unused level 1 phrases remain.
   * `avoid` is what a Skip is replacing. Used phrases come back only when the chosen categories run out.
   */
  private pickChoices(avoid: PhraseChoice[] = []): PhraseChoice[] {
    const out: (PhraseChoice & { level: number })[] = [];
    const taken = (text: string) => out.some((o) => o.phrase === text) || avoid.some((o) => o.phrase === text);
    // a random category first, then a phrase in it, so small categories come up as often as big ones
    const draw = (wanted: (text: string, level: number) => boolean) => {
      const pools = this.settings.categories
        .map((category) => ({ category, pool: this.language.phrases[category].filter((p) => !taken(p.text) && wanted(p.text, p.level)) }))
        .filter((x) => x.pool.length);
      if (!pools.length) return undefined;
      const { category, pool } = pools[randomInt(pools.length)];
      const { text, level } = pool[randomInt(pool.length)];
      return { phrase: text, category, level };
    };
    const fresh = (text: string) => !this.usedPhrases.has(text);
    while (out.length < 3) {
      const needLevel1 = out.filter((o) => o.level === 1).length < 2;
      const next = (needLevel1 ? draw((t, level) => level === 1 && fresh(t)) : undefined) ?? draw(fresh) ?? draw(() => true);
      if (!next) break;
      out.push(next);
    }
    // shuffled so position says nothing about difficulty (and the auto-pick takes the first)
    for (let i = out.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out.map(({ phrase, category }) => ({ phrase, category }));
  }

  /** Once per turn the describer may swap all three choices. The pick timer keeps running. */
  skipChoices(by: string) {
    if (this.phase !== "choosing" || by !== this.describerId || !this.choices || this.skipped) return;
    this.skipped = this.choices;
    this.choices = this.pickChoices(this.skipped);
    this.touch();
  }

  nextTurn() {
    this.resetTurnState();
    this.players.forEach((p) => { p.hasGuessed = false; });
    for (;;) {
      if (!this.queue.length) {
        if (this.roundNo >= this.settings.rounds) return this.goFinal();
        this.roundNo++;
        this.turnNo = 0;
        this.queue = this.isPublic ? [...this.players.keys()] : this.order.filter((id) => this.players.has(id));
        if (!this.queue.length) return this.goFinal();
      }
      const id = this.queue.shift()!;
      // skip describers who left or are currently disconnected
      if (this.players.get(id)?.connected) {
        this.turnNo++;
        return this.startChoosing(id);
      }
    }
  }

  /** Turns taken in this round plus those still to come: someone leaving before theirs lowers it. */
  private get turnsInRound() {
    return this.turnNo + this.queue.filter((id) => this.players.has(id)).length;
  }

  /** What follows the break. */
  private get upNext(): "turn" | "round" | "final" {
    if (this.queue.some((id) => this.players.get(id)?.connected)) return "turn";
    return this.roundNo < this.settings.rounds ? "round" : "final";
  }

  private startChoosing(describerId: string) {
    this.describerId = describerId;
    this.choices = this.pickChoices();
    this.phase = "choosing";
    this.deadline = Date.now() + CFG.choosingMs;
    this.touch();
  }

  choose(by: string, index: number) {
    if (this.phase !== "choosing" || by !== this.describerId || !this.choices) return;
    const c = this.choices[index];
    if (c) this.beginTurn(c);
  }

  /** One line per turn, so phrases that are offered but never picked can be found later. */
  private logPick(c: PhraseChoice, auto: boolean) {
    const texts = (list: PhraseChoice[] | null) => (list ?? []).map((x) => x.phrase);
    log.info("pick", JSON.stringify({
      room: this.code, lang: this.settings.language, phrase: c.phrase, category: c.category,
      position: (this.choices?.indexOf(c) ?? -1) + 1, auto, offered: texts(this.choices), skipped: texts(this.skipped),
    }));
  }

  private beginTurn(c: PhraseChoice, auto = false) {
    this.logPick(c, auto);
    this.secret = c;
    this.banned = bansFor(c.phrase);
    this.usedPhrases.add(c.phrase);
    this.choices = null;
    this.phase = "turn";
    this.turnStartedAt = Date.now();
    this.deadline = this.turnStartedAt + this.settings.turnSeconds * 1000;
    this.revealed.clear(); this.revealsDone = 0;
    this.touch();
  }

  sendClue(by: string, emojis: string): string | null {
    if (this.phase !== "turn" || by !== this.describerId) return "Not your turn";
    if (!this.players.get(by)?.clueLimit.take()) return "Slow down!";
    const check = checkClue(emojis);
    if (!check.ok) return check.error;
    const banned = findBanned(check.clue, this.banned);
    if (banned) return `${banned} can't be used for this phrase`;
    if (this.clues.length >= SESSION_LIMITS.cluesPerTurn) return "Too many clues";
    this.clues.push({ id: randomUUID().slice(0, 8), emojis: check.clue });
    this.touch();
    return null;
  }

  /** Returns the chat message id if the guess was close, so the caller can tell the guesser alone. */
  guess(by: string, raw: string): string | undefined {
    const p = this.players.get(by);
    if (!p || this.phase !== "turn" || !this.secret || by === this.describerId) return;
    if (!p.guessLimit.take()) return; // over the rate limit: silently dropped
    const text = raw.trim().slice(0, SESSION_LIMITS.guessMax);
    if (!text) return;
    const shown = this.isPublic ? censor(text) : text;

    // They know the answer: plain chat, never judged, and only for others who know it too.
    if (p.hasGuessed) {
      const knows = [...this.players.values()].filter((x) => x.hasGuessed).map((x) => x.id);
      this.pushChat({ kind: "guess", playerId: p.id, text: shown, guessedOnly: true, to: new Set([this.describerId!, ...knows]) });
      return void this.touch();
    }

    if (sameAnswer(text, this.secret.phrase, this.language)) {
      const total = this.settings.turnSeconds * 1000;
      const left = Math.max(0, (this.deadline ?? 0) - Date.now());
      const pts = 100 + Math.round((400 * left) / total); // 100..500, faster = more
      p.hasGuessed = true;
      p.score += pts;
      this.deltas.set(p.id, { playerId: p.id, points: pts, role: "guesser", guessed: true });
      const d = this.players.get(this.describerId!);
      if (d) {
        d.score += DESCRIBER_POINTS_PER_GUESSER;
        const prev = this.deltas.get(d.id);
        this.deltas.set(d.id, { playerId: d.id, role: "describer", guessed: false, points: (prev?.points ?? 0) + DESCRIBER_POINTS_PER_GUESSER });
      }
      // the guess text itself is never broadcast
      this.pushChat({ kind: "system", text: `${p.name} guessed the phrase! 🎉` });
      if (this.allGuessed()) return void this.endTurn();
    } else {
      // everyone sees an ordinary message; closeness is never part of the shared state
      const id = this.pushChat({ kind: "guess", playerId: p.id, text: shown });
      const close = isClose(text, this.secret.phrase, this.language);
      this.touch();
      return close ? id : undefined;
    }
    this.touch();
  }

  private allGuessed() {
    const eligible = [...this.players.values()].filter((p) => p.connected && p.id !== this.describerId);
    return eligible.length > 0 && eligible.every((p) => p.hasGuessed);
  }

  private pushChat(m: Omit<StoredMessage, "id">): string {
    const id = randomUUID().slice(0, 8);
    this.chat.push({ id, ...m });
    // trimmed separately, so private chatter can't push messages out of other players' history
    const alike = this.chat.filter((x) => !x.to === !m.to);
    if (alike.length > CHAT_KEPT) this.chat.splice(this.chat.indexOf(alike[0]), 1);
    return id;
  }

  endTurn(skipped = false) {
    if (this.phase !== "turn" || !this.secret) return;
    const deltas: TurnDelta[] = [...this.players.values()].map((p) =>
      this.deltas.get(p.id) ?? { playerId: p.id, points: 0, role: p.id === this.describerId ? "describer" : "guesser", guessed: false });
    this.result = { phrase: this.secret.phrase, category: this.secret.category, clues: this.clues, deltas, skipped };
    this.phase = "turnEnd";
    this.deadline = Date.now() + CFG.turnEndMs;
    this.touch();
  }

  skipWait(by: string) {
    if (by === this.hostId && this.phase === "turnEnd") this.nextTurn();
  }

  /** Called ~3x/second by the server loop. */
  tick(now: number) {
    this.housekeeping(now);
    if (this.isPublic && this.phase === "lobby") {
      if (this.updateCountdown(now)) this.touch();
      else if (this.deadline && now >= this.deadline) this.beginGame();
    } else if (this.isPublic && this.phase === "final" && this.deadline && now >= this.deadline) {
      this.toLobby();
    } else if (this.phase === "choosing" && this.deadline && now >= this.deadline && this.choices) {
      this.beginTurn(this.choices[0], true); // describer took too long
    } else if (this.phase === "turn" && this.secret && this.deadline) {
      const left = Math.ceil((this.deadline - now) / 1000);
      while (this.revealsDone < REVEAL_AT.length && left <= REVEAL_AT[this.revealsDone] && left > 0) {
        this.revealOne(); this.revealsDone++; this.touch();
      }
      if (now >= this.deadline) this.endTurn();
    } else if (this.phase === "turnEnd" && this.deadline && now >= this.deadline) {
      this.nextTurn();
    }
  }

  /** Disconnect consequences, once a player has been gone longer than the grace period. */
  private housekeeping(now: number) {
    const grace = CFG.graceMs;
    const gone = (p: ServerPlayer, g = grace) => !p.connected && p.disconnectedAt !== null && now - p.disconnectedAt > g;
    const anyConnected = [...this.players.values()].some((p) => p.connected);

    if (this.phase === "lobby") {
      // Lobby is lenient: a host may background the tab to share the invite link.
      // Never drop anyone while nobody at all is connected: the room-level
      // "nobody connected" timer decides when the whole room dies.
      if (anyConnected) {
        for (const p of [...this.players.values()]) if (gone(p, CFG.lobbyGraceMs)) this.removePlayer(p.id);
      }
    } else {
      const host = this.players.get(this.hostId);
      if (host && gone(host) && anyConnected) { this.passHost(); this.touch(); }
      // public seats are scarce: free one held by somebody long gone, even mid-game
      if (this.isPublic && anyConnected) {
        for (const p of [...this.players.values()]) if (gone(p, CFG.lobbyGraceMs)) this.removePlayer(p.id);
      }
    }

    // describer dropped mid-turn: skip their turn
    const d = this.describerId ? this.players.get(this.describerId) : undefined;
    if (d && gone(d) && (this.phase === "choosing" || this.phase === "turn")) { this.skipTurn(); }

    // too few people left to play: wrap up with the podium
    if (this.phase === "choosing" || this.phase === "turn" || this.phase === "turnEnd") {
      const connected = [...this.players.values()].filter((p) => p.connected).length;
      if (connected < 2) {
        this.lowSince ??= now;
        if (now - this.lowSince > grace) {
          this.lowSince = null;
          if (this.isPublic) this.toLobby(); else this.goFinal();
        }
      } else this.lowSince = null;
    } else this.lowSince = null;

    this.noConnectedSince = anyConnected ? null : (this.noConnectedSince ?? now);
  }

  private revealOne() {
    const letters = graphemes(this.secret!.phrase).map((c, i) => ({ c, i })).filter(({ c }) => isHideable(c));
    const hidden = letters.filter(({ i }) => !this.revealed.has(i));
    // keep at least half the letters hidden
    if (hidden.length <= Math.ceil(letters.length / 2)) return;
    this.revealed.add(hidden[Math.floor(Math.random() * hidden.length)].i);
  }

  /* ---------- per-recipient view (the ONLY place secrets can leak) ---------- */
  viewFor(playerId: string): RoomView {
    const isDescriber = playerId === this.describerId;
    const live = this.phase === "turn" && this.secret;
    // the describer, and anyone who has guessed it; derived each time, so a reconnect keeps it
    const showPhrase = !!live && (isDescriber || !!this.players.get(playerId)?.hasGuessed);
    return {
      code: this.code, phase: this.phase, meId: playerId,
      players: [...this.players.values()].map(({ token: _t, socketId: _s, ...pub }) => ({ ...pub, isHost: pub.id === this.hostId })),
      settings: this.settings, languages: LANGUAGE_LIST,
      isPublic: this.isPublic, minPlayers: this.isPublic ? CFG.minPublicPlayers : MIN_PLAYERS,
      startCountdownSeconds: CFG.publicStartCountdownS,
      roundNo: this.roundNo,
      turnNo: this.turnNo,
      turnsInRound: this.turnsInRound,
      upNext: this.phase === "turnEnd" ? this.upNext : null,
      describerId: this.describerId,
      category: live ? this.secret!.category : null,
      masked: live
        ? maskPhrase(this.secret!.phrase, showPhrase ? [...this.secret!.phrase].map((_, i) => i) : this.revealed)
        : null,
      wordLengths: live ? wordLengths(this.secret!.phrase) : null, // counted from the real phrase, never from the blanks
      phrase: showPhrase ? this.secret!.phrase : null,
      banned: live && isDescriber ? this.banned : null,
      choices: this.phase === "choosing" && isDescriber ? this.choices : null,
      canSkip: this.phase === "choosing" && isDescriber && !this.skipped,
      clues: this.clues,
      chat: this.chat.filter((m) => !m.to || m.to.has(playerId)).map(({ to: _to, ...m }) => m),
      myPoints: live && this.players.get(playerId)?.hasGuessed ? this.deltas.get(playerId)?.points ?? null : null,
      totalSeconds: this.settings.turnSeconds,
      deadline: this.deadline, serverNow: Date.now(),
      result: this.phase === "turnEnd" ? this.result : null,
    };
  }
}
