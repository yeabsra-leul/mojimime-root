import type { ChatMessage, Clue, PlayerPublic, RoundResult, Settings } from "@shared/types";
import { DEFAULT_SETTINGS } from "@shared/types";

const P = (
  id: string, name: string, avatar: string, color: string, score: number,
  extra: Partial<PlayerPublic> = {},
): PlayerPublic => ({ id, name, avatar, color, score, connected: true, isHost: false, hasGuessed: false, ...extra });

export const ME = "me";

export const mockPlayers: PlayerPublic[] = [
  P("me", "You", "😎", "#FFD23F", 540, { isHost: true }),
  P("mia", "Mia", "🦄", "#FF8FD8", 720),
  P("otto", "Otto", "🐙", "#7AD7FF", 310, { hasGuessed: false }),
  P("pixel", "Pixel", "🤖", "#5BE37D", 610, { hasGuessed: true }),
  P("luna", "Luna", "👻", "#B58CFF", 450, { hasGuessed: true }),
  P("zed", "Zed", "🐸", "#FF9F43", 180, { connected: false }),
];

export const mockSettings: Settings = { ...DEFAULT_SETTINGS, cycles: 2 };

export const mockPhrase = "The Lion King";
export const mockCategory = { id: "movies", label: "Movie", icon: "🎬" } as const;
/** char indexes revealed first (at 30s) and second (at 15s) */
export const mockRevealOrder = [4, 12];

export const mockClues: Clue[] = [
  { id: "c1", emojis: "🦁👑" },
  { id: "c2", emojis: "🌅🎶🐗🐒" },
  { id: "c3", emojis: "⬆️🏔️👶" },
];

export const mockChat: ChatMessage[] = [
  { id: "m1", kind: "guess", playerId: "otto", text: "shrek?" },
  { id: "m2", kind: "guess", playerId: "pixel", text: "madagascar" },
  { id: "m3", kind: "system", text: "Pixel guessed the phrase! 🎉" },
  { id: "m4", kind: "guess", playerId: "otto", text: "the jungle book" },
  { id: "m5", kind: "system", text: "Luna guessed the phrase! 🎉" },
  { id: "m6", kind: "guess", playerId: "otto", text: "hakuna matata??" },
];

export const mockRound: RoundResult = {
  phrase: mockPhrase,
  category: "movies",
  clues: mockClues,
  deltas: [
    { playerId: "mia", points: 280, role: "describer", guessed: false },
    { playerId: "pixel", points: 310, role: "guesser", guessed: true },
    { playerId: "luna", points: 240, role: "guesser", guessed: true },
    { playerId: "me", points: 150, role: "guesser", guessed: true },
    { playerId: "otto", points: 0, role: "guesser", guessed: false },
    { playerId: "zed", points: 0, role: "guesser", guessed: false },
  ],
};
