import { mk, emit, wait, ok, until } from "./lib.mjs";
const P = 4001;
async function room(n, names = ["Ann", "Bob", "Cy", "Dee"]) {
  const socks = names.slice(0, n).map(() => mk(P));
  const first = await emit(socks[0], "room:create", { name: names[0], avatar: "😎" });
  const tokens = [first.token];
  for (let i = 1; i < n; i++) tokens.push((await emit(socks[i], "room:join", { code: first.code, name: names[i], avatar: "🐱" })).token);
  await wait(150);
  return { socks, tokens, code: first.code };
}
const me = (s) => s.view.players.find(p => p.id === s.view.meId);
const live = (socks) => socks.filter(s => s.connected);

// ---- a. lobby: refresh inside grace keeps seat; leaving past grace removes ----
{
  const { socks: [a, b, c], tokens, code } = await room(3);
  c.disconnect(); await wait(300);
  ok(a.view.players.length === 3 && !a.view.players.find(p => p.name === "Cy").connected, "lobby: dropped player stays listed (greyed) during grace");
  const c2 = mk(P); const r = await emit(c2, "room:join", { code, token: tokens[2], name: "", avatar: "" }); await wait(200);
  ok(r.ok && a.view.players.find(p => p.name === "Cy").connected && a.view.players.length === 3, "lobby: refresh within grace keeps seat");
  b.disconnect(); await wait(2300);
  ok(a.view.players.length === 2 && !a.view.players.some(p => p.name === "Bob"), "lobby: player gone > grace is removed");
}
// ---- b. host disconnect in lobby passes host ----
{
  const { socks: [a, b, c] } = await room(3);
  a.disconnect(); await wait(2300);
  ok(b.view.players.length === 2 && b.view.players.find(p => p.isHost)?.name === "Bob", "lobby: host drops -> host passes to next player (Bob)");
}
// ---- c. host explicit leave ----
{
  const { socks: [a, b, c] } = await room(3);
  a.emit("room:leave"); await wait(200);
  ok(b.view.players.length === 2 && b.view.players.find(p => p.isHost)?.name === "Bob", "lobby: host clicks Leave -> immediate host handover");
}
// ---- d. in-game host disconnect: host passes, returning host is a normal player ----
{
  const { socks: [a, b, c], tokens, code } = await room(3);
  a.emit("game:start"); await wait(200);
  a.disconnect(); await wait(2200);
  ok(b.view.players.find(p => p.isHost)?.name === "Bob" && b.view.players.some(p => p.name === "Ann"), "game: host dropped -> Bob is host, Ann keeps her seat");
  const a2 = mk(P); await emit(a2, "room:join", { code, token: tokens[0], name: "", avatar: "" }); await wait(200);
  ok(a2.view.phase !== "lobby" && !a2.view.players.find(p => p.id === a2.view.meId).isHost && a2.view.players.find(p => p.id === a2.view.meId).connected, "game: returning ex-host rejoins as normal player");
}
// ---- e. describer disconnects while choosing -> round skipped ----
{
  const { socks, tokens } = await room(3);
  socks[0].emit("game:start"); await wait(200);
  const d = socks.find(s => s.view.meId === s.view.describerId); const others = socks.filter(s => s !== d);
  d.disconnect(); await wait(2300);
  ok(others[0].view.phase === "choosing" && others[0].view.roundNo === 2 && others[0].view.describerId !== d.view?.meId, "choosing: describer dropped -> skipped to round 2 with a new describer");
}
// ---- f. describer disconnects mid-round -> round ends flagged skipped, earned points kept ----
{
  const { socks } = await room(3);
  socks[0].emit("game:start"); await wait(200);
  let d = socks.find(s => s.view.meId === s.view.describerId); const others = socks.filter(s => s !== d);
  const phrase = d.view.choices[0].phrase; d.emit("phrase:choose", 0); await wait(300);
  others[0].emit("guess:send", phrase); await wait(200);
  const earned = others[0].view.players.find(p => p.id === others[0].view.meId).score;
  d.disconnect(); await wait(2300);
  ok(others[1].view.phase === "roundEnd" && others[1].view.result.skipped === true, "mid-round: describer dropped -> round ends, result.skipped");
  ok(others[0].view.players.find(p => p.id === others[0].view.meId).score === earned && earned > 0, "mid-round: points already earned are kept");
}
// ---- g. describer explicit leave mid-round is immediate ----
{
  const { socks } = await room(3);
  socks[0].emit("game:start"); await wait(200);
  const d = socks.find(s => s.view.meId === s.view.describerId); const others = socks.filter(s => s !== d);
  d.emit("phrase:choose", 0); await wait(300);
  d.emit("room:leave"); await wait(250);
  ok(others[0].view.phase === "roundEnd" && others[0].view.result.skipped && others[0].view.players.length === 2, "describer clicks Leave -> immediate skip, removed from scoreboard");
}
// ---- h. mid-game guesser dropout doesn't stall: round ends when the remaining guessers are done ----
{
  const { socks } = await room(3);
  socks[0].emit("game:start"); await wait(200);
  const d = socks.find(s => s.view.meId === s.view.describerId); const [g1, g2] = socks.filter(s => s !== d);
  const phrase = d.view.choices[0].phrase; d.emit("phrase:choose", 0); await wait(300);
  g2.disconnect(); await wait(200);
  g1.emit("guess:send", phrase); await wait(300);
  ok(g1.view.phase === "roundEnd", "guesser dropped: round ends once all *connected* guessers are right");
}
// ---- i. everyone but one leaves mid-game -> podium ----
{
  const { socks } = await room(3);
  socks[0].emit("game:start"); await wait(200);
  socks[1].disconnect(); socks[2].disconnect(); await wait(3300);
  ok(socks[0].view.phase === "final", "only 1 player left in game -> game wraps up to final");
}
// ---- j. cleanup: all players gone -> room deleted after EMPTY_ROOM_MS (3s here); explicit leave of last player is immediate ----
{
  const { socks, code } = await room(2);
  socks[0].disconnect(); socks[1].disconnect(); await wait(1200);
  const probe = mk(P); ok((await emit(probe, "room:join", { code, name: "X", avatar: "😎" })).ok === true, "empty-for-1.2s room still exists (inside 3s window)");
  probe.disconnect();
  await wait(6500);
  const p2 = mk(P); const r = await emit(p2, "room:join", { code, name: "X", avatar: "😎" });
  ok(!r.ok && r.error === "Room not found", "room with no connected players deleted after the empty window");
}
{
  const { socks, code } = await room(2);
  socks[0].emit("room:leave"); socks[1].emit("room:leave"); await wait(300);
  const p = mk(P); const r = await emit(p, "room:join", { code, name: "X", avatar: "😎" });
  ok(!r.ok, "everyone clicked Leave -> room deleted immediately");
}
process.exit(process.exitCode ?? 0);
