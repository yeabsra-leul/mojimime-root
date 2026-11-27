"use client";
import { useEffect, useState } from "react";
import { CATEGORIES } from "@shared/types";
import { Home } from "@/screens/Home";
import { Lobby } from "@/screens/Lobby";
import { Choosing } from "@/screens/Choosing";
import { Game } from "@/screens/Game";
import { RoundEnd } from "@/screens/RoundEnd";
import { Final } from "@/screens/Final";
import { fireConfetti } from "@/components/ui";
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

  const me = view?.players.find((p) => p.id === view.meId);
  const hasGuessed = !!me?.hasGuessed;
  useEffect(() => { if (hasGuessed) fireConfetti(); }, [hasGuessed]);

  if (!view) {
    return (
      <>
        <Home key={invite} initialCode={invite} busy={r.busy || !r.connected} error={r.error ?? (r.connected ? null : "Connecting to server…")}
          onCreate={r.create} onJoin={r.join} />
      </>
    );
  }

  const isHost = !!me?.isHost;
  const describer = view.players.find((p) => p.id === view.describerId);

  const body = ((): React.ReactNode => {
  switch (view.phase) {
    case "lobby":
      return <Lobby code={view.code} players={view.players} meId={view.meId} settings={view.settings}
        onSettings={r.settings} onStart={r.start} onLeave={r.leave} />;
    case "choosing":
      return <Choosing choices={view.choices} describer={describer} secondsLeft={secs} roundNo={view.roundNo}
        totalRounds={view.totalRounds} onChoose={r.choose} />;
    case "round": {
      const cat = CATEGORIES.find((c) => c.id === view.category);
      return <Game role={view.meId === view.describerId ? "describer" : "guesser"} players={view.players} meId={view.meId}
        describerId={view.describerId ?? ""} phrase={view.phrase ?? undefined} masked={view.masked ?? []}
        category={{ label: cat?.label ?? "", icon: cat?.icon ?? "" }} secondsLeft={secs} totalSeconds={view.totalSeconds}
        roundNo={view.roundNo} totalRounds={view.totalRounds} clues={view.clues} chat={view.chat}
        onGuess={r.guess} onSendClue={r.clue} />;
    }
    case "roundEnd":
      return view.result && <RoundEnd result={view.result} players={view.players} meId={view.meId} nextIn={secs}
        roundNo={view.roundNo} totalRounds={view.totalRounds} isHost={isHost} onNext={r.nextRound} />;
    case "final":
      return <Final players={view.players} meId={view.meId} isHost={isHost} onAgain={r.again} onLeave={r.leave} />;
  }
  })();

  return (
    <>
      {body}
      {!r.connected && (
        <div role="status" className="fixed inset-x-0 top-0 z-50 border-b-[3px] border-black bg-danger py-1.5 text-center font-display">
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
