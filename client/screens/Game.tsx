"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { ChatMessage, Clue, MaskedChar, PlayerPublic, TurnResult } from "@shared/types";
import { AdSlot, Avatar, Card, CountUp, LeaveButton, RoundChip, fireConfetti, spring, useVisualViewportHeight } from "@/components/ui";
import { EmojiPicker } from "@/components/EmojiPicker";
import { splitEmojis } from "@/lib/emoji-utils";

const MAX_CLUE = 8;

export interface GameProps {
  role: "describer" | "guesser";
  players: PlayerPublic[];
  meId: string;
  describerId: string;
  /** The describer, or a guesser who has got it. Others never receive this. */
  phrase?: string;
  /** Describer only: emojis blocked for this phrase. */
  banned?: string[];
  masked: MaskedChar[][];
  /** Letters per word, from the server; absent in the break. */
  wordLengths?: number[];
  /** Phrase language, and whether its letters need wider slots. */
  lang: string;
  wideGlyphs?: boolean;
  category: { label: string; icon: string };
  secondsLeft: number;
  totalSeconds: number;
  roundNo: number;
  rounds: number;
  turnNo: number;
  turnsInRound: number;
  /** What follows the break; null while the turn is live. */
  upNext: "turn" | "round" | "final" | null;
  clues: Clue[];
  chat: ChatMessage[];
  /** Ids of this player's own guesses that were close. */
  closeIds: ReadonlySet<string>;
  /** Points this player earned by guessing, once they have. */
  myPoints: number | null;
  /** Set during the break between turns; null while the turn is live. */
  result: TurnResult | null;
  /** Seconds until the next turn, from the server's deadline. */
  nextIn: number;
  isHost: boolean;
  onSkip: () => void;
  onLeave: () => void;
  onGuess: (text: string) => void;
  onSendClue: (emojis: string) => void;
}

export function Game(p: GameProps) {
  useVisualViewportHeight();
  const me = p.players.find((x) => x.id === p.meId)!;
  const describing = p.role === "describer";
  const over = p.result;
  const deltas = over ? new Map(over.deltas.map((d) => [d.playerId, d.points])) : undefined;

  return (
    <div className="mx-auto flex h-[var(--app-h)] w-full max-w-6xl flex-col gap-2 overflow-hidden p-2 lg:flex-row lg:gap-4 lg:p-4">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 lg:gap-3">
        <Header {...p} />
        <ScoreStrip players={p.players} describerId={p.describerId} meId={p.meId} deltas={deltas} />
        {/* Ads only in the break. A button-free score row above and the banner's text below keep it clear of taps. */}
        {over && <AdPanel />}
        <Board clues={p.clues} describing={describing}
          overlay={over && <TurnBanner result={over} lang={p.lang} players={p.players} meId={p.meId} nextIn={p.nextIn}
            upNext={p.upNext} roundNo={p.roundNo} rounds={p.rounds} isHost={p.isHost} onSkip={p.onSkip} />} />
        {describing && !over
          ? <ComposePane chat={p.chat} players={p.players} banned={p.banned} onSend={p.onSendClue} />
          : <div className="lg:hidden"><ChatPanel {...p} guessed={me.hasGuessed} compact /></div>}
      </div>

      <aside className="hidden w-[340px] shrink-0 flex-col gap-3 lg:flex">
        <ScorePanel players={p.players} describerId={p.describerId} meId={p.meId} deltas={deltas} />
        <ChatPanel {...p} guessed={me.hasGuessed} className="min-h-0 flex-1" />
      </aside>
    </div>
  );
}

/* ---------- merged header: round and turn + timer + phrase ---------- */
function Header({ role, phrase, masked, wordLengths, lang, wideGlyphs, category, players, describerId, roundNo, rounds, turnNo, turnsInRound, secondsLeft, totalSeconds, result, onLeave }: GameProps) {
  const describer = players.find((x) => x.id === describerId);
  const over = !!result;
  const low = !over && secondsLeft <= 15;
  const pct = Math.max(0, Math.min(1, secondsLeft / totalSeconds));
  const mine = role === "describer";
  const solved = !mine && !over && !!phrase;
  // long words get narrower slots so they still fit a phone
  const dense = Math.max(0, ...masked.map((w) => w.length)) > (wideGlyphs ? 8 : 10);
  const slot = wideGlyphs
    ? dense ? "w-[22px] text-[21px] sm:w-9 sm:text-3xl" : "w-[32px] text-[30px] sm:w-11 sm:text-4xl"
    : dense ? "w-[20px] text-[25px] sm:w-8 sm:text-5xl" : "w-[26px] text-[38px] sm:w-9 sm:text-5xl";
  return (
    <Card className={`relative shrink-0 overflow-hidden px-3 pt-2.5 text-center ${over ? "pb-2" : "pb-4"}`} style={mine ? { background: "#FFD23F" } : undefined}>
      <div className={`flex items-center justify-between gap-2 ${over ? "lg:mb-2" : "mb-2"}`}>
        <LeaveButton onClick={onLeave} />
        <RoundChip roundNo={roundNo} rounds={rounds} turnNo={turnNo} turnsInRound={turnsInRound} />
        {over ? <span className="chip whitespace-nowrap !bg-success text-sm max-[359px]:!px-1.5 max-[359px]:!text-xs">Turn over</span> : <motion.div
          animate={low ? { scale: [1, 1.12, 1], rotate: [-2, 2, -2] } : { scale: 1, rotate: 0 }}
          transition={low ? { duration: 0.8, repeat: Infinity } : { duration: 0.2 }}
          className="flex items-center gap-1 rounded-full border-[3px] border-black px-2.5 py-0 font-display text-xl"
          style={{ background: low ? "#FF5C5C" : mine ? "#fff" : "#FFD23F", boxShadow: "2px 2px 0 #000" }}
          role="timer" aria-label={`${secondsLeft} seconds left`}
        >
          <span className="emoji text-base">⏱️</span><span className="tabular-nums">{secondsLeft}</span>
        </motion.div>}
      </div>
      <div className={`mb-1 flex-wrap items-center justify-center gap-x-2 text-xs font-bold sm:text-sm ${over ? "hidden lg:flex" : "flex"}`}>
        <span className="chip !py-0 text-sm"><span className="emoji">{category.icon}</span>{category.label}</span>
        {!over && (
          <span className={mine ? "hidden sm:inline" : ""}>
            {mine ? "Your phrase — describe it with emojis only!" : <><span className="emoji">✏️</span> {describer?.name} is describing</>}
          </span>
        )}
      </div>
      <div lang={lang} className={`flex-wrap justify-center gap-x-6 gap-y-2 ${over ? "hidden lg:flex" : "flex"}`} aria-label={over ? result.phrase : phrase ?? "Hidden phrase"}>
        {masked.map((w, wi) => (
          <div key={wi} className={`flex max-w-full ${dense ? "gap-[3px]" : "gap-[5px]"} sm:gap-[7px]`}>
            {w.map((c, ci) => (
              <motion.span
                key={`${ci}-${c.hidden}`} initial={c.hidden ? false : { y: -16, scale: 1.6 }} animate={{ y: 0, scale: 1 }} transition={spring}
                className={`flex h-11 min-w-0 items-end justify-center border-b-[5px] border-black font-display leading-[1.05] sm:h-14 ${solved ? "rounded-t-lg bg-success" : ""} ${slot}`}
              >
                {c.hidden ? "" : c.ch}
              </motion.span>
            ))}
          </div>
        ))}
        {!mine && !over && !!wordLengths?.length && (
          <span lang="en" className="chip self-center whitespace-nowrap !py-0 text-xs tabular-nums" title="Letters in each word">
            <span aria-hidden>({wordLengths.join(", ")})</span>
            <span className="sr-only">Letters per word: {wordLengths.join(", ")}</span>
          </span>
        )}
      </div>
      {!over && (
        <div className="absolute inset-x-0 bottom-0 h-[7px] border-t-[3px] border-black bg-white">
          <div className="h-full transition-[width] duration-1000 ease-linear" style={{ width: `${pct * 100}%`, background: low ? "#FF5C5C" : "#5BE37D" }} />
        </div>
      )}
    </Card>
  );
}

/* ---------- scoreboard ---------- */
const byScore = (a: PlayerPublic, b: PlayerPublic) => b.score - a.score;

function Badges({ p, describerId }: { p: PlayerPublic; describerId: string }) {
  return (
    <>
      {p.id === describerId && <span title="Describer" className="emoji text-lg">✏️</span>}
      {p.hasGuessed && p.id !== describerId && <span title="Guessed it" className="emoji text-lg">✅</span>}
      {!p.connected && <span title="Disconnected" className="emoji text-lg">💤</span>}
    </>
  );
}

type ScoreProps = { players: PlayerPublic[]; describerId: string; meId: string; deltas?: Map<string, number> };

function Delta({ points }: { points?: number }) {
  if (!points) return null;
  return (
    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring}
      className="rounded-full border-2 border-black bg-success px-1 font-display text-sm leading-tight">+{points}</motion.span>
  );
}

function ScorePanel({ players, describerId, meId, deltas }: ScoreProps) {
  return (
    <Card tilt={0.5} className="max-h-[48%] shrink-0 overflow-y-auto p-3 scroll-chunky">
      <h2 className="mb-2 text-xl">Scoreboard</h2>
      <ol className="flex flex-col gap-1.5">
        {[...players].sort(byScore).map((p, i) => (
          <motion.li layout key={p.id} transition={spring}
            className="flex items-center gap-2 rounded-xl border-[3px] border-black px-2 py-1"
            style={{ background: p.id === meId ? "#FFD23F" : "#fff" }}>
            <span className="w-5 font-display text-lg">{i + 1}</span>
            <Avatar emoji={p.avatar} color={p.color} size={34} dim={!p.connected} />
            <span className="min-w-0 flex-1 truncate font-bold">{p.name}</span>
            <Badges p={p} describerId={describerId} />
            <Delta points={deltas?.get(p.id)} />
            <span className="font-display text-lg"><CountUp key={p.score} to={p.score} duration={0.6} /></span>
          </motion.li>
        ))}
      </ol>
    </Card>
  );
}

function ScoreStrip({ players, describerId, meId, deltas }: ScoreProps) {
  const [expanded, setOpen] = useState(false);
  // In the break the strip is not a button, so nothing tappable borders the ad.
  const locked = !!deltas;
  const open = expanded && !locked;
  const Row = locked ? "div" : "button";
  const sorted = [...players].sort(byScore);
  return (
    <div className="card lg:hidden">
      <Row className="flex w-full items-center gap-2 px-2 py-1.5" aria-expanded={locked ? undefined : open} onClick={locked ? undefined : () => setOpen(!open)}>
        <div className="scroll-chunky flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
          {sorted.map((p, i) => (
            <span key={p.id} className="flex shrink-0 items-center gap-1 rounded-full border-[3px] border-black bg-white py-0.5 pl-0.5 pr-2 text-sm font-bold"
              style={p.id === meId ? { background: "#FFD23F" } : undefined}>
              <Avatar emoji={p.avatar} color={p.color} size={24} dim={!p.connected} />
              <span className="opacity-60">{i + 1}.</span>{p.score}
              {p.id === describerId && <span className="emoji">✏️</span>}
              {p.hasGuessed && <span className="emoji">✅</span>}
              <Delta points={deltas?.get(p.id)} />
            </span>
          ))}
        </div>
        {!locked && <motion.span animate={{ rotate: open ? 180 : 0 }} className="font-display text-lg">▾</motion.span>}
      </Row>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ol initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={spring}
            className="max-h-[34vh] overflow-y-auto border-t-[3px] border-black">
            {sorted.map((p, i) => (
              <li key={p.id} className="flex items-center gap-2 border-b-2 border-black/20 px-3 py-1 last:border-0">
                <span className="w-5 font-display">{i + 1}</span>
                <Avatar emoji={p.avatar} color={p.color} size={30} dim={!p.connected} />
                <span className="min-w-0 flex-1 truncate font-bold">{p.name}</span>
                <Badges p={p} describerId={describerId} />
                <span className="font-display">{p.score}</span>
              </li>
            ))}
          </motion.ol>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- clue board ---------- */
/** Largest font size (px) at which n emojis fit in w×h, between min and max. */
function fitSize(n: number, w: number, h: number, min: number, max: number) {
  for (let s = max; s > min; s -= 4) {
    const cell = s * 1.2;
    const perRow = Math.max(1, Math.floor(w / cell));
    if (Math.ceil(n / perRow) * s * 1.12 <= h) return s;
  }
  return min;
}

function Board({ clues, describing, overlay }: { clues: Clue[]; describing: boolean; overlay?: React.ReactNode }) {
  const latest = clues[clues.length - 1];
  const older = clues.slice(0, -1);
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(64);
  const n = latest ? splitEmojis(latest.emojis).length : 0;
  useEffect(() => {
    const el = boxRef.current;
    if (!el || !n) return;
    const calc = () => {
      const max = window.innerWidth >= 1024 ? 176 : 128;
      setSize(fitSize(n, el.clientWidth - 8, el.clientHeight - 8, 64, max));
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [n, older.length]);

  return (
    <Card tilt={0.4} className="relative flex min-h-[110px] flex-1 flex-col overflow-hidden p-2">
      {clues.length === 0 && (
        <p className="m-auto text-center text-xl font-bold opacity-60">
          {describing ? "Pick emojis below and hit send 👇" : "Waiting for the first clue… 👀"}
        </p>
      )}
      {older.length > 0 && (
        <div className="scroll-chunky emoji max-h-[34%] shrink-0 overflow-y-auto border-b-[3px] border-dashed border-black/30 pb-1.5 text-center text-[38px] leading-[1.15] opacity-70 lg:text-[57px]" aria-label="Earlier clues">
          {older.map((c) => (
            <span key={c.id} className="mx-2 inline-flex">{splitEmojis(c.emojis).map((e, k) => <span key={k}>{e}</span>)}</span>
          ))}
        </div>
      )}
      <div ref={boxRef} className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          {latest && (
            <motion.div key={latest.id}
              initial={{ scale: 0.3, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={spring}
              className="emoji flex flex-wrap justify-center gap-x-1 text-center leading-[1.12]" style={{ fontSize: size }} aria-label="Latest clue">
              {splitEmojis(latest.emojis).map((e, k) => <span key={k}>{e}</span>)}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {overlay}
    </Card>
  );
}

/* ---------- between turns ---------- */
function TurnBanner({ result, lang, players, meId, nextIn, upNext, roundNo, rounds, isHost, onSkip }: {
  result: TurnResult; lang: string; players: PlayerPublic[]; meId: string; nextIn: number; upNext: GameProps["upNext"]; roundNo: number; rounds: number; isHost: boolean; onSkip: () => void;
}) {
  const anyGuessed = result.deltas.some((d) => d.guessed);
  useEffect(() => { if (anyGuessed && !result.skipped) fireConfetti({ x: 0.5, y: 0.35 }); }, [anyGuessed, result.skipped]);
  // players who have since left are dropped from the list
  const scorers = result.deltas
    .filter((d) => d.points > 0 || d.guessed)
    .flatMap((d) => { const player = players.find((x) => x.id === d.playerId); return player ? [{ ...d, player }] : []; })
    .sort((a, b) => b.points - a.points);
  const mine = result.deltas.find((d) => d.playerId === meId)?.points ?? 0;

  return (
    <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} transition={spring} role="status"
      className="absolute inset-0 z-10 flex flex-col bg-primary text-center">
      <div className="scroll-chunky flex min-h-0 flex-1 flex-col items-center gap-1.5 overflow-y-auto p-2">
        {result.skipped && <div className="rounded-xl border-[3px] border-black bg-danger px-3 py-0.5 text-sm font-bold">The describer left — turn skipped</div>}
        <div className="text-xs font-bold uppercase tracking-widest opacity-70">The phrase was</div>
        <div lang={lang} className="font-display text-3xl leading-tight lg:text-5xl">{result.phrase}</div>
        <div className="font-display text-2xl">
          You got <CountUp to={mine} prefix="+" duration={0.9} />
        </div>
        {!anyGuessed && <div className="font-bold">Nobody guessed it 🙈</div>}
        <ul className="flex flex-wrap justify-center gap-1.5">
          {scorers.map((s) => (
            <li key={s.playerId} className="flex items-center gap-1 rounded-full border-[3px] border-black bg-white py-0.5 pl-0.5 pr-2 text-sm font-bold">
              <Avatar emoji={s.player.avatar} color={s.player.color} size={22} />
              <span className="max-w-[9ch] truncate">{s.player.name}</span>
              <span title={s.role === "describer" ? "Describer" : "Guessed it"} className="emoji">{s.role === "describer" ? "✏️" : "✅"}</span>
              <span className="font-display"><CountUp to={s.points} prefix="+" duration={0.9} /></span>
            </li>
          ))}
        </ul>
        <div className="emoji flex flex-wrap justify-center gap-x-3 text-2xl leading-tight opacity-80" aria-label="Clues from this turn">
          {result.clues.map((c) => <span key={c.id}>{c.emojis}</span>)}
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-center gap-3 border-t-[3px] border-black bg-paper px-2 py-1.5">
        <span className={upNext === "round" ? "rounded-xl border-[3px] border-black bg-accent px-2.5 font-bold" : "font-bold"}>
          {upNext === "round" ? `Round ${roundNo + 1} of ${rounds} starting` : upNext === "final" ? "Final results" : "Next turn"} in <span className="font-display text-xl tabular-nums">{nextIn}</span>
        </span>
        {isHost && <button className="btn btn-sm btn-success" onClick={onSkip}>Skip ➤</button>}
      </div>
    </motion.div>
  );
}

function AdPanel() {
  return (
    <aside className="shrink-0" aria-label="Advertisement">
      <AdSlot size="320×100 — between turns" />
    </aside>
  );
}

/* ---------- chat ---------- */
/** Messages only the describer and correct guessers receive. */
const PRIVATE_BUBBLE = "rounded-xl border-[3px] border-black bg-success px-1.5 py-0.5";
/** Short phones: the chat list gives up the height of the "You got it" bar, so the input doesn't move down. */
const SOLVED_CHAT = "[@media(max-height:719px)]:h-[clamp(32px,calc(22vh-56px),200px)]";
function ChatPanel({ chat, players, meId, closeIds, guessed, onGuess, role, result, myPoints, compact, className = "" }:
  GameProps & { guessed: boolean; compact?: boolean; className?: string }) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollTo({ top: ref.current.scrollHeight }); }, [chat.length]);
  const byId = (id?: string) => players.find((x) => x.id === id);
  const insider = guessed && !result; // got it, turn still on: private chat
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    onGuess(t); setText("");
  };
  return (
    <div className={`card flex flex-col overflow-hidden ${className}`}>
      <div ref={ref} className={`scroll-chunky flex flex-col gap-1 overflow-y-auto px-3 py-2 ${compact ? (result ? "h-[clamp(64px,13vh,200px)]" : `h-[clamp(84px,22vh,200px)] ${insider && role === "guesser" ? SOLVED_CHAT : ""}`) : "min-h-0 flex-1"}`} aria-live="polite">
        {chat.map((m) => {
          if (m.kind !== "guess") {
            return <div key={m.id} className="self-center rounded-full border-[3px] border-black bg-success px-3 py-0.5 text-sm font-bold">{m.text}</div>;
          }
          const a = byId(m.playerId);
          const close = m.playerId === meId && closeIds.has(m.id);
          return (
            <motion.div key={m.id} initial={{ x: -16, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={spring}
              className={`flex items-start gap-1.5 text-[15px] leading-snug ${close ? "rounded-xl border-[3px] border-black bg-primary px-1.5 py-0.5" : m.guessedOnly ? PRIVATE_BUBBLE : ""}`}>
              {a && <Avatar emoji={a.avatar} color={a.color} size={22} className="mt-0.5" />}
              <span className="min-w-0 flex-1 break-words"><b>{a?.name}</b> {m.text}</span>
              {close && <span className="shrink-0 text-xs font-bold uppercase">So close!</span>}
            </motion.div>
          );
        })}
      </div>
      {role === "guesser" && !result && myPoints !== null && (
        <motion.div initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={spring} role="status"
          className="border-t-[3px] border-black bg-success px-3 py-1 text-center font-display text-xl">
          🎉 You got it! +{myPoints}
          <div id="private-chat-note" className="font-body text-xs font-bold">🔒 Only players who got it can see this</div>
        </motion.div>
      )}
      {role === "guesser" ? (
        <form onSubmit={submit} className="flex gap-2 border-t-[3px] border-black bg-paper p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <input className="field" value={text} onChange={(e) => setText(e.target.value)} disabled={!!result}
            placeholder={result ? "Turn over" : insider ? "Chat with solvers…" : "Type your guess…"}
            aria-label={insider ? "Message to players who got it" : "Your guess"} aria-describedby={insider ? "private-chat-note" : undefined}
            autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="send" maxLength={60} />
          <button className="btn btn-success shrink-0 !px-5" disabled={!!result || !text.trim()}>{insider ? "Send" : "Guess"}</button>
        </form>
      ) : (
        <div className="border-t-[3px] border-black bg-paper px-3 py-1.5 text-center text-sm font-bold opacity-70">{result ? "Turn over — next one is on its way" : "👀 Guesses show up here — no peeking at the answer, you wrote it!"}</div>
      )}
    </div>
  );
}

/* ---------- describer compose pane ---------- */
function ComposePane({ chat, players, banned, onSend }: { chat: ChatMessage[]; players: PlayerPublic[]; banned?: string[]; onSend: (s: string) => void }) {
  const [draft, setDraft] = useState<string[]>([]);
  const [tab, setTab] = useState<"emoji" | "chat">("emoji");
  const [seen, setSeen] = useState(chat.length);
  const unread = tab === "chat" ? 0 : chat.length - seen;
  const switchTab = (t: "emoji" | "chat") => { setSeen(chat.length); setTab(t); };

  const add = (e: string) => setDraft((d) => (d.length >= MAX_CLUE ? d : [...d, e]));
  const send = () => { if (!draft.length) return; onSend(draft.join("")); setDraft([]); };

  return (
    <div className="card flex h-[min(40%,330px)] shrink-0 max-lg:[@media(min-height:720px)]:h-[min(46%,370px)] flex-col gap-2 p-2 lg:h-[340px]">
      <div className="flex gap-2 lg:hidden" role="tablist">
        {(["emoji", "chat"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => switchTab(t)}
            className={`btn btn-sm flex-1 ${tab === t ? "" : "btn-paper"}`} style={{ boxShadow: "2px 2px 0 #000" }}>
            {t === "emoji" ? "😀 Emojis" : <>💬 Guesses{unread > 0 && <span className="ml-1 rounded-full bg-danger px-1.5 text-sm">{unread}</span>}</>}
          </button>
        ))}
      </div>

      {/* chat tab (mobile only) */}
      {tab === "chat" && (
        <div className="scroll-chunky min-h-0 flex-1 overflow-y-auto rounded-2xl border-[3px] border-black bg-white p-2 lg:hidden">
          {chat.map((m) => {
            const a = players.find((x) => x.id === m.playerId);
            return m.kind === "guess"
              ? <p key={m.id} className={`text-[15px] ${m.guessedOnly ? PRIVATE_BUBBLE : ""}`}><b>{a?.name}</b> {m.text}</p>
              : <p key={m.id} className="my-1 text-center text-sm font-bold">{m.text}</p>;
          })}
        </div>
      )}

      <div className={`${tab === "chat" ? "hidden lg:flex" : "flex"} min-h-0 flex-1 flex-col gap-2`}>
        <div className="flex items-center gap-2">
          <div className="emoji flex min-h-[48px] flex-1 items-center overflow-x-auto rounded-2xl border-[3px] border-dashed border-black bg-white px-2 text-[30px] leading-none" aria-label="Clue draft">
            {draft.length === 0 ? <>
              <span className={`font-body text-base font-semibold opacity-50 ${banned?.length ? "max-lg:[@media(max-height:719px)]:hidden" : ""}`}>Your clue…</span>
              {/* short phones have no height for the picker's note, so it sits in the empty clue box */}
              {!!banned?.length && <span role="note" className="hidden font-body text-[11px] font-bold leading-tight max-lg:[@media(max-height:719px)]:block">🚫 This phrase’s own emoji is blocked</span>}
            </>
              : draft.map((e, i) => <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring}>{e}</motion.span>)}
          </div>
          <span className="w-9 text-center text-xs font-bold opacity-60">{draft.length}/{MAX_CLUE}</span>
          <button className="btn btn-sm btn-danger !px-3" aria-label="Delete last emoji" disabled={!draft.length} onClick={() => setDraft((d) => d.slice(0, -1))}>⌫</button>
          <button className="btn btn-sm btn-success" disabled={!draft.length} onClick={send}>Send ➤</button>
        </div>
        <EmojiPicker onPick={add} banned={banned} />
      </div>
    </div>
  );
}
