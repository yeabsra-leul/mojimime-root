// Hand corrections to the banned-emoji rule. Check the result with: npm run report:bans
// Keys are phrases as written in ./phrases (case, punctuation and a leading article don't matter). An entry applies
// to that text in every category and language. `add` bans extra emojis; `remove` allows ones the rule banned.
export const BAN_OVERRIDES: Record<string, { add?: string[]; remove?: string[] }> = {
  // the flag is listed under another spelling
  Turkey: { add: ["🇹🇷"] }, // "flag: Türkiye"
};
