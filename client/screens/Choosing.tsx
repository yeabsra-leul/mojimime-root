"use client";
import { motion } from "framer-motion";
import { CATEGORIES, type PlayerPublic } from "@shared/types";
import type { PhraseChoice } from "@shared/events";
import { Avatar, Card, LeaveButton, spring } from "@/components/ui";

export function Choosing({ choices, lang, describer, secondsLeft, roundNo, rounds, turnNo, turnsInRound, onChoose, canSkip, onSkip, onLeave }: {
  choices: PhraseChoice[] | null; lang: string; describer?: PlayerPublic; secondsLeft: number; roundNo: number; rounds: number; turnNo: number; turnsInRound: number;
  onChoose: (i: number) => void; canSkip: boolean; onSkip: () => void; onLeave: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 pb-8 pt-3">
      <header className="flex"><LeaveButton onClick={onLeave} /></header>
      <div className="flex flex-1 flex-col justify-center gap-4 py-4">
      <p className="text-center font-display text-xl text-white [text-shadow:2px_2px_0_#000]">Round {roundNo}/{rounds} <span className="text-base opacity-80">· Turn {turnNo}/{turnsInRound}</span></p>
      {choices ? (
        <>
          <h2 className="text-center text-4xl text-white [text-shadow:3px_3px_0_#000]">Your turn! Pick a phrase</h2>
          <div className="flex flex-col gap-3">
            {choices.map((c, i) => {
              const cat = CATEGORIES.find((x) => x.id === c.category)!;
              return (
                <motion.button key={c.phrase} onClick={() => onChoose(i)}
                  initial={{ scale: 0.6, opacity: 0, rotate: i % 2 ? 4 : -4 }} animate={{ scale: 1, opacity: 1, rotate: i === 1 ? 1 : -1 }}
                  transition={{ ...spring, delay: i * 0.1 }}
                  className="card flex items-center gap-3 p-4 text-left transition-[transform,box-shadow] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#000]"
                  style={{ background: ["#FFD23F", "#FF8FD8", "#5BE37D"][i] }}>
                  <span className="emoji text-4xl">{cat.icon}</span>
                  <span><span lang={lang} className="block font-display text-3xl leading-tight">{c.phrase}</span>
                    <span className="text-sm font-bold opacity-70">{cat.label}</span></span>
                </motion.button>
              );
            })}
          </div>
          {/* kept in place once used, so the cards above don't jump under a thumb */}
          <button type="button" className="btn btn-sm btn-paper self-center" disabled={!canSkip} onClick={onSkip}>
            {canSkip ? "🔄 Skip: 3 new phrases" : "Skip used this turn"}
          </button>
          <p className="text-center font-bold text-white [text-shadow:2px_2px_0_#000]">Auto-picks in {secondsLeft}s</p>
        </>
      ) : (
        <Card tilt={-1} className="flex flex-col items-center gap-3 p-6 text-center">
          {describer && <Avatar emoji={describer.avatar} color={describer.color} size={72} />}
          <h2 className="text-3xl">{describer?.name} is picking a phrase…</h2>
          <motion.div className="emoji text-5xl" animate={{ rotate: [-8, 8, -8] }} transition={{ duration: 1.2, repeat: Infinity }}>🤔</motion.div>
          <p className="font-bold opacity-70">Get ready to guess! {secondsLeft}s</p>
        </Card>
      )}
      </div>
    </main>
  );
}
