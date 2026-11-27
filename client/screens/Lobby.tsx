"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CATEGORIES, MAX_PLAYERS, type Category, type LanguageInfo, type PlayerPublic, type Settings } from "@shared/types";
import { AdSlot, Avatar, Card, LeaveButton, Segmented, spring } from "@/components/ui";
import { Wordmark } from "@/components/Logo";

export function Lobby({
  code, players, meId, settings, languages, isPublic, minPlayers, startsIn, startCountdownSeconds, onSettings, onStart, onLeave,
}: {
  code: string; players: PlayerPublic[]; meId: string; settings: Settings; languages: LanguageInfo[];
  /** Public lobby: no host or settings; it starts by itself, `startsIn` seconds from now once counting. */
  isPublic: boolean; minPlayers: number; startsIn: number | null; startCountdownSeconds: number;
  onSettings: (s: Settings) => void; onStart: () => void; onLeave: () => void;
}) {
  const me = players.find((p) => p.id === meId);
  const isHost = !!me?.isHost;
  const link = typeof window !== "undefined" ? `${location.origin}/?room=${code}` : `/?room=${code}`;
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); } catch { /* clipboard blocked: fall through */ }
    setCopied(true); setTimeout(() => setCopied(false), 1600);
  };
  const toggleCat = (c: Category) => {
    const has = settings.categories.includes(c);
    if (has && settings.categories.length === 1) return; // keep at least one
    onSettings({ ...settings, categories: has ? settings.categories.filter((x) => x !== c) : [...settings.categories, c] });
  };
  const online = players.filter((p) => p.connected).length;
  const enough = online >= minPlayers;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 pb-16 pt-5">
      <header className="flex items-center justify-between gap-2">
        <LeaveButton onClick={onLeave} />
        <Wordmark size={30} />
      </header>

      <Card tilt={-0.8} className="flex flex-col items-center gap-3 p-4 sm:flex-row sm:justify-between">
        <div className="text-center sm:text-left">
          <div className="text-sm font-bold uppercase tracking-widest opacity-60">{isPublic ? "Public game" : "Room code"}</div>
          <div className="font-display text-5xl tracking-[0.25em] sm:text-6xl">{code}</div>
        </div>
        <div className="flex w-full flex-col gap-2 sm:max-w-sm">
          <input readOnly className="field !text-sm" value={link} aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
          <button className={`btn ${copied ? "btn-success" : "btn-accent"}`} onClick={copy}>
            {copied ? "✓ Copied!" : "🔗 Copy invite link"}
          </button>
        </div>
      </Card>

      <div className={`grid gap-4 ${isPublic ? "" : "md:grid-cols-2"}`}>
        <Card tilt={0.7} delay={0.08} className="p-4">
          <h2 className="mb-3 flex items-baseline justify-between text-2xl">
            Players <span className="chip text-base">{players.length}/{MAX_PLAYERS}</span>
          </h2>
          <ul className="flex flex-col gap-2">
            <AnimatePresence initial>
              {players.map((p, i) => (
                <motion.li key={p.id} layout
                  initial={{ x: -40, opacity: 0, scale: 0.8 }} animate={{ x: 0, opacity: 1, scale: 1 }}
                  exit={{ x: 40, opacity: 0 }} transition={{ ...spring, delay: i * 0.05 }}
                  className="flex items-center gap-3 rounded-2xl border-[3px] border-black bg-white p-2 pr-3">
                  <Avatar emoji={p.avatar} color={p.color} size={44} dim={!p.connected} />
                  <span className="min-w-0 flex-1 truncate text-lg font-bold">
                    {p.name}{p.id === meId && <span className="ml-1.5 chip !px-2 !py-0 text-xs !bg-primary">you</span>}
                  </span>
                  {p.isHost && <span title="Host" className="emoji text-2xl">👑</span>}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </Card>

        {!isPublic && <Card tilt={-0.6} delay={0.16} className="flex flex-col gap-4 p-4">
          <h2 className="text-2xl">Settings {!isHost && <span className="text-base opacity-60">(host only)</span>}</h2>
          <div>
            <div className="mb-1.5 font-bold">Cycles <span className="font-medium opacity-60">· everyone describes once per cycle</span></div>
            <Segmented label="Cycles" disabled={!isHost} value={settings.cycles}
              options={[1, 2, 3].map((n) => ({ value: n as 1 | 2 | 3, label: String(n) }))}
              onChange={(cycles) => onSettings({ ...settings, cycles })} />
          </div>
          <div>
            <div className="mb-1.5 font-bold">Round time</div>
            <Segmented label="Round time" disabled={!isHost} value={settings.roundSeconds}
              options={[45, 60, 90].map((n) => ({ value: n, label: `${n}s` }))}
              onChange={(roundSeconds) => onSettings({ ...settings, roundSeconds })} />
          </div>
          {languages.length > 1 && <div>
            <div className="mb-1.5 font-bold">Phrase language</div>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Phrase language">
              {languages.map((l) => {
                const on = settings.language === l.id;
                return (
                  <button key={l.id} type="button" role="radio" lang={l.id} disabled={!isHost} aria-checked={on}
                    onClick={() => onSettings({ ...settings, language: l.id })}
                    className="chip text-base transition-transform active:scale-95 disabled:cursor-default"
                    style={{ background: on ? "#5BE37D" : "#fff", opacity: on ? 1 : 0.6 }}>
                    {l.label}
                  </button>
                );
              })}
            </div>
          </div>}
          <div>
            <div className="mb-1.5 font-bold">Categories</div>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => {
                const on = settings.categories.includes(c.id);
                return (
                  <button key={c.id} type="button" disabled={!isHost} aria-pressed={on} onClick={() => toggleCat(c.id)}
                    className="chip text-base transition-transform active:scale-95 disabled:cursor-default"
                    style={{ background: on ? "#5BE37D" : "#fff", opacity: on ? 1 : 0.6 }}>
                    <span className="emoji">{c.icon}</span>{c.label}
                  </button>
                );
              })}
            </div>
          </div>
        </Card>}
      </div>

      {isPublic && (
        <p className="text-center font-bold text-white [text-shadow:2px_2px_0_#000]">
          {settings.cycles} cycles · {settings.roundSeconds}s rounds · all categories · be kind, you&apos;re playing with strangers
        </p>
      )}

      <AdSlot size="728×90 / 300×250 — lobby" />

      <div className="sticky bottom-3 z-10">
        {isPublic ? (
          <div className="card p-3 text-center text-lg font-bold" role="status">
            {startsIn !== null
              ? <>🚀 Starting in <span className="font-display text-2xl tabular-nums">{startsIn}</span></>
              : <>
                  ⏳ Waiting for players ({online}/{minPlayers})
                  <span className="block text-sm opacity-60">The game starts {startCountdownSeconds}s after {minPlayers} are here</span>
                </>}
          </div>
        ) : isHost ? (
          <button className="btn btn-success w-full !text-2xl" disabled={!enough} onClick={onStart}>
            {enough ? "🚀 Start game" : `Need ${minPlayers - online} more player…`}
          </button>
        ) : (
          <div className="card p-3 text-center text-lg font-bold">
            <motion.span animate={{ opacity: [1, 0.4, 1] }} transition={{ duration: 1.6, repeat: Infinity }}>
              ⏳ Waiting for the host to start…
            </motion.span>
          </div>
        )}
      </div>
    </main>
  );
}
