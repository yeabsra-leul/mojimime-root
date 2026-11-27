"use client";
import { useEffect } from "react";
import { motion } from "framer-motion";
import { CATEGORIES, type PlayerPublic, type RoundResult } from "@shared/types";
import { AdSlot, Avatar, Card, CountUp, fireConfetti, spring } from "@/components/ui";
import { splitEmojis } from "@/lib/emoji-utils";

export function RoundEnd({ result, players, meId, nextIn, roundNo, totalRounds, isHost, onNext }: {
  result: RoundResult; players: PlayerPublic[]; meId: string; nextIn: number;
  roundNo: number; totalRounds: number; isHost: boolean; onNext: () => void;
}) {
  const cat = CATEGORIES.find((c) => c.id === result.category)!;
  const anyGuessed = result.deltas.some((d) => d.guessed);
  useEffect(() => { if (anyGuessed && !result.skipped) fireConfetti({ x: 0.5, y: 0.15 }); }, [anyGuessed, result.skipped]);
  const rows = [...result.deltas].sort((a, b) => b.points - a.points);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pb-10 pt-5">
      <p className="text-center font-display text-xl text-white [text-shadow:2px_2px_0_#000]">Round {roundNo}/{totalRounds} complete</p>

      <Card tilt={-1} className="flex flex-col items-center gap-2 p-4 text-center" style={{ background: "#FFD23F" }}>
        <span className="chip"><span className="emoji">{cat.icon}</span>{cat.label}</span>
        {result.skipped && <div className="rounded-xl border-[3px] border-black bg-danger px-3 py-1 font-bold">The describer left — round skipped</div>}
        <div className="text-sm font-bold uppercase tracking-widest opacity-70">The phrase was</div>
        <motion.div initial={{ scale: 0.2, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...spring, delay: 0.2 }}
          className="font-display text-4xl leading-tight sm:text-5xl">{result.phrase}</motion.div>
        <div className="emoji flex flex-wrap justify-center gap-x-3 gap-y-1 text-[40px] leading-none opacity-90">
          {result.clues.map((c) => <span key={c.id} className="flex">{splitEmojis(c.emojis).map((e, i) => <span key={i}>{e}</span>)}</span>)}
        </div>
      </Card>

      <Card tilt={0.8} delay={0.15} className="p-3">
        <h2 className="mb-2 text-2xl">Points this round</h2>
        <ul className="flex flex-col gap-2">
          {rows.map((d, i) => {
            const p = players.find((x) => x.id === d.playerId)!;
            return (
              <motion.li key={d.playerId} initial={{ x: -50, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring, delay: 0.25 + i * 0.08 }}
                className="flex items-center gap-2 rounded-2xl border-[3px] border-black px-2 py-1.5"
                style={{ background: p.id === meId ? "#FFD23F" : "#fff" }}>
                <Avatar emoji={p.avatar} color={p.color} size={40} dim={!p.connected} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold leading-tight">{p.name}</div>
                  <div className="text-xs font-semibold opacity-60">
                    {d.role === "describer" ? "✏️ Describer" : d.guessed ? "✅ Guessed it" : "❌ Missed it"}
                  </div>
                </div>
                <div className={`font-display text-2xl ${d.points > 0 ? "text-black" : "opacity-40"}`}>
                  <CountUp to={d.points} prefix={d.points > 0 ? "+" : ""} duration={0.9} />
                </div>
              </motion.li>
            );
          })}
        </ul>
      </Card>

      <AdSlot size="300×250 — round end" />

      <div className="flex items-center gap-3">
        <div className="card flex-1 p-3 text-center font-bold">Next round in <span className="font-display text-xl">{nextIn}</span>…</div>
        {isHost && <button className="btn btn-success" onClick={onNext}>Skip ➤</button>}
      </div>
    </main>
  );
}
