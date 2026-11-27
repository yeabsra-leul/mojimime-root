"use client";
import { useEffect } from "react";
import { motion } from "framer-motion";
import type { PlayerPublic } from "@shared/types";
import { Avatar, Card, CountUp, LeaveButton, fireConfetti, spring } from "@/components/ui";
import { Wordmark } from "@/components/Logo";

const MEDAL = ["🥇", "🥈", "🥉"];
// visual order: 2nd, 1st, 3rd
const ORDER = [1, 0, 2];
const HEIGHT = [150, 110, 80];
const BG = ["#FFD23F", "#E6E6E6", "#FF9F43"];

export function Final({ players, meId, isHost, nextGameIn, onAgain, onLeave }: {
  players: PlayerPublic[]; meId: string; isHost: boolean;
  /** Public games restart by themselves: seconds until the waiting lobby. */
  nextGameIn: number | null;
  onAgain: () => void; onLeave: () => void;
}) {
  const ranked = [...players].sort((a, b) => b.score - a.score);
  const top = ranked.slice(0, 3);
  useEffect(() => {
    fireConfetti({ x: 0.2, y: 0.5 }); fireConfetti({ x: 0.8, y: 0.5 });
    const t = setTimeout(() => fireConfetti({ x: 0.5, y: 0.4 }), 700);
    return () => clearTimeout(t);
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pb-12 pt-3">
      <header className="flex"><LeaveButton onClick={onLeave} /></header>
      <div className="flex flex-col items-center gap-1">
        <Wordmark size={32} />
        <h2 className="text-4xl text-white [text-shadow:3px_3px_0_#000]">Game over!</h2>
      </div>

      <div className="flex items-end justify-center gap-2 pt-10">
        {ORDER.map((idx) => {
          const p = top[idx];
          if (!p) return <div key={idx} className="w-[30%]" />;
          return (
            <div key={p.id} className="flex w-[30%] max-w-[140px] flex-col items-center">
              <motion.div initial={{ y: -200, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.6 + (2 - idx) * 0.35 }}
                className="flex flex-col items-center">
                {idx === 0 && <motion.span className="emoji text-4xl" animate={{ rotate: [-10, 10, -10], y: [0, -4, 0] }} transition={{ duration: 1.6, repeat: Infinity }}>👑</motion.span>}
                <Avatar emoji={p.avatar} color={p.color} size={idx === 0 ? 76 : 60} />
                <div className="mt-1 max-w-full truncate font-display text-lg leading-tight">{p.name}</div>
              </motion.div>
              <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ ...spring, delay: 0.3 + idx * 0.15 }}
                style={{ height: HEIGHT[idx], background: BG[idx], originY: 1, boxShadow: "4px 4px 0 #000" }}
                className="mt-1 flex w-full flex-col items-center justify-start rounded-t-2xl border-[3px] border-black pt-1">
                <span className="emoji text-3xl">{MEDAL[idx]}</span>
                <span className="font-display text-xl"><CountUp to={p.score} duration={1.4} /></span>
              </motion.div>
            </div>
          );
        })}
      </div>

      <Card tilt={-0.6} delay={1.2} className="p-3">
        <h3 className="mb-2 text-2xl">Full ranking</h3>
        <ol className="flex flex-col gap-1.5">
          {ranked.map((p, i) => (
            <li key={p.id} className="flex items-center gap-2 rounded-xl border-[3px] border-black px-2 py-1" style={{ background: p.id === meId ? "#FFD23F" : "#fff" }}>
              <span className="w-7 font-display text-xl">{i < 3 ? MEDAL[i] : i + 1}</span>
              <Avatar emoji={p.avatar} color={p.color} size={36} dim={!p.connected} />
              <span className="min-w-0 flex-1 truncate font-bold">{p.name}{p.id === meId && " (you)"}</span>
              <span className="font-display text-lg">{p.score}</span>
            </li>
          ))}
        </ol>
      </Card>

      <div className="flex flex-col gap-2">
        {nextGameIn !== null
          ? <div className="card p-3 text-center font-bold">🔁 Next game lobby in <span className="font-display text-xl tabular-nums">{nextGameIn}</span></div>
          : isHost
          ? <button className="btn btn-success !text-2xl" onClick={onAgain}>🔁 Play again</button>
          : <div className="card p-3 text-center font-bold">⏳ Waiting for the host to start another game…</div>}
      </div>
    </main>
  );
}
