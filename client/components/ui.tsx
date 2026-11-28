"use client";
import { animate, motion, type HTMLMotionProps } from "framer-motion";
import confetti from "canvas-confetti";
import { useEffect, useRef, useState } from "react";

export const spring = { type: "spring", stiffness: 380, damping: 18, mass: 0.8 } as const;

export function Card({
  tilt = 0, delay = 0, className = "", children, ...rest
}: { tilt?: number; delay?: number } & HTMLMotionProps<"div">) {
  return (
    <motion.div
      className={`card ${className}`}
      initial={{ scale: 0.7, opacity: 0, rotate: tilt * 4 }}
      animate={{ scale: 1, opacity: 1, rotate: tilt }}
      transition={{ ...spring, delay }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function Avatar({
  emoji, color, size = 48, dim = false, className = "",
}: { emoji: string; color: string; size?: number; dim?: boolean; className?: string }) {
  return (
    <span
      className={`emoji inline-flex shrink-0 items-center justify-center rounded-full border-[3px] border-black select-none ${className}`}
      style={{
        width: size, height: size, background: color, fontSize: size * 0.58,
        boxShadow: size >= 56 ? "3px 3px 0 #000" : "2px 2px 0 #000",
        opacity: dim ? 0.45 : 1, filter: dim ? "grayscale(.8)" : undefined,
      }}
      aria-hidden
    >
      {emoji}
    </span>
  );
}

export function CountUp({ to, from = 0, duration = 1.1, prefix = "" }: { to: number; from?: number; duration?: number; prefix?: string }) {
  const [n, setN] = useState(from);
  useEffect(() => {
    const c = animate(from, to, { duration, ease: "easeOut", onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [to, from, duration]);
  return <span className="tabular-nums">{prefix}{n}</span>;
}

export function Segmented<T extends string | number>({
  value, options, onChange, disabled, label,
}: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-2">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)} type="button" role="radio" aria-checked={on} disabled={disabled}
            onClick={() => onChange(o.value)}
            className={`btn btn-sm flex-1 ${on ? "" : "btn-paper"}`}
            style={on ? undefined : { boxShadow: "2px 2px 0 #000" }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function fireConfetti(origin: { x: number; y: number } = { x: 0.5, y: 0.6 }) {
  const colors = ["#FFD23F", "#5BE37D", "#FF5C5C", "#FF8FD8", "#FFF8E7", "#4F7CFF"];
  confetti({ particleCount: 90, spread: 80, startVelocity: 42, origin, colors, ticks: 140, scalar: 1.1 });
  confetti({ particleCount: 40, spread: 120, startVelocity: 25, origin, colors, shapes: ["circle"], ticks: 120 });
}

/** Keeps --app-h equal to the *visual* viewport so bottom inputs sit above the on-screen keyboard. */
export function useVisualViewportHeight() {
  useEffect(() => {
    const vv = window.visualViewport;
    const set = () => {
      document.documentElement.style.setProperty("--app-h", `${vv ? vv.height : window.innerHeight}px`);
      // iOS scrolls the page when keyboard opens; pin it back.
      if (vv && vv.offsetTop > 0) window.scrollTo(0, 0);
    };
    set();
    vv?.addEventListener("resize", set);
    vv?.addEventListener("scroll", set);
    window.addEventListener("resize", set);
    return () => {
      vv?.removeEventListener("resize", set);
      vv?.removeEventListener("scroll", set);
      window.removeEventListener("resize", set);
      document.documentElement.style.removeProperty("--app-h");
    };
  }, []);
}

/** "Round 2/3", then smaller "Turn 3/4": where the game is. Stacked on phones, where side by side doesn't fit. */
export function RoundChip({ roundNo, rounds, turnNo, turnsInRound }: { roundNo: number; rounds: number; turnNo: number; turnsInRound: number }) {
  return (
    <span className="chip !flex-col !gap-0 whitespace-nowrap !rounded-2xl !bg-white !py-0 text-sm leading-tight sm:!flex-row sm:!items-baseline sm:!gap-1.5">
      <span>Round {roundNo}/{rounds}</span>
      <span className="text-xs opacity-60">Turn {turnNo}/{turnsInRound}</span>
    </span>
  );
}

/** Lives in the top-left of every in-room screen, far from the guess and clue controls. */
export function LeaveButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="btn btn-sm btn-paper inline-flex shrink-0 items-center gap-1 !px-2.5" style={{ boxShadow: "2px 2px 0 #000" }} onClick={onClick}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
      Leave
    </button>
  );
}

export function LeaveConfirm({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onStay(); }} aria-labelledby="leave-title"
      className="card m-auto w-[min(90vw,22rem)] p-4 text-center text-black backdrop:bg-black/60">
      <h2 id="leave-title" className="text-3xl">Leave game?</h2>
      <p className="mb-4 mt-1 font-bold">Your score will be lost.</p>
      {/* Stay comes first so it gets focus */}
      <div className="flex gap-3">
        <button type="button" className="btn btn-success flex-1" onClick={onStay}>Stay</button>
        <button type="button" className="btn btn-danger flex-1" onClick={onLeave}>Leave game</button>
      </div>
    </dialog>
  );
}

export function AdSlot({ size = "300×250", className = "" }: { size?: string; className?: string }) {
  return (
    <div
      data-ad-slot
      className={`flex min-h-[90px] flex-col items-center justify-center rounded-2xl border-[3px] border-dashed border-black bg-white/60 p-3 text-center ${className}`}
    >
      <span className="chip !bg-primary text-xs uppercase tracking-wider">Ad slot · empty</span>
      <span className="mt-1 text-sm font-bold opacity-60">{size} — placeholder only</span>
    </div>
  );
}
