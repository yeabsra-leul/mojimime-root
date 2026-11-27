"use client";
import { motion } from "framer-motion";

const COLORS = ["#FFD23F", "#FF8FD8", "#5BE37D", "#FF5C5C", "#FFF8E7", "#FFD23F", "#FF8FD8", "#5BE37D"];
const TILTS = [-6, 4, -3, 5, -4, 3, -5, 4];

export function Mascot({ size = 96 }: { size?: number }) {
  return (
    <motion.svg
      viewBox="0 0 120 130" width={size} height={size * (130 / 120)} role="img" aria-label="Mime mascot"
      initial={{ y: -40, rotate: -12, opacity: 0 }}
      animate={{ y: 0, rotate: [-4, 3, -4], opacity: 1 }}
      transition={{ y: { type: "spring", stiffness: 300, damping: 12 }, opacity: { duration: 0.2 },
        rotate: { duration: 3.2, repeat: Infinity, ease: "easeInOut" } }}
      style={{ overflow: "visible" }}
    >
      <defs>
        <clipPath id="shirt"><path d="M14 128 Q16 92 60 88 Q104 92 106 128 Z" /></clipPath>
      </defs>
      {/* striped shirt */}
      <g clipPath="url(#shirt)">
        <rect x="0" y="80" width="120" height="50" fill="#fff" />
        {[88, 98, 108, 118].map((y) => <rect key={y} x="0" y={y} width="120" height="5" fill="#000" />)}
      </g>
      <path d="M14 128 Q16 92 60 88 Q104 92 106 128" fill="none" stroke="#000" strokeWidth="3.5" strokeLinejoin="round" />
      {/* neckerchief */}
      <path d="M44 88 L60 104 L76 88 Z" fill="#FF5C5C" stroke="#000" strokeWidth="3" strokeLinejoin="round" />
      {/* face */}
      <ellipse cx="60" cy="58" rx="38" ry="34" fill="#fff" stroke="#000" strokeWidth="3.5" />
      {/* beret */}
      <path d="M18 42 Q22 12 62 12 Q102 12 100 40 Q96 30 60 30 Q28 30 18 42 Z" fill="#2B2B2B" stroke="#000" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M60 12 q2-9 8-8" stroke="#000" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      {/* eyes */}
      <ellipse cx="46" cy="58" rx="4.2" ry="6" fill="#000" />
      <ellipse cx="74" cy="58" rx="4.2" ry="6" fill="#000" />
      <circle cx="47.4" cy="55.5" r="1.5" fill="#fff" />
      <circle cx="75.4" cy="55.5" r="1.5" fill="#fff" />
      {/* brows */}
      <path d="M38 46 Q46 40 53 45" stroke="#000" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M67 45 Q74 40 82 46" stroke="#000" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* cheeks + smile */}
      <circle cx="36" cy="70" r="6" fill="#FF8FD8" opacity=".85" />
      <circle cx="84" cy="70" r="6" fill="#FF8FD8" opacity=".85" />
      <path d="M50 74 Q60 86 70 74" stroke="#000" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      {/* tiny tear-mime mark */}
      <path d="M33 60 q-2 6 0 8" stroke="#4F7CFF" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </motion.svg>
  );
}

export function Wordmark({ size = 56 }: { size?: number }) {
  return (
    <h1 className="flex select-none" aria-label="Mojimime" style={{ fontSize: size, lineHeight: 1 }}>
      {"Mojimime".split("").map((c, i) => (
        <motion.span
          key={i} className="logo-letter" style={{ color: COLORS[i] }} aria-hidden
          initial={{ y: -90, opacity: 0, rotate: 0 }}
          animate={{ y: [0, 0], opacity: 1, rotate: TILTS[i] }}
          transition={{ type: "spring", stiffness: 420, damping: 10, delay: 0.08 * i }}
          whileHover={{ y: -8, rotate: TILTS[i] * -1.5 }}
        >
          {c}
        </motion.span>
      ))}
    </h1>
  );
}

export function Logo({ size = 56, showMascot = true }: { size?: number; showMascot?: boolean }) {
  return (
    <div className="flex items-end justify-center gap-2">
      {showMascot && <Mascot size={size * 1.35} />}
      <div className="pb-1"><Wordmark size={size} /></div>
    </div>
  );
}
