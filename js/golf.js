// Puttering Pines – golfmotorn: banformatet och bollfysiken. Ren JS utan DOM, så att samma kod körs i spelet,
// i spökbollen och i proven (tools/bot.mjs). Fast tidssteg (1/240 s) och inga slumptal: samma slag på samma bana ger
// alltid samma rullning, så att ett spöklopp bara behöver spara slagen (vinkel + kraft).
//
// En bana är rader med tecken, en ruta = 8 px. Vanligen 24 rutor bred (192 px) och högst 36 hög (288 px).
//   #  skog (utanför banan; kanten mot banan blir en stock)      .  gräs          s  sand        w  vatten
//   =  träbro över vatten (gräs att rulla på)                      > < ^ v  backe åt det hållet
//   R  stenmur        L  stock (även den ihåliga stammens kropp)    T  gran (rund, studsar)   o  sten (rund)
//   m  svamp (studsar extra)   S  utslaget   O  hålet   1–2, 3–4  ihålig stam: in i den ena mynningen, ut ur den andra
//   A B C D  sneda hörn i skogskanten: A = skog uppe till vänster, B = uppe till höger, C = nere till vänster, D = nere till höger
// Banan kan också ha snurrande stockar: spin: [{ x, y, len, w }] (rutor, px, radianer/s) och glidande stenar:
// slide: [{ x, y, dx, dy, w }] (fram och tillbaka dx,dy rutor).
// Ruinen: P ↔ Q och X ↔ Y är portaler (bollen går in i den ena och kommer ut ur den andra med samma fart och riktning).
//   N E U W  studssteg (trappsteg) som stiger mot norr, öster, söder (U = ned på skärmen) och väster: rullar bollen
//   uppför trappan studsar den upp en nivå med minst STEP_V i trappans riktning; nedför hoppar den ner och får lite fart.
// Dimkärret: k  vass (kaveldun) som bromsar bollen hårt (inte lika hårt som sand). Spängerna är = över w.
//   fog: [[x, y, r]] dimbankar (rutor) – bara utseende, fysiken bryr sig inte.
// Grantoppen: wind: { a, s } vind i riktningen a (radianer, 0 = höger, π/2 = ned) med styrkan s px/s² (svagare än
//   friktionen, så en boll stannar alltid). Vinden knuffar en rullande boll överallt på banan.

export const TILE = 8;
export const R = 2.5;                 // bollens radie
export const DT = 1 / 240;
export const VMAX = 330;              // fullt slag, px/s
export const CUP_R = 4;
const SOLID = new Set(['#', 'R', 'L']);
const DIAG = { A: ['t', 'l'], B: ['t', 'r'], C: ['b', 'l'], D: ['b', 'r'] };
const ICE_FR = 35;   // vinterparkens is (sanden i dagens hål 24 dec–6 jan): bollen glider
const PORTAL_PAIR = { P: 'Q', Q: 'P', X: 'Y', Y: 'X' };
const STEPS = { N: [0, -1], E: [1, 0], U: [0, 1], W: [-1, 0] };
export const STEP_V = 175;
const FRICTION = { P: 120, Q: 120, X: 120, Y: 120, N: 125, E: 125, U: 125, W: 125,  '.': 120, S: 120, O: 120, s: 560, k: 330, '=': 135, '>': 120, '<': 120, '^': 120, v: 120, T: 120, o: 120, m: 120, '1': 120, '2': 120, '3': 120, '4': 120 };
const SLOPE = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] };
const SLOPE_A = 95;
const REST = { wood: 0.72, stone: 0.82, tree: 0.6, mush: 1.0, spin: 0.85 };

const isSolid = (ch) => SOLID.has(ch);
const isDiag = (ch) => !!DIAG[ch];
// är sidan s ('t','b','l','r') av rutan öppen (bollen kan ligga där)?
function openSide(ch, s) {
  if (ch == null || isSolid(ch)) return false;
  if (isDiag(ch)) return !DIAG[ch].includes(s);
  return true;
}
const OPP = { t: 'b', b: 't', l: 'r', r: 'l' };

// ---------- kompilera en bana ----------
export function compile(hole) {
  const map = hole.map.map((r) => r.replace(/\r/g, ''));
  const rows = map.length, cols = Math.max(...map.map((r) => r.length));
  const at = (x, y) => (y < 0 || y >= rows || x < 0 || x >= cols ? '#' : map[y][x] ?? '#');
  const C = { ice: !!hole.winter, wind: hole.wind ? { x: Math.cos(hole.wind.a) * hole.wind.s, y: Math.sin(hole.wind.a) * hole.wind.s, a: hole.wind.a, s: hole.wind.s } : null, fog: hole.fog || null, hole, cols, rows, w: cols * TILE, h: rows * TILE, at, segs: [], circles: [], mouths: {}, tunnels: [], portals: [], spins: [], slides: [], tee: null, cup: null, grid: null };
  const pts = {};
  const seg = (x1, y1, x2, y2, mat) => C.segs.push({ x1, y1, x2, y2, mat });
  // raka kanter: varje solid ruta (och den solida halvan av ett snett hörn) mot en öppen granne
  const edges = { h: new Map(), v: new Map() };   // h: rad-kant y → [x0..x1], v: kolumn-kant x → [y0..y1]
  const addH = (y, x, mat) => { const k = y + '|' + mat; if (!edges.h.has(k)) edges.h.set(k, new Set()); edges.h.get(k).add(x); };
  const addV = (x, y, mat) => { const k = x + '|' + mat; if (!edges.v.has(k)) edges.v.set(k, new Set()); edges.v.get(k).add(y); };
  const matOf = (ch) => (ch === 'R' ? 'stone' : 'wood');
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const ch = at(x, y);
    const solidSides = isSolid(ch) ? ['t', 'b', 'l', 'r'] : isDiag(ch) ? DIAG[ch] : [];
    for (const s of solidSides) {
      const nx = x + (s === 'l' ? -1 : s === 'r' ? 1 : 0), ny = y + (s === 't' ? -1 : s === 'b' ? 1 : 0);
      if (!openSide(at(nx, ny), OPP[s])) continue;
      const mat = matOf(ch);
      if (s === 't') addH(y, x, mat); else if (s === 'b') addH(y + 1, x, mat); else if (s === 'l') addV(x, y, mat); else addV(x + 1, y, mat);
    }
    if (isDiag(ch)) {
      const X = x * TILE, Y = y * TILE;
      if (ch === 'A' || ch === 'D') seg(X, Y + TILE, X + TILE, Y, 'wood'); else seg(X, Y, X + TILE, Y + TILE, 'wood');
    }
    const cx = x * TILE + TILE / 2, cy = y * TILE + TILE / 2;
    if (ch === 'T') C.circles.push({ x: cx, y: cy, r: 4.5, mat: 'tree' });
    if (ch === 'o') C.circles.push({ x: cx, y: cy, r: 4.5, mat: 'stone' });
    if (ch === 'm') C.circles.push({ x: cx, y: cy, r: 4, mat: 'mush' });
    if (ch === 'S') C.tee = { x: cx, y: cy };
    if (ch === 'O') C.cup = { x: cx, y: cy };
    if (PORTAL_PAIR[ch]) pts[ch] = { ch, x: cx, y: cy, tx: x, ty: y };
    if ('1234'.includes(ch)) {
      // mynningens riktning: bort från stammens kropp (en granne som är L)
      let out = null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(x + dx, y + dy) === 'L') { out = [-dx, -dy]; break; }
      C.mouths[ch] = { x: cx, y: cy, out: out || [0, -1], tx: x, ty: y };
    }
  }
  // slå ihop kanter i rad till långa segment
  for (const [k, set] of edges.h) { const [y, mat] = k.split('|'); runs([...set]).forEach(([a, b]) => seg(a * TILE, +y * TILE, (b + 1) * TILE, +y * TILE, mat)); }
  for (const [k, set] of edges.v) { const [x, mat] = k.split('|'); runs([...set]).forEach(([a, b]) => seg(+x * TILE, a * TILE, +x * TILE, (b + 1) * TILE, mat)); }
  for (const [a, b] of [['1', '2'], ['3', '4']]) if (C.mouths[a] && C.mouths[b]) C.tunnels.push({ a: C.mouths[a], b: C.mouths[b] });
  for (const [a, b] of [['P', 'Q'], ['X', 'Y']]) if (pts[a] && pts[b]) { pts[a].to = pts[b]; pts[b].to = pts[a]; C.portals.push(pts[a], pts[b]); }
  for (const s of hole.spin || []) C.spins.push({ x: s.x * TILE + TILE / 2, y: s.y * TILE + TILE / 2, len: s.len || 28, w: s.w || 1.2, a0: s.a0 || 0 });
  for (const s of hole.slide || []) C.slides.push({ x: s.x * TILE + TILE / 2, y: s.y * TILE + TILE / 2, dx: (s.dx || 0) * TILE, dy: (s.dy || 0) * TILE, w: s.w || 1, r: s.r || 5 });
  if (!C.tee || !C.cup) throw new Error(`banan ${hole.id}: saknar S eller O`);
  // rutnät för snabb uppslagning: segment per ruta (med marginal)
  C.grid = Array.from({ length: rows * cols }, () => []);
  C.segs.forEach((s, i) => {
    const x0 = Math.floor((Math.min(s.x1, s.x2) - 6) / TILE), x1 = Math.floor((Math.max(s.x1, s.x2) + 6) / TILE);
    const y0 = Math.floor((Math.min(s.y1, s.y2) - 6) / TILE), y1 = Math.floor((Math.max(s.y1, s.y2) + 6) / TILE);
    for (let y = Math.max(0, y0); y <= Math.min(rows - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(cols - 1, x1); x++) C.grid[y * cols + x].push(i);
  });
  // avstånd till hålet längs banan (rutor), för boten och för siktlinjens hjälp
  C.dist = flow(C);
  return C;
}
function runs(xs) {
  xs.sort((a, b) => a - b);
  const out = [];
  for (const x of xs) { const l = out[out.length - 1]; if (l && x === l[1] + 1) l[1] = x; else out.push([x, x]); }
  return out;
}
// bredden-först från hålet över allt man kan rulla på (vatten räknas som dyrt men passerbart)
function flow(C) {
  const D = new Float32Array(C.rows * C.cols).fill(1e9);
  const cx = Math.floor(C.cup.x / TILE), cy = Math.floor(C.cup.y / TILE);
  const q = [[cx, cy]]; D[cy * C.cols + cx] = 0;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i], d = D[y * C.cols + x];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= C.cols || ny >= C.rows) continue;
      const ch = C.at(nx, ny); if (isSolid(ch)) continue;
      const nd = d + (ch === 'w' ? 6 : ch === 's' ? 2 : 1);
      if (nd < D[ny * C.cols + nx]) { D[ny * C.cols + nx] = nd; q.push([nx, ny]); }
    }
    // stammarna: mynningarna är grannar
    for (const t of C.tunnels) for (const [p, o] of [[t.a, t.b], [t.b, t.a]]) if (p.tx === x && p.ty === y) { const k = o.ty * C.cols + o.tx; if (d + 2 < D[k]) { D[k] = d + 2; q.push([o.tx, o.ty]); } }
    for (const p of C.portals) if (p.tx === x && p.ty === y) { const o = p.to, k = o.ty * C.cols + o.tx; if (d + 1 < D[k]) { D[k] = d + 1; q.push([o.tx, o.ty]); } }
  }
  return D;
}
export const tileAt = (C, px, py) => C.at(Math.floor(px / TILE), Math.floor(py / TILE));

// ---------- bollen ----------
export function newBall(C) { return { x: C.tee.x, y: C.tee.y, vx: 0, vy: 0, moving: false, strokes: 0, t: 0, from: { x: C.tee.x, y: C.tee.y }, sunk: false, inTunnel: null, safe: { x: C.tee.x, y: C.tee.y }, shotT: 0, portal: null }; }
// o: { power: 1 (Stenklubban 1.25), slope: 1 (Rotkroken 0.6) }
export function shoot(C, b, angle, power, o = {}) {
  if (b.moving || b.sunk) return false;
  const v = Math.max(0.03, Math.min(1, power)) * VMAX * (o.power || 1);
  b.vx = Math.cos(angle) * v; b.vy = Math.sin(angle) * v; b.moving = true; b.strokes++; b.from = { x: b.x, y: b.y }; b.shotT = 0;
  return true;
}
// läget för snurrande/glidande hinder vid simtiden t (bara tiden bollen rullat: deterministiskt)
export function spinAngle(s, t) { return s.a0 + s.w * t; }
export function slidePos(s, t) { const k = (1 - Math.cos(t * s.w)) / 2; return { x: s.x + s.dx * k, y: s.y + s.dy * k }; }

function collideSeg(b, x1, y1, x2, y2, e, ev, mat, cvx = 0, cvy = 0) {
  const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
  let t = L2 ? ((b.x - x1) * dx + (b.y - y1) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
  const px = x1 + dx * t, py = y1 + dy * t;
  let nx = b.x - px, ny = b.y - py; const d = Math.hypot(nx, ny);
  if (d >= R || d === 0) return false;
  nx /= d; ny /= d;
  b.x = px + nx * R; b.y = py + ny * R;
  const rvx = b.vx - cvx, rvy = b.vy - cvy, vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
    // lite friktion längs kanten
    const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty; b.vx -= vt * 0.04 * tx; b.vy -= vt * 0.04 * ty;
    if (-vn > 18) ev?.push({ t: mat, v: -vn, x: px, y: py });
  }
  return true;
}
function collideCircle(b, c, ev, cvx = 0, cvy = 0) {
  let nx = b.x - c.x, ny = b.y - c.y; const d = Math.hypot(nx, ny), rr = c.r + R;
  if (d >= rr || d === 0) return false;
  nx /= d; ny /= d;
  b.x = c.x + nx * rr; b.y = c.y + ny * rr;
  const rvx = b.vx - cvx, rvy = b.vy - cvy, vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const e = REST[c.mat] ?? 0.7;
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
    if (c.mat === 'mush') { const s = Math.hypot(b.vx, b.vy), want = Math.max(s + 45, 150); b.vx *= want / s; b.vy *= want / s; }
    if (-vn > 14 || c.mat === 'mush') ev?.push({ t: c.mat, v: -vn, x: c.x, y: c.y });
  }
  return true;
}

// ett tidssteg. ev: lista som får händelser ({t:'wood'|'stone'|'tree'|'mush'|'spin'|'water'|'sand'|'tunnel'|'out'|'cup'|'stop'|'bridge'})
export function step(C, b, o = {}, ev = null) {
  if (!b.moving) return;
  b.t += DT; b.shotT += DT;
  if (b.inTunnel) {
    b.inTunnel.left -= DT;
    if (b.inTunnel.left <= 0) {
      const m = b.inTunnel.to, s = b.inTunnel.speed;
      b.x = m.x + m.out[0] * 6; b.y = m.y + m.out[1] * 6; b.vx = m.out[0] * s; b.vy = m.out[1] * s; b.inTunnel = null;
      ev?.push({ t: 'tunnel_ut', x: b.x, y: b.y });
    }
    return;
  }
  const ch = tileAt(C, b.x, b.y);
  // backe
  const sl = SLOPE[ch];
  if (sl) { const a = SLOPE_A * (o.slope ?? 1); b.vx += sl[0] * a * DT; b.vy += sl[1] * a * DT; }
  // vinden på Grantoppen
  if (C.wind) { b.vx += C.wind.x * DT; b.vy += C.wind.y * DT; }
  // studssteget: uppför trappan skjuts bollen upp en nivå, från fel håll studsar den mot kanten
  const stp = STEPS[ch], stKey = stp ? Math.floor(b.x / TILE) + ',' + Math.floor(b.y / TILE) : null;
  if (stp && b.stepOn !== stKey) {
    const along = b.vx * stp[0] + b.vy * stp[1];
    if (along > 4) { const add = Math.max(along, STEP_V) - along; b.vx += stp[0] * add; b.vy += stp[1] * add; ev?.push({ t: 'step', x: b.x, y: b.y }); }
    else if (along < -4) { b.vx -= stp[0] * 22; b.vy -= stp[1] * 22; }   // nedför: bollen hoppar ner ett steg och får lite fart
    b.stepOn = stKey;
  } else if (!stp) b.stepOn = null;
  // hålets sug: en långsam boll nära kanten rullar ner
  const hx = C.cup.x - b.x, hy = C.cup.y - b.y, hd = Math.hypot(hx, hy);
  if (hd < CUP_R + 3 && hd > 0.01) { const sp = Math.hypot(b.vx, b.vy); if (sp < 90) { const k = 420 * DT * (1 - hd / (CUP_R + 3)); b.vx += (hx / hd) * k; b.vy += (hy / hd) * k; } }
  // friktion (rullmotstånd) + lite luft
  let sp = Math.hypot(b.vx, b.vy);
  if (sp > 0) {
    const f = (ch === 's' && C.ice ? ICE_FR : FRICTION[ch] ?? 120) * DT, ns = Math.max(0, sp - f) * (1 - 0.25 * DT);
    b.vx *= ns / sp; b.vy *= ns / sp; sp = ns;
  }
  // flytta i småsteg så att en snabb boll inte går igenom en kant
  const n = Math.max(1, Math.ceil((sp * DT) / 1.2));
  for (let k = 0; k < n; k++) {
    b.x += (b.vx * DT) / n; b.y += (b.vy * DT) / n;
    const tx = Math.floor(b.x / TILE), ty = Math.floor(b.y / TILE);
    if (tx >= 0 && ty >= 0 && tx < C.cols && ty < C.rows) for (const i of C.grid[ty * C.cols + tx]) { const s = C.segs[i]; collideSeg(b, s.x1, s.y1, s.x2, s.y2, REST[s.mat], ev, s.mat); }
    for (const c of C.circles) if (Math.abs(c.x - b.x) < 9 && Math.abs(c.y - b.y) < 9) collideCircle(b, c, ev);
    for (const s of C.spins) {
      const a = spinAngle(s, b.t), ca = Math.cos(a) * s.len / 2, sa = Math.sin(a) * s.len / 2;
      if (Math.hypot(b.x - s.x, b.y - s.y) > s.len / 2 + 6) continue;
      // stockens fart där bollen träffar: ω × r
      const rx = b.x - s.x, ry = b.y - s.y;
      for (const off of [-1.5, 1.5]) { const ox = -Math.sin(a) * off, oy = Math.cos(a) * off; if (collideSeg(b, s.x - ca + ox, s.y - sa + oy, s.x + ca + ox, s.y + sa + oy, REST.spin, ev, 'spin', -s.w * ry, s.w * rx)) break; }
    }
    for (const s of C.slides) {
      const p = slidePos(s, b.t), p2 = slidePos(s, b.t + DT);
      collideCircle(b, { x: p.x, y: p.y, r: s.r, mat: 'stone' }, ev, (p2.x - p.x) / DT, (p2.y - p.y) / DT);
    }
  }
  // fast i en solid ruta (borde inte hända): tillbaka till senaste säkra punkten
  const now = tileAt(C, b.x, b.y);
  if (isSolid(now) || b.x < 0 || b.y < 0 || b.x > C.w || b.y > C.h) { b.x = b.safe.x; b.y = b.safe.y; b.vx *= -0.3; b.vy *= -0.3; ev?.push({ t: 'out' }); }
  else if (!isDiag(now)) { b.safe.x = b.x; b.safe.y = b.y; }
  // sand och bro (för ljudet: när bollen kommer in på dem)
  if (now !== b.lastCh) { if (now === 's' && sp > 30 && !C.ice) ev?.push({ t: 'sand' }); if (now === '=' && sp > 30) ev?.push({ t: 'bridge' }); if (now === 'k') ev?.push({ t: 'reed', x: b.x, y: b.y, v: sp }); b.lastCh = now; }
  // vatten: ett straffslag och tillbaka dit slaget gjordes
  if (now === 'w') { ev?.push({ t: 'water', x: b.x, y: b.y }); b.strokes++; b.x = b.from.x; b.y = b.from.y; b.vx = b.vy = 0; b.moving = false; ev?.push({ t: 'stop' }); return; }
  // stammarna
  for (const tn of C.tunnels) for (const [m, to] of [[tn.a, tn.b], [tn.b, tn.a]]) {
    if (Math.hypot(b.x - m.x, b.y - m.y) < 4.5 && b.vx * m.out[0] + b.vy * m.out[1] < 0) {
      const s = Math.max(70, Math.hypot(b.vx, b.vy) * 0.96), len = Math.hypot(to.x - m.x, to.y - m.y);
      b.inTunnel = { to, speed: s, left: Math.min(1.2, len / Math.max(s, 140)) }; b.x = m.x; b.y = m.y;
      ev?.push({ t: 'tunnel', x: m.x, y: m.y }); return;
    }
  }
  // portalerna: in i den ena, ut ur den andra med samma fart (inte tillbaka in direkt)
  if (b.portal && Math.hypot(b.x - b.portal.x, b.y - b.portal.y) > 7) b.portal = null;
  if (!b.portal) for (const p of C.portals) {
    if (Math.hypot(b.x - p.x, b.y - p.y) < 4) {
      const o = p.to; b.x = o.x + (b.x - p.x); b.y = o.y + (b.y - p.y); b.portal = o;
      ev?.push({ t: 'portal', x: p.x, y: p.y, x2: o.x, y2: o.y }); break;
    }
  }
  // hålet
  const d = Math.hypot(C.cup.x - b.x, C.cup.y - b.y);
  sp = Math.hypot(b.vx, b.vy);
  if ((d < CUP_R - 0.5 && sp < 165) || (d < 2 && sp < 260)) { b.x = C.cup.x; b.y = C.cup.y; b.vx = b.vy = 0; b.moving = false; b.sunk = true; ev?.push({ t: 'cup' }); return; }
  // stilla?
  // (en backe som är svagare än friktionen kan inte sätta fart på en stilla boll: då ligger den still direkt i stället för att vänta 12 s)
  const rolls = SLOPE[now] && SLOPE_A * (o.slope ?? 1) > (now === 's' && C.ice ? ICE_FR : FRICTION[now] ?? 120);
  if (sp < 3 && !rolls || b.shotT > 25) { b.vx = b.vy = 0; b.moving = false; ev?.push({ t: 'stop' }); }
  else if (sp < 3 && SLOPE[now] && b.shotT > 12) { b.vx = b.vy = 0; b.moving = false; ev?.push({ t: 'stop' }); }
}
// kör ett helt slag tills bollen ligger still (för boten, spöket som spolas fram och siktlinjen). path: varannan punkt
export function runShot(C, b, angle, power, o = {}, wantPath = false) {
  const ev = [], path = wantPath ? [] : null;
  if (!shoot(C, b, angle, power, o)) return { ev, path };
  let i = 0;
  while (b.moving && i < 240 * 30) { step(C, b, o, ev); if (path && !b.inTunnel && i % 4 === 0) path.push(b.x, b.y); i++; }
  return { ev, path };
}
export const cloneBall = (b) => ({ ...b, from: { ...b.from }, safe: { ...b.safe }, inTunnel: b.inTunnel ? { ...b.inTunnel } : null });
export const isStep = (ch) => !!STEPS[ch];
export const stepDir = (ch) => STEPS[ch] || null;

// ---------- slagen som text (spökbollen sparas så på servern): "a,p;a,p" med vinkel i tusendels radianer och kraft i tusendelar
export const packShot = (angle, power) => [Math.round((((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) * 1000), Math.round(Math.max(0, Math.min(1, power)) * 1000)];
export const unpackShot = (s) => [s[0] / 1000, s[1] / 1000];
export const shotsToStr = (list) => list.map((s) => s.join(',')).join(';');
export function strToShots(str) {
  if (typeof str !== 'string' || !/^[0-9,;]{1,400}$/.test(str)) return [];
  return str.split(';').map((p) => p.split(',').map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite)).slice(0, 12);
}

// ---------- stjärnor och kottar ----------
export const starsFor = (strokes, par) => (strokes <= par - 1 ? 3 : strokes === par ? 2 : strokes === par + 1 ? 1 : 0);
export const MAX_STROKES = 8;
export function scoreName(strokes, par) {
  if (strokes === 1) return ['Hole in one!', 'Hole in one!'];
  const d = strokes - par;
  return d <= -2 ? ['Eagle!', 'Örn!'] : d === -1 ? ['Birdie!', 'Birdie!'] : d === 0 ? ['Par', 'Par'] : d === 1 ? ['Bogey', 'Bogey'] : d === 2 ? ['Double bogey', 'Dubbelbogey'] : ['Finished', 'Klar'];
}
// poäng i veckoturneringen per dagens hål
export const cupPoints = (strokes, par) => (strokes === 1 ? 6 : Math.max(1, 3 + (par - strokes)));
