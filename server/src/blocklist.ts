// Words masked in public rooms (names and chat). Lowercase, English. A basic list, not a complete one.

/** Blocked wherever they appear, even inside another word. Only put words here with no innocent hosts. */
export const BLOCKED_ANYWHERE = ["fuck", "faggot"];

/** Blocked only as a whole word (also with -s, -es, -d, -ed, -r, -er, -ers or -ing), so "class" or "Dickens" are fine. */
export const BLOCKED_WORDS = [
  // profanity
  "shit", "bullshit", "cunt", "motherfucker", "bitch", "bastard", "asshole", "arsehole", "dickhead", "wanker", "prick", "twat", "bollocks",
  // sexual
  "porn", "porno", "penis", "vagina", "dildo", "blowjob", "handjob", "cumshot", "whore", "slut", "rape", "rapist", "molest",
  "pedo", "pedophile", "paedophile",
  // slurs
  "nigger", "nigga", "fag", "retard", "tranny", "chink", "spics", "kike", "wetback", "paki", "coon", "dyke",
  // abuse
  "kys",
];
