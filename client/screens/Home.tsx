"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { AVATAR_EMOJIS, ROOM_CODE_LENGTH } from "@shared/types";
import { Card } from "@/components/ui";
import { Logo } from "@/components/Logo";

const STEPS = [
  { icon: "🎭", title: "Pick a phrase", text: "The describer secretly picks 1 of 3 phrases — movies, songs, countries, food or animals." },
  { icon: "🙊", title: "Emojis only", text: "No words, no letters, no numbers. Just emoji clues, as many as you like." },
  { icon: "⌨️", title: "Guess fast", text: "Everyone else types guesses in chat. Faster guesses score more!" },
  { icon: "🏆", title: "60 seconds", text: "Letters get revealed at 30s and 15s. In each round everyone describes once; a game is 3 rounds by default." },
];

export function Home({ onPlay, onCreate, onJoin, online = null, initialCode = "", busy = false, error = null }: {
  onPlay: (name: string, avatar: string) => void;
  onCreate: (name: string, avatar: string) => void; onJoin: (code: string, name: string, avatar: string) => void;
  online?: number | null; initialCode?: string; busy?: boolean; error?: string | null;
}) {
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState(AVATAR_EMOJIS[0]);
  const [code, setCode] = useState(initialCode);
  const okName = name.trim().length > 0 && !busy;
  const okCode = code.length === ROOM_CODE_LENGTH;
  // arriving from an invite link: joining that room is what they came to do, so it goes first
  const invited = initialCode.length > 0;
  const [showCode, setShowCode] = useState(invited);

  const joinRow = (
    <div className="flex gap-2">
      <input className="field text-center font-display !text-xl uppercase tracking-[0.3em]" value={code}
        placeholder="CODE" maxLength={ROOM_CODE_LENGTH} aria-label="Room code" inputMode="text" autoCapitalize="characters"
        onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
      <button className="btn btn-accent shrink-0" disabled={!okName || !okCode} onClick={() => onJoin(code, name.trim(), avatar)}>
        Join room
      </button>
    </div>
  );

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pb-16 pt-8">
      <Logo size={44} />
      <p className="text-center text-lg font-semibold text-white [text-shadow:2px_2px_0_#000]">
        Describe it with emojis. Guess it with words.
      </p>

      <Card tilt={-1} delay={0.15} className="flex flex-col gap-4 p-4">
        <label className="flex flex-col gap-1.5">
          <span className="font-display text-lg">Your name</span>
          <input className="field" value={name} maxLength={16} placeholder="e.g. Captain Charades"
            onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
        </label>

        <fieldset>
          <legend className="mb-1.5 font-display text-lg">Pick your face</legend>
          <div className="grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Avatar">
            {AVATAR_EMOJIS.map((e) => {
              const on = e === avatar;
              return (
                <motion.button
                  key={e} type="button" role="radio" aria-checked={on} aria-label={`Avatar ${e}`}
                  whileTap={{ scale: 0.85 }} animate={{ scale: on ? 1.12 : 1, rotate: on ? -6 : 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 14 }}
                  onClick={() => setAvatar(e)}
                  className="emoji aspect-square rounded-full border-[3px] border-black text-2xl"
                  style={{ background: on ? "#FFD23F" : "#fff", boxShadow: on ? "3px 3px 0 #000" : "none" }}
                >{e}</motion.button>
              );
            })}
          </div>
        </fieldset>

        {invited && joinRow}

        <div className="flex flex-col gap-3">
          <button className="btn btn-success !text-2xl" disabled={!okName} onClick={() => onPlay(name.trim(), avatar)}>
            ▶ Play
          </button>
          <button className="btn btn-paper" disabled={!okName} onClick={() => onCreate(name.trim(), avatar)}>
            🔒 Create private room
          </button>
        </div>
        {online !== null && (
          <p className="-mt-1 text-center text-sm font-bold" role="status">
            🟢 {online} {online === 1 ? "player" : "players"} online
          </p>
        )}

        {!invited && (
          <>
            <button type="button" className="self-center text-sm font-bold underline" aria-expanded={showCode} onClick={() => setShowCode(!showCode)}>
              Join with code
            </button>
            {showCode && joinRow}
          </>
        )}
        {error && <p role="alert" className="rounded-xl border-[3px] border-black bg-danger px-3 py-1.5 text-center font-bold">{error}</p>}
        {!okName && !busy && <p className="-mt-2 text-center text-sm font-semibold opacity-60">Enter a name to get started</p>}
      </Card>

      <section aria-labelledby="how" className="mt-2">
        <h2 id="how" className="mb-3 text-center text-3xl text-white [text-shadow:3px_3px_0_#000]">How to play</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {STEPS.map((s, i) => (
            <Card key={s.title} tilt={i % 2 ? 1 : -1} delay={0.3 + i * 0.08} className="flex gap-3 p-3">
              <span className="emoji flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-black bg-primary text-2xl"
                style={{ background: ["#FFD23F", "#FF8FD8", "#5BE37D", "#FF5C5C"][i] }}>{s.icon}</span>
              <div>
                <h3 className="text-xl leading-tight">{i + 1}. {s.title}</h3>
                <p className="text-[15px] leading-snug">{s.text}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
