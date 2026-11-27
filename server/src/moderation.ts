// Basic moderation for public rooms, where players are strangers. The word list is in ./blocklist.
import { graphemes } from "../../shared/text";
import { SESSION_LIMITS } from "../../shared/events";
import { BLOCKED_ANYWHERE, BLOCKED_WORDS } from "./blocklist";

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" };
const plain = (token: string) =>
  token.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[013457@$]/g, (c) => LEET[c]);

const words = new RegExp(`^(?:${BLOCKED_WORDS.join("|")})(?:s|es|d|ed|r|er|ers|ing)?$`);
const anywhere = new RegExp(BLOCKED_ANYWHERE.join("|"));

function isBlocked(token: string): boolean {
  const t = plain(token);
  // also try with stretched letters squeezed ("shiiiit")
  return [t, t.replace(/(.)\1{2,}/gu, "$1")].some((v) => words.test(v) || anywhere.test(v));
}

// a word, or single letters spaced out with the same separator ("s h i t", "s.h.i.t")
const TOKEN = /(?<![\p{L}\p{N}])[\p{L}](?:([ .\-_*])[\p{L}])(?:\1[\p{L}]){2,}(?![\p{L}\p{N}])|[\p{L}\p{M}\p{N}@$]+/gu;

/** Replaces blocked words with asterisks. */
export const censor = (text: string) =>
  text.normalize("NFC").replace(TOKEN, (token) => (isBlocked(token.replace(/[ .\-_*]/g, "")) ? "***" : token));

const URL_LIKE =
  /(?:https?:\/\/|www\.)\S*|[\p{L}\p{N}-]+\.(?:com|net|org|io|gg|co|me|ly|xyz|app|dev|tv|info|biz|ru|uk|de|fr|et|link|site|shop|top)(?![\p{L}\p{N}])\S*/giu;

/** A display name safe to show strangers: no links, control characters or blocked words, and not too long. */
export function publicName(raw: string): string {
  const cleaned = raw
    .normalize("NFKC")
    .replace(/[^\P{C}‍]/gu, "") // control, formatting and direction-override characters
    .replace(URL_LIKE, "")
    .replace(/\s+/g, " ")
    .trim();
  const name = graphemes(cleaned).slice(0, SESSION_LIMITS.nameMax).join("").trim();
  if (!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(name)) return "Player";
  return censor(cleaned) === cleaned.normalize("NFC") ? name : "Player";
}
