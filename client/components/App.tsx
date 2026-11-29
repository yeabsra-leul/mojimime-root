"use client";
import { useEffect, useState } from "react";
import { CATEGORIES, maskPhrase } from "@shared/types";
import { Home } from "@/screens/Home";
import { Lobby } from "@/screens/Lobby";
import { Choosing } from "@/screens/Choosing";
import { Game } from "@/screens/Game";
import { Final } from "@/screens/Final";
import { LeaveConfirm, fireConfetti } from "@/components/ui";
import { useCountdown, useRoom } from "@/lib/useRoom";

export function App() {
  const r = useRoom();
  const { view } = r;
  const secs = useCountdown(view?.deadline ?? null, r.skew);
  const [invite, setInvite] = useState("");
  useEffect(() => {
    const c = new URLSearchParams(location.search).get("room");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read invite code from URL once on mount
    if (c) setInvite(c.toUpperCase().slice(0, 4));
  }, []);

  // leaving a game in progress costs your score, so ask first; elsewhere just go
  const live = view?.phase === "choosing" || view?.phase === "turn" || view?.phase === "turnEnd";
  const [confirming, setConfirming] = useState(false);
  if (confirming && !live) setConfirming(false); // the game ended while we were asking
  const leave = () => { setConfirming(false); setInvite(""); r.leave(); };
  const askLeave = () => (live ? setConfirming(true) : leave());

  const me = view?.players.find((p) => p.id === view.meId);
  const hasGuessed = !!me?.hasGuessed;
  useEffect(() => { if (hasGuessed) fireConfetti(); }, [hasGuessed]);

  if (!view) {
    return (
      <>
        <Home key={invite} initialCode={invite} busy={r.busy || !r.connected} error={r.error ?? (r.connected ? null : "Connecting to server…")}
          online={r.connected ? r.online : null} onPlay={r.play} onCreate={r.create} onJoin={r.join} />
      </>
    );
  }

  const isHost = !!me?.isHost;
  const describer = view.players.find((p) => p.id === view.describerId);

  const body = ((): React.ReactNode => {
  switch (view.phase) {
    case "lobby":
      return <Lobby code={view.code} players={view.players} meId={view.meId} settings={view.settings} languages={view.languages}
        isPublic={view.isPublic} minPlayers={view.minPlayers} startCountdownSeconds={view.startCountdownSeconds}
        // the cap hides a stale first tick that would otherwise read one second high
        startsIn={view.deadline ? Math.min(secs, Math.ceil(view.startCountdownSeconds)) : null}
        onSettings={r.settings} onStart={r.start} onLeave={askLeave} />;
    case "choosing":
      return <Choosing choices={view.choices} lang={view.settings.language} describer={describer} secondsLeft={secs} roundNo={view.roundNo}
        rounds={view.settings.rounds} turnNo={view.turnNo} turnsInRound={view.turnsInRound} onChoose={r.choose} canSkip={!!view.canSkip} onSkip={r.skipChoices} onLeave={askLeave} />;
    // one Game instance covers the live turn and the break after it, so the layout never switches
    case "turn":
    case "turnEnd": {
      const result = view.phase === "turnEnd" ? view.result : null;
      const cat = CATEGORIES.find((c) => c.id === (result?.category ?? view.category));
      const masked = result ? maskPhrase(result.phrase, [...result.phrase].map((_, k) => k)) : view.masked ?? [];
      return <Game role={view.meId === view.describerId ? "describer" : "guesser"} players={view.players} meId={view.meId}
        describerId={view.describerId ?? ""} phrase={view.phrase ?? undefined} banned={view.banned ?? undefined} masked={masked}
        wordLengths={view.wordLengths ?? undefined}
        lang={view.settings.language} wideGlyphs={view.languages.find((l) => l.id === view.settings.language)?.wideGlyphs}
        category={{ label: cat?.label ?? "", icon: cat?.icon ?? "" }} secondsLeft={secs} totalSeconds={view.totalSeconds}
        roundNo={view.roundNo} rounds={view.settings.rounds} turnNo={view.turnNo} turnsInRound={view.turnsInRound} upNext={view.upNext} clues={view.clues} chat={view.chat} closeIds={r.closeIds}
        myPoints={view.myPoints} result={result} nextIn={secs} isHost={isHost} onSkip={r.nextTurn} onLeave={askLeave}
        onGuess={r.guess} onSendClue={r.clue} />;
    }
    case "final":
      return <Final players={view.players} meId={view.meId} isHost={isHost} nextGameIn={view.isPublic ? secs : null}
        onAgain={r.again} onLeave={askLeave} />;
  }
  })();

  return (
    <>
      {body}
      {confirming && live && <LeaveConfirm onStay={() => setConfirming(false)} onLeave={leave} />}
      {!r.connected && (
        <div role="status" className="fixed inset-x-0 bottom-0 z-50 border-t-[3px] border-black bg-danger py-1.5 text-center font-display">
          📡 Connection lost — reconnecting…
        </div>
      )}
      {r.toast && (
        <div role="alert" className="card fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm !bg-danger p-2 text-center font-bold">
          🚫 {r.toast}
        </div>
      )}
    </>
  );
}
