// Lazy access to the generated emoji set, so it stays out of the initial page bundle.

export const EMOJI_TABS = [
  { id: "smileys", icon: "😀", label: "Smileys" },
  { id: "people", icon: "👋", label: "People" },
  { id: "animals", icon: "🐻", label: "Animals" },
  { id: "food", icon: "🍔", label: "Food" },
  { id: "travel", icon: "🚗", label: "Travel" },
  { id: "activities", icon: "⚽", label: "Activities" },
  { id: "objects", icon: "💡", label: "Objects" },
  { id: "symbols", icon: "❤️", label: "Symbols" },
  { id: "flags", icon: "🏁", label: "Flags" },
] as const;

export type EmojiTabId = (typeof EMOJI_TABS)[number]["id"];
/** [emoji, name, lowercase search words (name + tags)] */
export type EmojiEntry = string[];
export type EmojiData = Record<EmojiTabId, EmojiEntry[]>;

let pending: Promise<EmojiData> | null = null;
export function loadEmojiData(): Promise<EmojiData> {
  pending ??= import("./emoji-data.json").then(
    (m) => m.default as EmojiData,
    (err) => { pending = null; throw err; },
  );
  return pending;
}

/** Every query word must appear in the name or tags. Ranked: whole word in the name, start of a word, anywhere. */
export function searchEmojis(data: EmojiData, query: string): EmojiEntry[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const ranked: [EmojiEntry[], EmojiEntry[], EmojiEntry[]] = [[], [], []];
  for (const entry of Object.values(data).flat()) {
    const words = ` ${entry[2]}`;
    if (!terms.every((t) => words.includes(t))) continue;
    const name = ` ${entry[1].toLowerCase()} `;
    const rank = terms.every((t) => name.includes(` ${t} `)) ? 0 : terms.every((t) => words.includes(` ${t}`)) ? 1 : 2;
    ranked[rank].push(entry);
  }
  return ranked.flat();
}

const RECENT_KEY = "mojimime:recent-emojis";
const RECENT_MAX = 32;

// localStorage can throw (private mode, blocked storage); recents are only a convenience.
export function readRecent(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

export function addRecent(emoji: string) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([emoji, ...readRecent().filter((e) => e !== emoji)].slice(0, RECENT_MAX)));
  } catch {}
}
