// Hand corrections to the banned-emoji rule. Check the result with: npm run report:bans
// Keys are phrases as written in ./phrases (case, punctuation and a leading article don't matter). An entry applies
// to that text in every category and language. `add` bans extra emojis; `remove` allows ones the rule banned.
export const BAN_OVERRIDES: Record<string, { add?: string[]; remove?: string[] }> = {
  // the emoji is named "cat face", "dog face" and so on
  Cat: { add: ["🐱"] },
  Dog: { add: ["🐶"] },
  Mouse: { add: ["🐭"] },
  Tiger: { add: ["🐯"] },
  Cow: { add: ["🐮"] },
  Pig: { add: ["🐷"] },
  Rabbit: { add: ["🐰"] },
  Monkey: { add: ["🐵"] },
  Horse: { add: ["🐴"] },
  // another drawing of the same animal, or the usual emoji goes by a different name
  Whale: { add: ["🐳"] }, // "spouting whale"
  Ladybug: { add: ["🐞"] }, // "lady beetle"
  Caterpillar: { add: ["🐛"] }, // "bug"
  Donut: { add: ["🍩"] }, // "doughnut"
  "Corn on the Cob": { add: ["🌽"] }, // "ear of corn"
  // the flag is listed under another spelling
  Turkey: { add: ["🇹🇷"] }, // "flag: Türkiye"
  "Czech Republic": { add: ["🇨🇿"] }, // "flag: Czechia"
  Myanmar: { add: ["🇲🇲"] }, // "flag: Myanmar (Burma)"
};
