"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { isBannedEmoji } from "@shared/ban";
import { EMOJI_TABS, addRecent, loadEmojiData, readRecent, searchEmojis, type EmojiData, type EmojiEntry, type EmojiTabId } from "@/lib/emoji-data";

type Tab = "recent" | EmojiTabId;
const TABS = [{ id: "recent", icon: "🕘", label: "Recent" }, ...EMOJI_TABS] as const;
/** Buttons added per step, so even the biggest tab never renders all at once. */
const CHUNK = 96;

const NONE: string[] = [];

export function EmojiPicker({ onPick, banned = NONE }: { onPick: (e: string) => void; banned?: string[] }) {
  const [data, setData] = useState<EmojiData | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("smileys");
  // Snapshot taken when the Recent tab opens, so buttons don't move under your finger while picking.
  const [recent, setRecent] = useState<string[]>([]);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    loadEmojiData().then(
      (d) => {
        if (!live) return;
        const r = readRecent();
        setRecent(r);
        if (r.length) setTab("recent");
        setData(d);
      },
      () => { if (live) setFailed(true); },
    );
    return () => { live = false; };
  }, [attempt]);

  const byEmoji = useMemo(() => new Map(data ? Object.values(data).flat().map((x) => [x[0], x]) : []), [data]);
  const query = q.trim();
  const items = useMemo<EmojiEntry[]>(() => {
    if (!data) return [];
    if (query) return searchEmojis(data, query);
    if (tab === "recent") return recent.map((e) => byEmoji.get(e)).filter((x) => x !== undefined);
    return data[tab];
  }, [data, query, tab, recent, byEmoji]);

  const openTab = (t: Tab) => {
    if (t === "recent") setRecent(readRecent());
    setTab(t);
    setQ("");
  };
  const pick = (e: string) => {
    addRecent(e);
    onPick(e);
    if (!query) return;
    // picked from a search: empty the field, ready for the next word
    setQ("");
    setRecent(readRecent());
    // not on touch screens, where focusing would pop the keyboard back over the grid
    if (matchMedia("(pointer: fine)").matches) search.current?.focus();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <input ref={search} type="search" className="field !min-h-[40px] shrink-0 !py-1" placeholder="🔍 Search emojis (lion, pizza, japan…)"
        value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search emojis" enterKeyHint="search" />
      {banned.length > 0 && (
        <p className="-my-1 shrink-0 text-center text-xs font-bold max-lg:[@media(max-height:719px)]:hidden" role="note">
          🚫 This phrase’s own emoji is blocked <span className="emoji">{banned.join(" ")}</span>
        </p>
      )}
      <div className="scroll-none flex shrink-0 gap-1 overflow-x-auto" role="tablist" aria-label="Emoji categories">
        {TABS.map((t) => {
          const on = !query && tab === t.id;
          return (
            <button key={t.id} type="button" role="tab" aria-selected={on} aria-label={t.label} title={t.label}
              onClick={() => openTab(t.id)}
              className={`emoji h-9 min-w-9 flex-1 rounded-xl border-[3px] border-black text-lg ${on ? "bg-primary" : "bg-white"}`}>
              {t.icon}
            </button>
          );
        })}
      </div>
      <div className="flex min-h-[52px] flex-1 flex-col overflow-hidden rounded-2xl border-[3px] border-black bg-white">
        {!data ? (
          failed ? (
            <button type="button" className="m-auto p-2 font-bold underline" onClick={() => { setFailed(false); setAttempt((n) => n + 1); }}>
              Couldn’t load emojis. Tap to retry
            </button>
          ) : <p className="m-auto p-2 font-bold opacity-60" role="status">Loading emojis… ⏳</p>
        ) : items.length === 0 ? (
          <p className="m-auto p-2 text-center font-bold opacity-60">
            {query ? "No emoji found 🫥" : "Emojis you pick show up here ✨"}
          </p>
        ) : (
          // the key resets scroll position and chunk count when the list changes
          <Grid key={query ? `q:${query}` : tab} items={items} banned={banned} onPick={pick} />
        )}
      </div>
    </div>
  );
}

function Grid({ items, banned, onPick }: { items: EmojiEntry[]; banned: string[]; onPick: (e: string) => void }) {
  const [count, setCount] = useState(CHUNK);
  const scroller = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const more = count < items.length;

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    // re-created after each chunk, so it fires again if the end is still in range
    const io = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setCount((c) => c + CHUNK); },
      { root: scroller.current, rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [count, more]);

  return (
    <div ref={scroller} className="scroll-chunky min-h-0 flex-1 overflow-y-auto p-1">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1">
        {items.slice(0, count).map(([e, name]) => {
          const blocked = isBannedEmoji(e, banned);
          const label = blocked ? `${name} (blocked for this phrase)` : name;
          return (
            <button key={e} type="button" title={label} aria-label={label} disabled={blocked} onClick={() => onPick(e)}
              className={`emoji aspect-square rounded-xl text-[26px] transition-transform ${blocked ? "cursor-not-allowed bg-black/10 opacity-30 grayscale" : "hover:bg-primary/40 active:scale-75 active:bg-primary"}`}>
              {e}
            </button>
          );
        })}
      </div>
      {more && <div ref={sentinel} className="h-px" />}
    </div>
  );
}
