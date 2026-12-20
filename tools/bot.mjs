// Boten: hittar hur få slag en perfekt spelare behöver på varje bana (sökning över vinkel × kraft, några slag djupt).
// Används för att kontrollera att varje bana går att klara och att par är rimligt (par = botens slag + 1, 2–5).
//   node tools/bot.mjs                 alla banor i js/holes.js
//   node tools/bot.mjs m1 m2           bara de här
//   node tools/bot.mjs --dagens 30     dagens hål för 30 dagar framåt (js/daily.js)
import { compile, newBall, runShot, cloneBall, TILE } from '../js/golf.js';

const ANG = 180, POW = [0.12, 0.18, 0.25, 0.32, 0.4, 0.5, 0.6, 0.7, 0.82, 0.92, 1];
// värdet av ett läge: avståndet längs banan (rutor) till hålet
const val = (C, b) => (b.sunk ? -1 : C.dist[Math.floor(b.y / TILE) * C.cols + Math.floor(b.x / TILE)] + Math.hypot(b.x - C.cup.x, b.y - C.cup.y) / TILE * 0.01);
export function solve(hole, { depth = 5, beam = 6, ang = ANG } = {}) {
  const C = compile(hole);
  let front = [{ b: newBall(C), shots: [] }];
  for (let d = 1; d <= depth; d++) {
    const next = [];
    for (const f of front) {
      for (let i = 0; i < ang; i++) {
        const a = (i / ang) * Math.PI * 2;
        for (const p of POW) {
          const b = cloneBall(f.b);
          runShot(C, b, a, p);
          const shots = [...f.shots, [a, p]];
          if (b.sunk) return { strokes: b.strokes, shots, C };
          next.push({ b, shots, v: val(C, b) + (b.strokes - d) * 3 });
        }
      }
    }
    // de bästa lägena, men inte flera nästan likadana
    next.sort((x, y) => x.v - y.v);
    front = [];
    for (const n of next) { if (front.some((f) => Math.hypot(f.b.x - n.b.x, f.b.y - n.b.y) < 10)) continue; front.push(n); if (front.length >= beam) break; }
  }
  return { strokes: null, C };
}

// formkontroll: radbredd 24, höjd ≤ 36, ett S och ett O, mynningarna, hålet fritt från väggar, spinnare på gräs
export function lint(h) {
  const err = [], m = h.map, at = (x, y) => (y < 0 || y >= m.length || x < 0 || x > 23 ? '#' : m[y][x]);
  if (m.length > 36) err.push(`${m.length} rader (högst 36)`);
  m.forEach((r, y) => { if (r.length !== 24) err.push(`rad ${y} är ${r.length} tecken`); const bad = r.replace(/[#.sw=><^vRLTomSO1234ABCDPQXYNEUWk]/g, ''); if (bad) err.push(`rad ${y}: okänt tecken "${bad}"`); });
  const all = m.join('');
  for (const c of 'SO') { const n = all.split(c).length - 1; if (n !== 1) err.push(`${n} st ${c}`); }
  for (const c of '1234') {
    const n = all.split(c).length - 1, pair = { 1: '2', 2: '1', 3: '4', 4: '3' }[c];
    if (n > 1) err.push(`${n} st mynning ${c}`);
    if (n === 1 && !all.includes(pair)) err.push(`mynning ${c} saknar ${pair}`);
  }
  for (const [a, b] of [['P', 'Q'], ['X', 'Y']]) { const na = all.split(a).length - 1, nb = all.split(b).length - 1; if (na > 1 || nb > 1 || na !== nb) err.push(`portalen ${a}/${b}: ${na}/${nb}`); }
  const solid = (c) => '#RLABCD'.includes(c);
  m.forEach((r, y) => [...r].forEach((c, x) => {
    if ((y === 0 || y === m.length - 1 || x === 0 || x === 23) && c !== '#') err.push(`kanten (${x},${y}) är "${c}"`);
    if ('1234'.includes(c)) {
      const ls = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => at(x + dx, y + dy) === 'L');
      if (ls.length !== 1) err.push(`mynning ${c} (${x},${y}) har ${ls.length} L-grannar`);
      else { const [dx, dy] = ls[0]; if (solid(at(x - dx, y - dy))) err.push(`mynning ${c} (${x},${y}) pekar in i en vägg`); }
    }
    if ('ABCD'.includes(c)) {
      // det sneda hörnet ska ha skog på sina två skogssidor och öppet på de andra två (annars blir det en spik)
      const sides = { A: 'tl', B: 'tr', C: 'bl', D: 'br' }[c], nb = { t: at(x, y - 1), b: at(x, y + 1), l: at(x - 1, y), r: at(x + 1, y) };
      for (const s of 'tblr') { const sol = solid(nb[s]); if (sides.includes(s) ? !sol : '#RL'.includes(nb[s])) err.push(`hörnet ${c} (${x},${y}) vänder fel`); }
    }
    if (c === 'O') for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (solid(at(x + dx, y + dy))) err.push(`hålet (${x},${y}) ligger mot en vägg`);
    if (c === 'S') for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx | dy && '#RLTomw'.includes(at(x + dx, y + dy))) err.push(`utslaget (${x},${y}) är trångt`);
  }));
  for (const s of h.spin || []) if (at(s.x, s.y) !== '.') err.push(`spinnaren (${s.x},${s.y}) står på "${at(s.x, s.y)}"`);
  for (const s of h.slide || []) if (solid(at(s.x, s.y))) err.push(`glidstenen (${s.x},${s.y}) står i en vägg`);
  return err;
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/bot.mjs')) {
  const args = process.argv.slice(2);
  let list;
  if (args[0] === '--dagens') {
    const { dailyHole } = await import('../js/daily.js');
    const n = +args[1] || 14, d0 = new Date();
    list = Array.from({ length: n }, (_, i) => { const d = new Date(d0); d.setDate(d.getDate() + i); return dailyHole(d.toISOString().slice(0, 10)); });
  } else {
    const { HOLES } = await import('../js/holes.js');
    list = args.length ? HOLES.filter((h) => args.includes(h.id)) : HOLES;
  }
  let bad = 0;
  for (const h of list) {
    const fel = lint(h);
    if (fel.length) { bad++; console.log(`✗ ${h.id.padEnd(12)} FORMFEL: ${[...new Set(fel)].join('; ')}`); continue; }
    const t0 = Date.now(), r = solve(h);
    const want = r.strokes == null ? null : Math.min(5, Math.max(2, r.strokes + 1));
    const ok = r.strokes != null && (h.par == null || Math.abs(h.par - want) <= 1);
    if (!ok) bad++;
    console.log(`${ok ? '✓' : '✗'} ${h.id.padEnd(12)} par ${h.par ?? '-'}  bot ${r.strokes ?? 'KLARAR INTE'}  (förslag par ${want ?? '-'})  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  console.log(bad ? `${bad} banor behöver ses över` : 'alla banor går att klara och par stämmer');
  process.exitCode = bad ? 1 : 0;
}
