"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { Ack, ClientToServerEvents, RoomView, ServerToClientEvents } from "@shared/events";
import type { Settings } from "@shared/types";

type S = Socket<ServerToClientEvents, ClientToServerEvents>;
const KEY = "mojimime.session";

interface Session { code: string; token: string }
const load = (): Session | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } };
const save = (s: Session | null) => {
  try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* storage blocked */ }
};

/** Server URL comes from NEXT_PUBLIC_SERVER_URL (inlined at build time). Dev falls back to :4000 on this host. */
export function serverUrl(): string | null {
  const env = process.env.NEXT_PUBLIC_SERVER_URL;
  if (env) return env;
  if (process.env.NODE_ENV !== "production") return `${location.protocol}//${location.hostname}:4000`;
  return null;
}

export function useRoom() {
  const sock = useRef<S | null>(null);
  const [view, setView] = useState<RoomView | null>(null);
  const [closeIds, setCloseIds] = useState<ReadonlySet<string>>(new Set()); // my guesses the server called close
  const [connected, setConnected] = useState(false);
  const [online, setOnline] = useState<number | null>(null); // players in public games
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [skew, setSkew] = useState(0); // serverNow - clientNow
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((m: string, ms = 2500) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), ms);
  }, []);

  useEffect(() => {
    const url = serverUrl();
    if (!url) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time config error
      setError("This build has no server configured (NEXT_PUBLIC_SERVER_URL is missing).");
      return;
    }
    const s: S = io(url, { transports: ["websocket", "polling"] });
    sock.current = s;
    s.on("connect", () => {
      setConnected(true);
      // refresh / reconnect: reclaim our seat with the secret token
      const sess = load();
      if (sess) {
        s.emit("room:join", { code: sess.code, token: sess.token, name: "", avatar: "" }, (r) => {
          if (!r.ok) {
            save(null); setView(null);
            if (r.error === "Room not found") setError("Your room is gone. The server may have restarted. Start a new one!");
          }
        });
      }
    });
    s.on("disconnect", () => setConnected(false));
    s.on("room:state", (v) => {
      setSkew(v.serverNow - Date.now());
      setView(v);
    });
    s.on("public:online", setOnline);
    s.on("guess:close", ({ messageId }) => setCloseIds((ids) => new Set(ids).add(messageId)));
    s.on("server:restarting", (m) => showToast(m, 8000));
    s.on("room:closed", (reason) => { save(null); setView(null); setError(reason); });

    // Mobile browsers freeze background tabs and socket.io's retry backoff keeps growing.
    // The moment the tab is visible (or the network returns) reconnect right away; the
    // "connect" handler above then reclaims our seat with the stored token.
    const wake = () => {
      if (document.visibilityState === "visible" && !s.connected) { s.disconnect(); s.connect(); }
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    window.addEventListener("pageshow", wake);
    if (process.env.NODE_ENV !== "production") (window as unknown as { __mojiSocket?: S }).__mojiSocket = s; // test hook

    return () => {
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("pageshow", wake);
      s.disconnect(); sock.current = null;
    };
  }, [showToast]);

  const enter = useCallback((r: Ack<{ token: string; code: string }>) => {
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setError(null);
    save({ code: r.code, token: r.token });
  }, []);

  const create = (name: string, avatar: string) => {
    setBusy(true); setError(null);
    sock.current?.emit("room:create", { name, avatar }, (r) => enter(r));
  };
  const play = (name: string, avatar: string) => {
    setBusy(true); setError(null);
    sock.current?.emit("room:play", { name, avatar }, (r) => enter(r));
  };
  const join = (code: string, name: string, avatar: string) => {
    setBusy(true); setError(null);
    sock.current?.emit("room:join", { code, name, avatar }, (r) => enter(r));
  };
  const leave = () => { sock.current?.emit("room:leave"); save(null); setView(null); };

  return {
    view, closeIds, connected, online, busy, error, skew, toast, play, create, join, leave,
    settings: (s: Settings) => sock.current?.emit("room:settings", s),
    start: () => sock.current?.emit("game:start"),
    again: () => sock.current?.emit("game:again"),
    choose: (i: number) => sock.current?.emit("phrase:choose", i),
    nextRound: () => sock.current?.emit("round:next"),
    guess: (t: string) => sock.current?.emit("guess:send", t),
    clue: (e: string) => sock.current?.emit("clue:send", e, (r) => { if (!r.ok) showToast(r.error); }),
  };
}

/** Seconds until `deadline` (server epoch ms), corrected for clock skew; re-renders ~4x/s. */
export function useCountdown(deadline: number | null, skew: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  return deadline ? Math.max(0, Math.ceil((deadline - (now + skew)) / 1000)) : 0;
}
