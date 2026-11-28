// Shared between /client and /server. Types + tiny pure helpers only.
import { graphemes, isHideable } from "./text";

export type Category = "movies" | "songs" | "countries" | "food" | "animals";

export const CATEGORIES: { id: Category; label: string; icon: string }[] = [
  { id: "movies", label: "Movies", icon: "🎬" },
  { id: "songs", label: "Songs", icon: "🎵" },
  { id: "countries", label: "Countries", icon: "🌍" },
  { id: "food", label: "Food", icon: "🍕" },
  { id: "animals", label: "Animals", icon: "🦁" },
];

export const AVATAR_EMOJIS = [
  "😎", "🤠", "🥳", "🤓", "😈", "👻", "🤖", "👽",
  "🐱", "🐶", "🦊", "🐸", "🐼", "🦄", "🐙", "🐯",
];

export const AVATAR_COLORS = [
  "#FFD23F", "#5BE37D", "#FF5C5C", "#FF8FD8", "#7AD7FF",
  "#B58CFF", "#FF9F43", "#9BE564", "#FFB3B3", "#6EE7D8",
];

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
export const ROOM_CODE_LENGTH = 4;

export interface Settings {
  cycles: 1 | 2 | 3;
  roundSeconds: number; // 45 | 60 | 90
  categories: Category[];
  /** Phrase language id (a file name in server/src/phrases). UI text stays English. */
  language: string;
}

export interface LanguageInfo {
  id: string;
  label: string;
  wideGlyphs?: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  cycles: 3,
  roundSeconds: 60,
  categories: ["movies", "songs", "countries", "food", "animals"],
  language: "en",
};

export interface PlayerPublic {
  id: string;
  name: string;
  avatar: string; // emoji
  color: string; // hex, from AVATAR_COLORS
  score: number;
  connected: boolean;
  isHost: boolean;
  hasGuessed: boolean; // this round
}

export type Phase = "lobby" | "choosing" | "round" | "roundEnd" | "final";

export interface Clue {
  id: string;
  emojis: string;
}

export interface ChatMessage {
  id: string;
  /** "system" for server notices (e.g. "Luna guessed it!") */
  kind: "guess" | "system" | "correct";
  playerId?: string;
  text: string;
  /** Sent after guessing correctly: only the describer and others who had guessed receive it. */
  guessedOnly?: boolean;
}

export interface RoundDelta {
  playerId: string;
  points: number;
  role: "describer" | "guesser";
  guessed: boolean;
}

export interface RoundResult {
  phrase: string;
  category: Category;
  clues: Clue[];
  deltas: RoundDelta[];
  /** Round was cut short (describer left). */
  skipped?: boolean;
}

/** Per-letter (grapheme) state of the masked phrase. Never contains hidden letters. */
export interface MaskedChar {
  ch: string; // "_" for hidden letters
  hidden: boolean;
}

/** Build the blanked phrase as words -> letters. `revealed` = grapheme indexes of the phrase. */
export function maskPhrase(phrase: string, revealed: ReadonlySet<number> | number[]): MaskedChar[][] {
  const rev = revealed instanceof Set ? revealed : new Set(revealed);
  const words: MaskedChar[][] = [];
  let cur: MaskedChar[] = [];
  graphemes(phrase).forEach((c, i) => {
    if (c === " ") {
      if (cur.length) words.push(cur);
      cur = [];
    } else if (isHideable(c) && !rev.has(i)) {
      cur.push({ ch: "_", hidden: true });
    } else {
      cur.push({ ch: c, hidden: false });
    }
  });
  if (cur.length) words.push(cur);
  return words;
}
