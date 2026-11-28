import { randomBytes, randomUUID } from "node:crypto";
import {
  AVATAR_COLORS, AVATAR_EMOJIS, CATEGORIES, DEFAULT_SETTINGS, MAX_PLAYERS, MIN_PLAYERS, maskPhrase,
  type Category, type ChatMessage, type Clue, type Phase, type PlayerPublic, type RoundDelta, type RoundResult, type Settings,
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
  cycles: DEFAULT_SETTINGS.cycles, roundSeconds: 60, categories: CATEGORIES.map((c) => c.id), language: "en",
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

  // game state
  order: string[] = [];
  // public rooms: describers still to go this cycle, rebuilt each cycle so late joiners are included
  queue: string[] = [];
  cycle = 0;
  roundIdx = -1;
  totalRounds = 0;
  describerId: string | null = null;
  usedPhrases = new Set<string>();
  choices: PhraseChoice[] | null = null;
  secret: PhraseChoice | null = null;
  /** Emojis that would give the phrase away; only the describer is told. */
  banned: string[] = [];
  revealed = new Set<number>();
  revealsDone = 0;
  clues: Clue[] = [];
  chat: StoredMessage[] = [];
  deltas = new Map<string, RoundDelta>();
  deadline: number | null = null;
  roundStartedAt = 0;
  result: RoundResult | null = null;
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
    // public rooms take late joiners: they guess now and describe from the next cycle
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
    if (this.phase === "round") this.pushChat({ kind: "system", text: `${p.name} disconnected 💤` });
    this.updateCountdown();
    this.touch();
  }
  markReconnected(p: ServerPlayer, socketId: string) {
    const wasAway = !p.connected;
    p.connected = true; p.socketId = socketId; p.disconnectedAt = null;
    if (wasAway && this.phase === "round") this.pushChat({ kind: "system", text: `${p.name} is back! 👋` });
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
    if (this.phase === "round") this.pushChat({ kind: "system", text: `${p.name} left` });
    if (this.isPublic && this.phase !== "lobby" && this.players.size < 2) return this.toLobby();
    if (this.phase === "choosing" || this.phase === "round") {
      if (id === this.describerId) this.skipRound();
      else if (this.phase === "round" && this.allGuessed()) this.endRound();
    }
    this.updateCountdown();
    this.touch();
  }

  /** Describer is gone: abandon this round (points already earned stay). */
  private skipRound() {
    if (this.phase === "choosing") return this.nextRound();
    if (this.phase === "round") this.endRound(true);
  }

  private goFinal() {
    this.phase = "final";
    this.resetRoundState();
    if (this.isPublic) this.deadline = Date.now() + CFG.publicPodiumMs;
    this.touch();
  }

  /** Reset scores and wait for the next game. */
  private toLobby() {
    this.phase = "lobby";
    this.resetRoundState();
    this.players.forEach((p) => { p.score = 0; p.hasGuessed = false; });
    this.roundIdx = -1;
    this.totalRounds = 0;
    this.queue = [];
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
    if (![1, 2, 3].includes(s.cycles) || ![45, 60, 90].includes(s.roundSeconds) || cats.length === 0) return;
    this.settings = { cycles: s.cycles, roundSeconds: s.roundSeconds, categories: cats, language };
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
    this.totalRounds = this.order.length * this.settings.cycles;
    this.roundIdx = -1;
    this.queue = [];
    this.cycle = 0;
    this.usedPhrases.clear();
    this.players.forEach((p) => { p.score = 0; p.hasGuessed = false; });
    this.nextRound();
  }

  playAgain(by: string) {
    if (this.isPublic || by !== this.hostId || this.phase !== "final") return;
    this.toLobby();
  }

  private resetRoundState() {
    this.describerId = null; this.choices = null; this.secret = null; this.banned = []; this.revealed.clear(); this.revealsDone = 0;
    this.clues = []; this.chat = []; this.deltas.clear(); this.deadline = null; this.result = null;
  }

  private get language() { return LANGUAGES.get(this.settings.language)!; }

  private pickChoices(): PhraseChoice[] {
    const { phrases } = this.language;
    const out: PhraseChoice[] = [];
    const cats = this.settings.categories;
    let guard = 0;
    while (out.length < 3 && guard++ < 200) {
      const category = cats[Math.floor(Math.random() * cats.length)];
      const pool = phrases[category];
      const phrase = pool[Math.floor(Math.random() * pool.length)];
      if (this.usedPhrases.has(phrase) || out.some((o) => o.phrase === phrase)) continue;
      out.push({ phrase, category });
    }
    // pool exhausted: allow repeats
    while (out.length < 3) {
      const category = cats[Math.floor(Math.random() * cats.length)];
      const pool = phrases[category];
      const phrase = pool[Math.floor(Math.random() * pool.length)];
      if (!out.some((o) => o.phrase === phrase)) out.push({ phrase, category });
    }
    return out;
  }

  nextRound() {
    if (this.isPublic) return this.nextPublicRound();
    this.roundIdx++;
    if (this.roundIdx >= this.totalRounds) {
      this.phase = "final";
      this.resetRoundState();
      this.touch();
      return;
    }
    this.resetRoundState();
    this.players.forEach((p) => { p.hasGuessed = false; });
    // skip describers who left or are currently disconnected
    for (let i = 0; i < this.order.length; i++) {
      const cand = this.players.get(this.order[this.roundIdx % this.order.length]);
      if (cand?.connected) break;
      this.roundIdx++;
      if (this.roundIdx >= this.totalRounds) { this.phase = "final"; this.resetRoundState(); return this.touch(); }
    }
    this.startChoosing(this.order[this.roundIdx % this.order.length]);
  }

  /** Public rotation: membership changes mid-game, so the schedule is built one cycle at a time. */
  private nextPublicRound() {
    this.resetRoundState();
    this.players.forEach((p) => { p.hasGuessed = false; });
    for (;;) {
      if (!this.queue.length) {
        if (this.cycle >= this.settings.cycles) return this.goFinal();
        this.cycle++;
        this.queue = [...this.players.keys()];
      }
      const id = this.queue.shift()!;
      if (this.players.get(id)?.connected) {
        this.roundIdx++;
        return this.startChoosing(id);
      }
    }
  }

  /** Rounds played plus rounds still expected; moves as people join and leave a public game. */
  private publicTotalRounds() {
    const left = this.queue.filter((id) => this.players.has(id)).length;
    return this.roundIdx + 1 + left + Math.max(0, this.settings.cycles - this.cycle) * this.players.size;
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
    if (c) this.beginRound(c);
  }

  private beginRound(c: PhraseChoice) {
    this.secret = c;
    this.banned = bansFor(c.phrase);
    this.usedPhrases.add(c.phrase);
    this.choices = null;
    this.phase = "round";
    this.roundStartedAt = Date.now();
    this.deadline = this.roundStartedAt + this.settings.roundSeconds * 1000;
    this.revealed.clear(); this.revealsDone = 0;
    this.touch();
  }

  sendClue(by: string, emojis: string): string | null {
    if (this.phase !== "round" || by !== this.describerId) return "Not your turn";
    if (!this.players.get(by)?.clueLimit.take()) return "Slow down!";
    const check = checkClue(emojis);
    if (!check.ok) return check.error;
    const banned = findBanned(check.clue, this.banned);
    if (banned) return `${banned} can't be used for this phrase`;
    if (this.clues.length >= SESSION_LIMITS.cluesPerRound) return "Too many clues";
    this.clues.push({ id: randomUUID().slice(0, 8), emojis: check.clue });
    this.touch();
    return null;
  }

  /** Returns the chat message id if the guess was close, so the caller can tell the guesser alone. */
  guess(by: string, raw: string): string | undefined {
    const p = this.players.get(by);
    if (!p || this.phase !== "round" || !this.secret || by === this.describerId) return;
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
      const total = this.settings.roundSeconds * 1000;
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
      if (this.allGuessed()) return void this.endRound();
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

  endRound(skipped = false) {
    if (this.phase !== "round" || !this.secret) return;
    const deltas: RoundDelta[] = [...this.players.values()].map((p) =>
      this.deltas.get(p.id) ?? { playerId: p.id, points: 0, role: p.id === this.describerId ? "describer" : "guesser", guessed: false });
    this.result = { phrase: this.secret.phrase, category: this.secret.category, clues: this.clues, deltas, skipped };
    this.phase = "roundEnd";
    this.deadline = Date.now() + CFG.roundEndMs;
    this.touch();
  }

  skipWait(by: string) {
    if (by === this.hostId && this.phase === "roundEnd") this.nextRound();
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
      this.beginRound(this.choices[0]); // describer took too long
    } else if (this.phase === "round" && this.secret && this.deadline) {
      const left = Math.ceil((this.deadline - now) / 1000);
      while (this.revealsDone < REVEAL_AT.length && left <= REVEAL_AT[this.revealsDone] && left > 0) {
        this.revealOne(); this.revealsDone++; this.touch();
      }
      if (now >= this.deadline) this.endRound();
    } else if (this.phase === "roundEnd" && this.deadline && now >= this.deadline) {
      this.nextRound();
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

    // describer dropped mid-turn: skip their round
    const d = this.describerId ? this.players.get(this.describerId) : undefined;
    if (d && gone(d) && (this.phase === "choosing" || this.phase === "round")) { this.skipRound(); }

    // too few people left to play: wrap up with the podium
    if (this.phase === "choosing" || this.phase === "round" || this.phase === "roundEnd") {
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
    const live = this.phase === "round" && this.secret;
    // the describer, and anyone who has guessed it; derived each time, so a reconnect keeps it
    const showPhrase = !!live && (isDescriber || !!this.players.get(playerId)?.hasGuessed);
    return {
      code: this.code, phase: this.phase, meId: playerId,
      players: [...this.players.values()].map(({ token: _t, socketId: _s, ...pub }) => ({ ...pub, isHost: pub.id === this.hostId })),
      settings: this.settings, languages: LANGUAGE_LIST,
      isPublic: this.isPublic, minPlayers: this.isPublic ? CFG.minPublicPlayers : MIN_PLAYERS,
      startCountdownSeconds: CFG.publicStartCountdownS,
      roundNo: Math.min(this.roundIdx + 1, this.isPublic ? this.publicTotalRounds() : this.totalRounds),
      totalRounds: this.isPublic ? (this.phase === "lobby" ? 0 : this.publicTotalRounds()) : this.totalRounds,
      // a cycle is everyone describing once; a round is one describer's turn
      cycleNo: this.isPublic ? this.cycle : this.order.length ? Math.min(Math.floor(this.roundIdx / this.order.length) + 1, this.settings.cycles) : 0,
      describerId: this.describerId,
      category: live ? this.secret!.category : null,
      masked: live
        ? maskPhrase(this.secret!.phrase, showPhrase ? [...this.secret!.phrase].map((_, i) => i) : this.revealed)
        : null,
      phrase: showPhrase ? this.secret!.phrase : null,
      banned: live && isDescriber ? this.banned : null,
      choices: this.phase === "choosing" && isDescriber ? this.choices : null,
      clues: this.clues,
      chat: this.chat.filter((m) => !m.to || m.to.has(playerId)).map(({ to: _to, ...m }) => m),
      myPoints: live && this.players.get(playerId)?.hasGuessed ? this.deltas.get(playerId)?.points ?? null : null,
      totalSeconds: this.settings.roundSeconds,
      deadline: this.deadline, serverNow: Date.now(),
      result: this.phase === "roundEnd" ? this.result : null,
    };
  }
}
