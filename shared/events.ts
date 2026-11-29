import type { Category, ChatMessage, Clue, LanguageInfo, MaskedChar, Phase, PlayerPublic, TurnResult, Settings } from "./types";

export const SESSION_LIMITS = {
  nameMax: 16,
  guessMax: 60,
  clueEmojisMax: 8,
  cluesPerTurn: 30,
} as const;

export interface PhraseChoice {
  phrase: string;
  category: Category;
}

/** Everything a single client is allowed to know. Built per-recipient by the server. */
export interface RoomView {
  code: string;
  phase: Phase;
  meId: string;
  players: PlayerPublic[];
  settings: Settings;
  /** Phrase languages enabled on this server. The selector is only worth showing for more than one. */
  languages: LanguageInfo[];
  /** Matchmade room: no host, fixed settings, starts by itself. */
  isPublic: boolean;
  /** Connected players needed to start. */
  minPlayers: number;
  /** Public rooms: length of the auto-start countdown. */
  startCountdownSeconds: number;
  /** The current round (everyone describing once), out of settings.rounds. 0 before a game. */
  roundNo: number;
  /** The current turn (one player describing) within this round, and how many turns the round has. */
  turnNo: number;
  turnsInRound: number;
  /** ONLY during the break: another turn of this round, a new round, or the podium. */
  upNext: "turn" | "round" | "final" | null;
  describerId: string | null;
  category: Category | null;
  /** Blanked phrase (fully revealed for whoever receives `phrase`). */
  masked: MaskedChar[][] | null;
  /** Letters in each word of the phrase, during a turn. Numbers only, so it's safe for guessers. */
  wordLengths: number[] | null;
  /** During a turn, ONLY set for the describer and players who have guessed it. */
  phrase: string | null;
  /** ONLY set for the describer during the turn: emojis they may not use. It gives the phrase away. */
  banned: string[] | null;
  /** ONLY set for the describer while choosing. */
  choices: PhraseChoice[] | null;
  /** The describer is choosing and still has this turn's Skip. */
  canSkip: boolean;
  clues: Clue[];
  chat: ChatMessage[];
  /** Points the recipient earned by guessing this turn; null until they guess (and outside live turns). */
  myPoints: number | null;
  totalSeconds: number;
  /** Epoch ms deadline for the current phase (choosing / turn / turnEnd; public rooms also lobby countdown / final). */
  deadline: number | null;
  /** Server clock at send time, so clients can correct for skew. */
  serverNow: number;
  result: TurnResult | null;
}

export type Ack<T = object> = ({ ok: true } & T) | { ok: false; error: string };

export interface ClientToServerEvents {
  "room:create": (p: { name: string; avatar: string }, cb: (r: Ack<{ token: string; code: string }>) => void) => void;
  "room:join": (p: { code: string; name: string; avatar: string; token?: string }, cb: (r: Ack<{ token: string; code: string }>) => void) => void;
  /** Matchmaking: the server chooses (or opens) a public room. */
  "room:play": (p: { name: string; avatar: string }, cb: (r: Ack<{ token: string; code: string }>) => void) => void;
  /** Give up a seat for good. Naming it lets a message queued while offline still apply after reconnecting. */
  "room:leave": (seat?: { code: string; token: string }) => void;
  "room:settings": (s: Settings) => void;
  "game:start": () => void;
  "game:again": () => void;
  "phrase:choose": (index: number) => void;
  /** Swap all three choices for new ones; once per turn. */
  "phrase:skip": () => void;
  "clue:send": (emojis: string, cb?: (r: Ack) => void) => void;
  "guess:send": (text: string) => void;
  "turn:next": () => void;
}

export interface ServerToClientEvents {
  "room:state": (v: RoomView) => void;
  /** Connected players in public rooms only. Sent to sockets that aren't in a room. */
  "public:online": (count: number) => void;
  "room:closed": (reason: string) => void;
  /** Sent only to the player whose guess (that chat message) was close. Carries nothing about how close. */
  "guess:close": (p: { messageId: string }) => void;
  /** Server received SIGTERM and will exit in about a second. In-memory rooms will be lost. */
  "server:restarting": (message: string) => void;
}
