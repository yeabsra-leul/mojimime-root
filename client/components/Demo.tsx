"use client";
/**
 * PHASE 1 ONLY: drives every screen from mocked state.
 * Replaced by the Socket.IO-backed app in Phase 2.
 */
import { useEffect, useMemo, useState } from "react";
import { maskPhrase, type ChatMessage, type Clue, type Settings, wordLengths } from "@shared/types";
import { Home } from "@/screens/Home";
import { Lobby } from "@/screens/Lobby";
import { Game } from "@/screens/Game";
import { Final } from "@/screens/Final";
import { fireConfetti } from "@/components/ui";
import { ME, mockCategory, mockChat, mockClues, mockPhrase, mockPlayers, mockRevealOrder, mockTurn, mockSettings } from "@/lib/mock";

type Screen = "home" | "lobby" | "lobby-guest" | "guesser" | "describer" | "turnEnd" | "final";
const SCREENS: { id: Screen; label: string }[] = [
  { id: "home", label: "1 Home" }, { id: "lobby", label: "2 Lobby (host)" }, { id: "lobby-guest", label: "2 Lobby (guest)" },
  { id: "guesser", label: "3 Guesser" }, { id: "describer", label: "4 Describer" },
  { id: "turnEnd", label: "5 Turn end" }, { id: "final", label: "6 Final" },
];
const TOTAL = 60;

export function Demo() {
  const [screen, setScreen] = useState<Screen>("home");
  const [settings, setSettings] = useState<Settings>(mockSettings);
  const [secs, setSecs] = useState(42);
  const [clues, setClues] = useState<Clue[]>(mockClues);
  const [chat, setChat] = useState<ChatMessage[]>(mockChat);
  const [me, setMe] = useState(mockPlayers);
  const [turnEndIn, setTurnEndIn] = useState(6);

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("screen") as Screen | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Phase 1 dev deep-link
    if (q && SCREENS.some((x) => x.id === q)) setScreen(q);
  }, []);

  const inGame = screen === "guesser" || screen === "describer";
  const onBreak = screen === "turnEnd";
  useEffect(() => {
    if (!inGame) return;
    const t = setInterval(() => setSecs((s) => (s <= 0 ? TOTAL : s - 1)), 1000);
    return () => clearInterval(t);
  }, [inGame]);
  useEffect(() => {
    if (screen !== "turnEnd") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Phase 1 mock countdown
    setTurnEndIn(6);
    const t = setInterval(() => setTurnEndIn((n) => (n <= 1 ? 6 : n - 1)), 1000);
    return () => clearInterval(t);
  }, [screen]);

  const players = useMemo(() => {
    const isGuest = screen === "lobby-guest";
    return me.map((p) => ({ ...p, isHost: isGuest ? p.id === "mia" : p.id === ME }));
  }, [me, screen]);

  // letters revealed at 30s and 15s
  const revealed = mockRevealOrder.slice(0, (secs <= 30 ? 1 : 0) + (secs <= 15 ? 1 : 0));
  const masked = maskPhrase(mockPhrase, revealed);

  const solved = inGame && screen === "guesser" && !!me.find((p) => p.id === ME)?.hasGuessed;

  const onGuess = (text: string) => {
    const id = `g${Date.now()}`;
    if (solved) setChat((c) => [...c, { id, kind: "guess", playerId: ME, text, guessedOnly: true }]);
    else if (text.toLowerCase().replace(/^the /, "") === mockPhrase.toLowerCase().replace(/^the /, "")) {
      fireConfetti();
      setMe((ps) => ps.map((p) => (p.id === ME ? { ...p, hasGuessed: true, score: p.score + 200 } : p)));
      setChat((c) => [...c, { id, kind: "system", text: "You guessed the phrase! 🎉" }]);
    } else setChat((c) => [...c, { id, kind: "guess", playerId: ME, text }]);
  };
  const onSendClue = (emojis: string) => setClues((c) => [...c, { id: `c${Date.now()}`, emojis }]);
  const guessRole = screen === "describer" ? "describer" : "guesser";

  return (
    <>
      {screen === "home" && <Home online={12} onPlay={() => setScreen("lobby")} onCreate={() => setScreen("lobby")} onJoin={() => setScreen("lobby-guest")} />}
      {(screen === "lobby" || screen === "lobby-guest") && (
        <Lobby code="K7QP" players={players} meId={ME} settings={settings} languages={[{ id: "en", label: "English" }]} isPublic={false} minPlayers={2} startsIn={null} startCountdownSeconds={5} onSettings={setSettings}
          onStart={() => setScreen("guesser")} onLeave={() => setScreen("home")} />
      )}
      {(inGame || onBreak) && (
        <Game role={guessRole} players={players.map((p) => (screen === "describer" ? { ...p, hasGuessed: p.id === "pixel" || p.id === "luna" } : p))}
          meId={ME} describerId={screen === "describer" ? ME : "mia"} phrase={screen === "describer" || solved ? mockPhrase : undefined}
          wordLengths={wordLengths(mockPhrase)}
          masked={screen === "describer" || solved ? maskPhrase(mockPhrase, [...mockPhrase].map((_, i) => i)) : masked} lang="en"
          category={mockCategory} secondsLeft={secs} totalSeconds={TOTAL} roundNo={1} rounds={3} turnNo={3} turnsInRound={4} upNext={onBreak ? "turn" : null}
          clues={clues} chat={chat} closeIds={new Set<string>()} onGuess={onGuess} onSendClue={onSendClue}
          myPoints={me.find((p) => p.id === ME)?.hasGuessed ? 200 : null} result={onBreak ? mockTurn : null}
          nextIn={turnEndIn} isHost onSkip={() => setScreen("guesser")} onLeave={() => setScreen("home")} />
      )}
      {screen === "final" && <Final players={players} meId={ME} isHost nextGameIn={null} onAgain={() => setScreen("lobby")} onLeave={() => setScreen("home")} />}

      <DevBar screen={screen} setScreen={setScreen} />
    </>
  );
}

function DevBar({ screen, setScreen }: { screen: Screen; setScreen: (s: Screen) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="fixed right-1 top-1 z-50 flex max-w-[60vw] flex-col items-end gap-1 text-xs" data-dev-bar>
      <button onClick={() => setOpen(!open)} className="rounded-full border-2 border-black bg-white px-2 py-0.5 font-bold shadow-[2px_2px_0_#000]">
        🛠 Phase 1 {open ? "▴" : "▾"}
      </button>
      {open && (
        <div className="flex flex-col gap-1 rounded-xl border-2 border-black bg-white/95 p-1.5 shadow-[3px_3px_0_#000]">
          {SCREENS.map((s) => (
            <button key={s.id} onClick={() => { setScreen(s.id); setOpen(false); }}
              className={`rounded-lg border-2 border-black px-2 py-0.5 text-left font-bold ${screen === s.id ? "bg-primary" : "bg-white"}`}>{s.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}
