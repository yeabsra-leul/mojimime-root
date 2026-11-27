"use client";
import { useMemo, useState } from "react";
import { EMOJI_GROUPS } from "@/lib/emojis";

export function EmojiPicker({ onPick }: { onPick: (e: string) => void }) {
  const [q, setQ] = useState("");
  const groups = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return EMOJI_GROUPS;
    const items = EMOJI_GROUPS.flatMap((g) => g.items).filter((i) => i.k.toLowerCase().includes(s));
    return items.length ? [{ name: `Results for “${q.trim()}”`, items }] : [];
  }, [q]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <input type="search" className="field !min-h-[44px]" placeholder="🔍 Search emojis (lion, pizza, japan…)"
        value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search emojis" enterKeyHint="search" />
      <div className="scroll-chunky min-h-0 flex-1 overflow-y-auto rounded-2xl border-[3px] border-black bg-white p-2">
        {groups.length === 0 && <p className="p-4 text-center font-bold opacity-60">No emoji found 🫥</p>}
        {groups.map((g) => (
          <section key={g.name} className="mb-2">
            <h3 className="sticky top-0 z-[1] -mx-2 mb-1 border-b-[3px] border-black bg-accent px-3 py-0.5 text-sm uppercase tracking-wide">{g.name}</h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1">
              {g.items.map((i) => (
                <button key={g.name + i.e + i.k} type="button" title={i.k.split(" ")[0]} aria-label={i.k}
                  onClick={() => onPick(i.e)}
                  className="emoji aspect-square rounded-xl text-[26px] transition-transform hover:bg-primary/40 active:scale-75 active:bg-primary">
                  {i.e}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
