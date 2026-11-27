// Clue validation. The server is the authority; the picker data is also checked against this.
import { SESSION_LIMITS } from "./events";

/** Country/region codes that have a flag emoji. Other letter pairs would just spell letters. */
const FLAG_CODES = new Set((
  "AC AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH " +
  "BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM " +
  "CN CO CP CR CU CV CW CX CY CZ DE DG DJ DK DM DO DZ EA EC EE EG EH ER ES " +
  "ET EU FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT " +
  "GU GW GY HK HM HN HR HT HU IC ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC " +
  "MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE " +
  "NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY " +
  "QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV " +
  "SX SY SZ TA TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM UN " +
  "US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW "
).trim().split(" "));

// One pictograph, optionally followed by a variation selector or a skin tone.
// \p{Emoji} is required too, to drop non-emoji pictographs and unassigned code points.
const UNIT = String.raw`(?=\p{Emoji})\p{Extended_Pictographic}(?:️|[\u{1F3FB}-\u{1F3FF}])?`;
// Up to 4 units joined by ZWJ (the longest standard sequences, e.g. a family of four). Without a cap,
// an endless chain would count as a single grapheme and slip past the clue limit.
const ZWJ_SEQUENCE = new RegExp(String.raw`^${UNIT}(?:‍${UNIT}){0,3}$`, "u");
// Subdivision flags (England, Scotland, Wales): black flag + tag characters + cancel tag.
const TAG_FLAG = /^\u{1F3F4}\u{E0067}\u{E0062}(?:\u{E0065}\u{E006E}\u{E0067}|\u{E0073}\u{E0063}\u{E0074}|\u{E0077}\u{E006C}\u{E0073})\u{E007F}$/u;
const REGIONAL_PAIR = /^[\u{1F1E6}-\u{1F1FF}]{2}$/u;

function isEmoji(g: string): boolean {
  if (REGIONAL_PAIR.test(g)) {
    return FLAG_CODES.has([...g].map((c) => String.fromCharCode(c.codePointAt(0)! - 0x1f1e6 + 65)).join(""));
  }
  return ZWJ_SEQUENCE.test(g) || TAG_FLAG.test(g);
}

/** Far more than the longest legal clue; stops huge inputs before segmenting. */
const MAX_INPUT_LENGTH = 256;

export type ClueCheck = { ok: true; clue: string } | { ok: false; error: string };

/** Emoji only (no letters, digits or keycaps), at most `clueEmojisMax` graphemes. Whitespace is dropped. */
export function checkClue(input: string): ClueCheck {
  const tooMany = { ok: false, error: `Max ${SESSION_LIMITS.clueEmojisMax} emojis per clue` } as const;
  if (input.length > MAX_INPUT_LENGTH) return tooMany;
  const clue = input.replace(/\s/g, "");
  const graphemes = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(clue)].map((x) => x.segment);
  if (!graphemes.length || !graphemes.every(isEmoji)) return { ok: false, error: "Emojis only!" };
  if (graphemes.length > SESSION_LIMITS.clueEmojisMax) return tooMany;
  return { ok: true, clue };
}
