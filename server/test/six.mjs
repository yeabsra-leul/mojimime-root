// Full 6-player game, 1 cycle = 6 rounds, on a server at :4000 with default timers. ~60s.
import { mk, emit, wait, ok, until } from "./lib.mjs";
const NAMES = ["Ann", "Bob", "Cy", "Dee", "Eli", "Fay"];
const socks = NAMES.map(() => mk(4000));
const r = await emit(socks[0], "room:create", { name: NAMES[0], avatar: "😎" });
const tokens = [r.token];
for (let i = 1; i < 6; i++) tokens.push((await emit(socks[i], "room:join", { code: r.code, name: NAMES[i], avatar: "🐱" })).token);
await wait(300);
const host = socks[0];
ok(host.view.players.length === 6 && new Set(host.view.players.map(p => p.color)).size === 6, "6 players joined with distinct colours");
host.emit("room:settings", { cycles: 1, roundSeconds: 45, categories: ["movies", "songs", "countries", "food", "animals"] });
await wait(150);
host.emit("game:start"); await wait(300);
ok(host.view.phase === "choosing" && host.view.totalRounds === 6, "game started: 6 rounds (6 players x 1 cycle)");

const describers = []; const phrases = []; const ledger = new Map(); // playerId -> expected total
let sock = (id) => socks.find(s => s.view?.meId === id);
const score = (s, id) => s.view.players.find(p => p.id === id).score;
const sumScores = (s) => s.view.players.reduce((a, p) => a + p.score, 0);
const wrong = ["banana", "xyz", "no idea", "maybe", "pizza?"];

for (let round = 1; round <= 6; round++) {
  await until(() => host.view.phase === "choosing" && host.view.roundNo === round, 12000);
  const d = socks.find(s => s.view.meId === s.view.describerId); const gs = socks.filter(s => s !== d);
  describers.push(d.view.meId);
  ok(host.view.roundNo === round && d.view.choices?.length === 3 && gs.every(g => g.view.choices === null), `R${round}: ${NAMES[socks.indexOf(d)]} describes; only they see choices`);
  const idx = round % 3; const phrase = d.view.choices[idx].phrase; phrases.push(phrase);
  d.emit("phrase:choose", idx); await until(() => gs.every(g => g.view.phase === "round"), 3000);
  ok(gs.every(g => g.view.phrase === null && !JSON.stringify(g.view).includes(phrase)), `R${round}: none of the 5 guessers' payloads contain the phrase`);
  ok((await emit(d, "clue:send", "🎬🍿")).ok, `R${round}: clue sent`);
  const before = sumScores(host);
  const t0 = Date.now();

  if (round === 2) {
    // one guesser drops mid-round, the other four finish; the dropped one returns afterwards
    const dropIdx = socks.indexOf(gs[4]); gs[4].disconnect(); await wait(300);
    for (const g of gs.slice(0, 4)) { g.emit("guess:send", wrong[0]); await wait(120); g.emit("guess:send", phrase); await wait(250); }
    await until(() => host.view.phase === "roundEnd", 3000);
    ok(host.view.phase === "roundEnd", `R${round}: round ends once all 4 *connected* guessers are right`);
    const back = mk(4000); await emit(back, "room:join", { code: r.code, token: tokens[dropIdx], name: "", avatar: "" }); socks[dropIdx] = back; await wait(300);
    ok(back.view.phase === "roundEnd" && back.view.meId === gs[4].view.meId, `R${round}: dropped player rejoins at round end, same seat`);
  } else if (round === 4) {
    // 3 of 5 guess, then the clock runs out (real 45s)
    for (const g of gs.slice(0, 3)) { g.emit("guess:send", phrase); await wait(400); }
    ok(host.view.phase === "round", `R${round}: 3 of 5 guessed, round continues`);
    await until(() => host.view.phase === "roundEnd", 50000, 200);
    const el = (Date.now() - t0) / 1000;
    ok(host.view.phase === "roundEnd" && el > 44 && el < 47.5, `R${round}: partial round timed out at ${el.toFixed(1)}s`);
    const gd = host.view.result.deltas; const missed = gd.filter(x => x.role === "guesser" && !x.guessed);
    ok(missed.length === 2 && missed.every(m => m.points === 0), `R${round}: the 2 non-guessers got 0`);
  } else {
    // everyone guesses, in order, with a delay: earlier = more points
    for (const g of gs) { g.emit("guess:send", wrong[round % 5]); await wait(100); g.emit("guess:send", phrase.toLowerCase()); await wait(900); }
    await until(() => host.view.phase === "roundEnd", 3000);
    ok(host.view.phase === "roundEnd", `R${round}: all 5 guessed -> round ended early`);
    const pts = gs.map(g => host.view.result.deltas.find(x => x.playerId === g.view.meId).points);
    ok(pts.every((p, i) => i === 0 || p < pts[i - 1]), `R${round}: faster guess = more points (${pts.join(" > ")})`);
  }
  // result consistency
  const res = host.view.result; const deltaSum = res.deltas.reduce((a, x) => a + x.points, 0);
  ok(res.phrase === phrase && sumScores(host) - before === deltaSum, `R${round}: reveal correct, scoreboard moved by exactly the deltas (+${deltaSum})`);
  const dd = res.deltas.find(x => x.role === "describer"); const nCorrect = res.deltas.filter(x => x.guessed).length;
  ok(dd.points === 75 * nCorrect, `R${round}: describer earned 75 x ${nCorrect} = ${dd.points}`);
  ok(socks.every(s => s.view.phase === "roundEnd" && s.view.result.phrase === phrase), `R${round}: all 6 clients show the same round-end`);
  if (round < 6) host.emit("round:next"); else host.emit("round:next");
  await wait(400);
}
await until(() => host.view.phase === "final", 3000);
ok(socks.every(s => s.view.phase === "final"), "all 6 clients reached the final screen");
ok(new Set(describers).size === 6, "every player described exactly once");
ok(new Set(phrases).size === 6, "no phrase repeated");
const ranked = [...host.view.players].sort((a, b) => b.score - a.score);
console.log("podium:", ranked.map((p, i) => `${i + 1}. ${p.name} ${p.score}`).join("  "));
ok(ranked.every((p, i) => i === 0 || p.score <= ranked[i - 1].score) && ranked[0].score > 0, "ranking sorted, winner has points");
ok(socks.every(s => JSON.stringify(s.view.players.map(p => [p.id, p.score])) === JSON.stringify(host.view.players.map(p => [p.id, p.score]))), "all clients agree on final scores");
ok(socks.every(s => s.view.players.length === 6 && s.view.players.every(p => p.connected)), "all 6 still present and connected");
socks[1].emit("game:again"); await wait(200); ok(host.view.phase === "final", "non-host can't restart");
host.emit("game:again"); await wait(300);
ok(socks.every(s => s.view.phase === "lobby" && s.view.players.every(p => p.score === 0)), "Play again: all 6 back in lobby, scores 0");
process.exit(process.exitCode ?? 0);
