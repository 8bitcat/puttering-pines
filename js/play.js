// Spelskärmen: ett hål. Dra bakåt från bollen för att sikta och välja kraft, släpp för att slå. Fysiken i golf.js körs
// i fasta steg; spökbollen (en väns eller ditt eget bästa) slår sitt slag samtidigt som du slår ditt.
import { V, PAL, rect, panel, icon, draw, SPR, drawBall, glow, TRAILS, BALLS, mixc, worldCanvas } from './gfx.js';
import { text, textW, para, LINE } from './font.js';
import { pointer, onHit, iconButton, button, hit } from './ui.js';
import { G, say1 } from './app.js';
import { L } from './i18n.js';
import { S, persist } from './state.js';
import { play, music } from './sound.js';
import { compile, newBall, shoot, step, DT, TILE, packShot, unpackShot, MAX_STROKES, cloneBall } from './golf.js';
import { bake, drawLive, drawWeather, spectators, playBox, railW } from './course.js';
import { drawSpectators as drawMossFolk, drawRanger, drawMossGuide, drawMoss } from './folk.js';
import { clubFx, CLUBS } from './data.js';
import { winterize, drawSnow, drawLantern } from './winter.js';
import { challenges, judge, drawChalList } from './utmaning.js';

let P = null;   // pågående hål
export const currentHole = () => P?.hole || null;

// Zoom: ett litet hål ritas i dubbel skala (banan bakas med dubbelt så många pixlar, se course.js bake) när hela
// spelytan med räcke och lite skog får plats mellan listerna. ?zoom=1 stänger av det (för jämförelser).
const ZOFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('zoom') === '1';
const bars = () => { const topH = V.top + 30, botH = V.bot + 44; return { topH, botH, availH: V.H - topH - botH }; };
function zoomFor(C) {
  if (ZOFF) return 1;
  const bb = playBox(C), m = 2 * (railW(2) + 6), { availH } = bars();
  return (bb.x1 - bb.x0) * 2 + m <= V.W && (bb.y1 - bb.y0) * 2 + m <= availH ? 2 : 1;
}
// Zoom i steg: får hålet inte plats i 2× ritas banan på en egen duk med större, jämna bildpunkter (Sw skärmpixlar
// per bildpunkt i stället för V.S, t.ex. 7 i stället för 5 på en iPhone = 1,4×), så att den fyller skärmen.
// → Sw (skärmpixlar per bildpunkt) eller 0 = vanlig 1×.
function worldScale(C) {
  if (ZOFF || zoomFor(C) > 1 || typeof document === 'undefined') return 0;
  // bredden avgör (som i 1× rullar kameran med bollen om banan är högre än skärmen), högst 1,8×
  const bb = playBox(C), m = 2 * (railW(1) + 6), dw = V.W * V.S;
  for (let Sw = Math.min(2 * V.S - 1, Math.floor(V.S * 1.8)); Sw > V.S; Sw--) if ((bb.x1 - bb.x0) + m <= dw / Sw) return Sw;
  return 0;
}
const bakeAt = (C, z) => { if (typeof document === 'undefined') return null; const b = bake(C, z, { w: V.W, h: V.H }); if (C.hole.winter && b?.canvas) winterize(b.canvas); return b; };
export const playing = () => !!P;

// opts: { daily, ghost: { name, shots: [[a,p]...] }, onDone(result) }
export function startHole(hole, opts = {}) {
  const C = compile(hole), z = zoomFor(C), baked = bakeAt(C, z);
  P = {
    hole, C, baked, z, ball: newBall(C), opts, shots: [], acc: 0, trail: [], aim: null, done: false, cheer: 0, ev: [],
    spect: spectators(C), squish: new Map(), flagUp: 0, sparks: [], camY: null, intro: 1.6, tip: hole.new && !S.seen['new_' + hole.id] ? hole.new : null,
    club: opts.daily || opts.party || opts.egen ? 'putter' : S.club, skin: opts.party?.skin || S.ball, ghost: null, shotIx: 0, t0: G.t, picked: false,
    tr: { hit: {}, wood: 0, sand: false, water: false, reed: false }, chal: opts.daily || opts.party || opts.egen ? null : challenges(C),
  };
  if (opts.ghost?.shots?.length) P.ghost = { name: opts.ghost.name, shots: opts.ghost.shots, ball: newBall(C), trail: [], sunkAt: 0 };
  G.go('play');
  music('bana');
  G.st8(opts.daily ? 'dagens_start' : opts.party ? 'sallskap_hal' : 'hal_start');
}
export function leaveHole() { P = null; music('meny'); G.go('home'); }
export function restartHole() { if (!P) return; const { hole, opts } = P; startHole(hole, opts); }

const fx = () => clubFx(P.club);
// kompisens spökboll kommer från servern en stund efter att hålet öppnats: byts bara in innan första slaget
export function swapGhost(holeId, g) {
  if (!P || P.hole.id !== holeId || P.opts.daily || P.opts.party || P.shots.length || P.ball.moving || !g?.shots?.length) return false;
  P.ghost = { name: g.name, shots: g.shots, ball: newBall(P.C), trail: [], sunkAt: 0 };
  return true;
}
function events(ev, ghost = false) {
  for (const e of ev) {
    if (ghost) continue;
    // utmaningarna (utmaning.js): vad bollen har varit med om under hålet
    if (e.t === 'wood' || e.t === 'stone' || e.t === 'mush' || e.t === 'spin' || e.t === 'tree' || e.t === 'portal' || e.t === 'step') { P.tr.hit[e.t] = true; if (e.t === 'wood') P.tr.wood++; }
    else if (e.t === 'sand') P.tr.sand = true;
    else if (e.t === 'water') P.tr.water = true;
    else if (e.t === 'reed') P.tr.reed = true;
    const v = Math.min(1, (e.v || 60) / 220);
    if (e.t === 'wood' || e.t === 'tree') play('studs_tra', 0.35 + v * 0.65, 0.9 + Math.random() * 0.2);
    else if (e.t === 'stone' || e.t === 'spin') play('studs_sten', 0.35 + v * 0.65, 0.9 + Math.random() * 0.2);
    else if (e.t === 'mush') { play('studsplatta', 0.8); const ci = P.C.circles.find((c) => Math.abs(c.x - e.x) < 1 && Math.abs(c.y - e.y) < 1); if (ci) P.squish.set(ci, G.t + 0.15); }
    else if (e.t === 'water') { play('vatten'); say1(L(['Splash! +1 stroke, back to where you putted.', 'Plask! +1 slag, tillbaka dit du slog.']), 'bad'); const sw = P.swing, dx = sw ? e.x - sw.x : 0, dy = sw ? e.y - sw.y : 0, dl = Math.hypot(dx, dy) || 1, px = e.x + (dx / dl) * 4, py = e.y + (dy / dl) * 4; splash(px, py); P.plask = { t: G.t, x: px, y: py }; }
    else if (e.t === 'sand') play('sand', 0.7);
    else if (e.t === 'bridge') play('bro', 0.6);
    else if (e.t === 'reed') { if (e.v > 30) play('sand', 0.45, 1.35); for (let i = 0; i < 5; i++) P.sparks.push({ x: e.x, y: e.y, vx: (i - 2) * 14, vy: -30 - (i % 2) * 14, t: G.t, col: i % 2 ? PAL.gr3 : '#6a4026', life: 0.3 }); }
    else if (e.t === 'tunnel') play('stam', 0.8);
    else if (e.t === 'portal') { play('upplast', 0.5, 1.4); portalFx(e.x, e.y); portalFx(e.x2, e.y2); }
    else if (e.t === 'step') play('studsplatta', 0.45, 1.25);
    else if (e.t === 'cup') sunk();
  }
}
// portalen: ett virvlande sken där bollen går in och där den kommer ut
function portalFx(x, y) {
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, v = 30 + (i % 3) * 12; P.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: G.t, col: ['#7fe8d8', '#d0a8f0', PAL.white][i % 3], life: 0.35 + (i % 4) * 0.06 }); }
}
// plasket: en stänkkrona uppåt och droppar som faller tillbaka (ringarna och bollen som sjunker ritas i drawPlay)
function splash(x, y) {
  for (let i = 0; i < 22; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 40 + Math.random() * 60; P.sparks.push({ x, y, vx: Math.cos(a) * v * 0.7, vy: Math.sin(a) * v, t: G.t, col: [PAL.wa0, PAL.wa1, PAL.cr0][i % 3], life: 0.5 + Math.random() * 0.4 }); }
}
// tiden efter ett plask: bollen sjunker (0–0,35 s), sedan rullar den tillbaka dit spelaren slog (0,45–0,95 s)
const PLASK = 0.95;
function confetti(x, y) {
  const cols = [PAL.au1, PAL.gr3, PAL.wd0, PAL.cr0, PAL.rd1];
  for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, s = 30 + Math.random() * 70; P.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, t: G.t, col: cols[i % cols.length], life: 1.3 }); }
}
function sunk() {
  // bollen rullar över kanten och sjunker ner i hålet (ritas i drawPlay); hole in one hoppar in
  const tr = P.trail[P.trail.length - 1];
  P.sink = { t: G.t, x: tr ? tr[0] : P.C.cup.x, y: tr ? tr[1] : P.C.cup.y, hio: P.ball.strokes === 1 };
  play('plopp');
  P.done = true; P.cheer = G.t; P.flagUp = G.t;
  confetti(P.C.cup.x, P.C.cup.y);
  const st = P.ball.strokes, par = P.hole.par;
  setTimeout(() => { play(st === 1 ? 'hio' : st < par ? 'birdie' : st === par ? 'poang' : 'bogey'); if (st <= par) play('jubel', 0.7); else play('mossa_oj', 0.6); }, 250);
  setTimeout(() => finish(), 1100);
}
function finish() {
  if (!P || P.finished) return;
  P.finished = true;
  const r = { strokes: Math.min(P.ball.strokes, MAX_STROKES), par: P.hole.par, shots: P.shots.map((s) => s.join(',')).join(';'), picked: P.picked, hole: P.hole, daily: P.opts.daily, ghost: P.ghost ? { name: P.ghost.name, strokes: P.ghost.ball.sunk ? P.ghost.ball.strokes : null } : null , chal: P.chal ? judge(P.chal, P.tr, Math.min(P.ball.strokes, MAX_STROKES), P.picked) : null };
  P.opts.onDone?.(r);
}

function doShot(angle, power) {
  const b = P.ball, bx0 = b.x, by0 = b.y;
  if (!shoot(P.C, b, angle, power, fx())) return;
  P.swing = { x: bx0, y: by0, a: angle, pw: power, t: G.t };   // banvakten står kvar där slaget gick
  P.shots.push(packShot(angle, power));
  P.trail = [];
  play(power > 0.75 ? 'slag_hard' : 'slag', 0.5 + power * 0.5);
  if (P.tip) { S.seen['new_' + P.hole.id] = 1; persist(); P.tip = null; }
  if (G.guide === 1 || G.guide === 2) G.guideNext?.(3);
  // spöket slår sitt slag med samma nummer
  const g = P.ghost;
  if (g && !g.ball.sunk && !g.ball.moving && P.shotIx < g.shots.length) { const [a, p] = unpackShot(g.shots[P.shotIx]); shoot(P.C, g.ball, a, p, {}); g.trail = []; }
  P.shotIx++;
}

// ---------- bildrutan ----------
export function drawPlay(c, dt) {   // c: gränssnittets duk (byts mot banans egen duk medan banan ritas)
  if (!P) return;
  const C = P.C, b = P.ball;
  // fysiken i fasta steg
  P.acc = Math.min(P.acc + dt, 0.25);
  let n = 0;
  while (P.acc >= DT) {
    P.acc -= DT; n++;
    if (b.moving) { const ev = []; step(C, b, fx(), ev); events(ev); if (!b.moving && !b.sunk && !P.done) stopped(); }
    if (P.ghost?.ball.moving) { const ev = []; step(C, P.ghost.ball, {}, ev); if (P.ghost.ball.sunk && !P.ghost.sunkAt) { P.ghost.sunkAt = G.t; play('poang', 0.4); } }
  }
  if (b.moving && !b.inTunnel && Math.floor(G.t * 30) !== P.lastTr) { P.lastTr = Math.floor(G.t * 30); P.trail.push([b.x, b.y, G.t]); if (P.trail.length > 90) P.trail.shift(); }
  const g = P.ghost;
  if (g?.ball.moving && !g.ball.inTunnel && Math.floor(G.t * 20) !== g.lastTr) { g.lastTr = Math.floor(G.t * 20); g.trail.push([g.ball.x, g.ball.y]); if (g.trail.length > 60) g.trail.shift(); }

  // zoomen (skärmen kan ha bytt storlek): baka om vid behov
  const { topH, botH, availH } = bars();
  const zw = zoomFor(C);
  if (zw !== P.z || (P.baked && zw > 1 && (P.baked.canvas.width < V.W + 16 || P.baked.canvas.height < V.H + 16))) { P.z = zw; P.baked = bakeAt(C, zw); P.camY = null; }
  const z = P.z;
  // banans duk: den vanliga, eller en egen med större bildpunkter (k = hur många av gränssnittets bildpunkter en är)
  const Sw = z > 1 ? 0 : worldScale(C), wd = worldCanvas(Sw), k = Sw ? Sw / V.S : 1;
  const m = c;
  if (wd) { c.clearRect(0, 0, V.W, V.H); c = wd.c; }
  const WW = wd ? wd.W : V.W, WH = wd ? wd.H : V.H, tH = topH / k, aH = availH / k;
  // kameran
  let ox, oy;
  if (z > 1) {   // hela spelytan syns: stilla, mitt mellan listerna
    const bb = playBox(C);
    ox = Math.round(V.W / 2 - ((bb.x0 + bb.x1) / 2) * z); oy = Math.round(topH + availH / 2 - ((bb.y0 + bb.y1) / 2) * z);
  } else {
    const bb = wd ? playBox(C) : null;
    ox = Math.round(wd ? WW / 2 - (bb.x0 + bb.x1) / 2 : (V.W - C.w) / 2);
    let want;
    // i 1× hela banan (C), på den egna duken spelytan med räcke (bb)
    const y0 = wd ? bb.y0 - 12 : 0, y1 = wd ? bb.y1 + 12 : C.h, fits = y1 - y0 <= aH;
    if (fits) want = (y0 + y1) / 2 - aH / 2;   // hela banan syns: stilla, mitt mellan listerna
    else want = Math.max(y0, Math.min(y1 - aH, b.y - aH * 0.55));
    if (P.camY == null || P.camSw !== Sw) { P.camSw = Sw; P.camY = fits ? want : Math.max(y0, Math.min(y1 - aH, C.cup.y - aH / 2)); }
    const introLeft = P.intro - (G.t - P.t0);
    if (introLeft < 0.9 || fits) P.camY += (want - P.camY) * Math.min(1, dt * (b.moving ? 5 : 3));
    oy = Math.round(tH - P.camY);
  }
  const sx = (x) => ox + x * z, sy = (y) => oy + y * z;   // banans koordinater → skärmen
  P.scr = { x: sx(b.x) * k, y: sy(b.y) * k };   // bollens plats i gränssnittets bildpunkter (för proven)

  // banan
  rect(c, 0, 0, WW, WH, PAL.for1);
  if (P.baked) c.drawImage(P.baked.canvas, ox - P.baked.ox, oy - P.baked.oy);
  // åskådarna står bakom räcket, alltså före flaggan och svamparna (som står på banan framför dem)
  drawMossFolk(c, P.spect, ox, oy, G.t, P.done || (G.t - P.cheer < 2.5 && P.cheer), z);
  drawLive(c, C, ox, oy, G.t, b.t, { squish: P.squish, flagUp: P.done ? P.flagUp : 0 });
  // spåren
  morkt = P.hole.area === 'mine' || P.hole.area === 'marsh';
  const tr = TRAILS[S.trail] || TRAILS.prickar;
  P.trail.forEach(([x, y, t], i) => {
    if (z === 1 && i % 2) return;
    const X = sx(x), Y = sy(y);
    if (tr.lys) {   // Lyktsken: ljusprickar som slocknar efter en stund, med ett sken var fjärde
      const age = G.t - t; if (age > 2.2) return;
      rect(c, X, Y, 1, 1, age < 0.8 ? '#fff4c0' : '#ffd86a');
      if (i % 4 === 0) glow(c, X, Y, (morkt ? 6 : 4) * z, '#ffd86a', (morkt ? 1.4 : 0.8) * (1 - age / 2.2));
      return;
    }
    if (tr.leaf) { rect(c, X, Y, 2, 1, i % 4 ? PAL.gr3 : PAL.au1); }
    else if (tr.spark) { if ((i + Math.floor(G.t * 10)) % 3) rect(c, X, Y, 1, 1, PAL.au0); }
    else if (tr.fly) { const k = Math.sin(G.t * 5 + i) > 0; rect(c, X, Y + (k ? -1 : 0), 1, 1, '#d8ff7a'); }
    else if (tr.bub) { rect(c, X, Y, 2, 2, PAL.wa1); rect(c, X, Y, 1, 1, PAL.wa0); }
    else rect(c, X, Y, 1, 1, PAL.cr1);
  });
  // spökbollen
  if (g) {
    g.trail.forEach(([x, y], i) => { if (z > 1 || i % 2 === 0) rect(c, sx(x), sy(y), 1, 1, 'rgba(232,228,255,0.45)'); });
    if (!g.ball.inTunnel && !(g.ball.sunk && G.t - g.sunkAt > 1.5)) {
      ball(c, sx(g.ball.x), sy(g.ball.y), 'spok', 0.55, z);
    }
  }
  // banvakten står bredvid bollen när den ligger still
  const pk = P.plask && G.t - P.plask.t < PLASK ? (G.t - P.plask.t) : null;
  if (!b.moving && !b.sunk && !P.done && pk == null) drawRanger(c, sx(b.x), sy(b.y), P.aim, G.t, z);   // folk.js: figuren och klubban mot bollen
  else if (P.swing) {
    // svingen: klubban går från bakläget genom bollens plats och stannar i genomsvingen (0,12 s), sedan står han och tittar
    const sw = P.swing, k = Math.min(1, (G.t - sw.t) / 0.12);
    drawRanger(c, sx(sw.x), sy(sw.y), { angle: sw.a, power: sw.pw + (-0.9 - sw.pw) * k }, G.t, z);
  }
  // bollen
  if (pk != null) {
    const p = P.plask;
    for (let i = 0; i < 3; i++) {   // ringar på vattnet
      const q = (pk - i * 0.18) / 0.6; if (q <= 0 || q >= 1) continue;
      const R = (3 + q * 10) * z, n = 18, col = q < 0.5 ? PAL.cr0 : PAL.wa0;
      for (let j = 0; j < n; j++) { const t = (j / n) * Math.PI * 2; rect(c, sx(p.x) + Math.cos(t) * R, sy(p.y) + Math.sin(t) * R * 0.55, 1, 1, col); }
    }
    if (pk < 0.35) { const r = Math.max(1, Math.round((1 - pk / 0.35) * 4 * z)); rect(c, sx(p.x) - (r >> 1), sy(p.y) - (r >> 1), r, r, (BALLS[P.skin] || BALLS.vit).a); }
    else if (pk > 0.45) { const m = Math.min(1, (pk - 0.45) / 0.5), e = 1 - (1 - m) * (1 - m); ball(c, sx(p.x + (b.x - p.x) * e), sy(p.y + (b.y - p.y) * e), P.skin, Math.min(1, m * 2), z); }
  } else if (P.carry) {
    const q = P.carry, k = G.t - q.t, cx = C.cup.x, cy = C.cup.y;
    const m = Math.max(0, Math.min(1, (k - 0.45) / q.walk)), e = m * m * (3 - 2 * m);
    const bx = q.x + (cx - q.x) * e, by = q.y + (cy - q.y) * e;
    const lift = k < 0.45 ? 0 : k < 0.45 + q.walk ? 3 + Math.abs(Math.sin(k * 14)) * 1.5 : Math.max(0, 3 - (k - 0.45 - q.walk) * 20);
    // gubbarna: springer in från sidorna, bär, jublar vid hålet
    const run = Math.min(1, k / 0.45), off = 9 + (1 - run) * 22;
    for (const sgn of [-1, 1]) {
      drawMoss(c, sx(bx + sgn * off), sy(by + 3), { kind: sgn < 0 ? 'mushroom' : 'leaf', body: sgn < 0 ? 0 : 1, t: G.t * 2, seed: sgn < 0 ? 1 : 4, flip: sgn > 0, cheer: m >= 1, scale: z });
    }
    if (k < 0.45 + q.walk + 0.15) ball(c, sx(bx), sy(by) - lift * 2 * z, P.skin, 1, z);
  } else if (!b.inTunnel && !(b.sunk)) ball(c, sx(b.x), sy(b.y), P.skin, 1, z);
  else if (b.sunk && P.sink) {
    const s = P.sink, dur = s.hio ? 0.4 : 0.22, k = Math.min(1, (G.t - s.t) / dur);
    if (k < 1) {
      const cx = C.cup.x, cy = C.cup.y, m = Math.min(1, k * 1.6);   // först mot hålets mitt, sedan ner
      const x = s.x + (cx - s.x) * m, y = s.y + (cy - s.y) * m - (s.hio ? Math.sin(Math.min(1, k * 1.4) * Math.PI) * 6 : 0);
      if (k < 0.55) ball(c, sx(x), sy(y), P.skin, 1, z);
      else { const r = Math.max(1, Math.round((1 - k) * 5 * z)); rect(c, sx(x) - (r >> 1), sy(y) - (r >> 1) + 1, r, r, (BALLS[P.skin] || BALLS.vit).a); }
    }
  }
  // vinterparken: snölyktor vid banans hörn
  if (C.hole.winter) { const bb = playBox(C), m = 3; for (const [x, y] of [[bb.x0 - m, bb.y0 + 14], [bb.x1 + m, bb.y0 + 14], [bb.x0 - m, bb.y1 + 2], [bb.x1 + m, bb.y1 + 2]]) drawLantern(c, sx(x), sy(y), G.t, z); }
  // gnistor, stänk och konfetti
  P.sparks = P.sparks.filter((s) => G.t - s.t < s.life);
  for (const s of P.sparks) { const k = G.t - s.t; rect(c, sx(s.x + s.vx * k), sy(s.y + s.vy * k + 60 * k * k), 2, 2, s.col); }
  if (C.hole.winter) drawSnow(c, WW, WH, G.t);
  if (C.fog || C.wind) drawWeather(c, C, ox, oy, z, G.t, b.sunk ? null : b, WW, WH);
  // siktet
  aimInput(c, sx, sy, topH, botH, z, k);
  // texterna ovanpå banan ritas på gränssnittets duk (samma pixelstorlek som resten av texten)
  c = m;
  const msx = (x) => sx(x) * k, msy = (y) => sy(y) * k;
  if (g && !g.ball.inTunnel && !(g.ball.sunk && G.t - g.sunkAt > 1.5)) {
    const nm = g.name, w = textW(nm) + 6, lx = Math.round(msx(g.ball.x) - w / 2), ly = Math.round(msy(g.ball.y) - 15 - (z - 1) * 3 - (k - 1) * 4);
    rect(c, lx, ly, w, 10, 'rgba(27,42,31,0.75)'); text(c, nm, lx + 3, ly + 1, { color: '#e8e4ff' });
  }
  if (P.done && G.t - P.cheer < 1.2) {
    const nm = P.ball.strokes === 1 ? L(['HOLE IN ONE!', 'HOLE IN ONE!']) : null;
    if (nm) text(c, nm, V.W / 2, Math.max(topH + 4, msy(C.cup.y) - 34 - (z - 1) * 32 - (k - 1) * 12), { align: 'c', scale: 2, color: PAL.au1, outline: PAL.for0 });
  }
  hud(c, topH, botH);
}

function stopped() {
  const b = P.ball;
  if (b.strokes >= MAX_STROKES && !b.sunk) {
    P.picked = true; P.done = true;
    say1(L(['The moss folk carry your ball to the cup.', 'Mossfolket bär bollen till hålet.']));
    play('mossa_oj');
    // två mossgubbar springer fram, bär bollen till hålet och släpper ner den (ritas i drawPlay)
    const d = Math.hypot(P.C.cup.x - b.x, P.C.cup.y - b.y), walk = Math.min(1.6, Math.max(0.7, d / 90));
    P.carry = { t: G.t, x: b.x, y: b.y, walk };
    setTimeout(() => { if (P) { b.x = P.C.cup.x; b.y = P.C.cup.y; play('plopp', 0.7); } }, (0.45 + walk) * 1000);
    setTimeout(finish, (0.45 + walk + 0.7) * 1000);
  }
}

// sx, sy: banans koordinater → skärmen (med zoomen)
function aimInput(c, sx, sy, topH, botH, z, k = 1) {
  const b = P.ball, Pt = pointer;
  const canAim = !b.moving && !b.sunk && !P.done && !G.modal && (G.t - P.t0) > 0.3 && !(P.plask && G.t - P.plask.t < PLASK);
  if (canAim && Pt.down && !P.aim && !P.blockAim) {
    if (Pt.sy < topH || Pt.sy > V.H - botH || onHit(Pt.sx, Pt.sy)) P.blockAim = true;
    else P.aim = { angle: -Math.PI / 2, power: 0 };
  }
  if (!Pt.down) P.blockAim = false;
  if (P.aim) {
    const dx = Pt.sx - Pt.x, dy = Pt.sy - Pt.y, len = Math.hypot(dx, dy);
    if (len > 3) { P.aim.angle = Math.atan2(dy, dx); P.aim.power = Math.min(1, len / 80); }
    else P.aim.power = 0;
    if (!Pt.down || !canAim) {
      const a = P.aim; P.aim = null;
      if (canAim && a.power > 0.05) doShot(a.angle, a.power); else if (a.power > 0) play('fel', 0.3);
      return;
    }
    // prickad linje åt slagets håll
    const a = P.aim.angle, pw = P.aim.power, r0 = (z - 1) * 3, L0 = 8 + r0 + pw * 64;
    for (let d = 6 + r0; d < L0; d += 4) { const x = sx(b.x) + Math.cos(a) * d, y = sy(b.y) + Math.sin(a) * d; rect(c, x - 1, y - 1, 2, 2, PAL.for0); rect(c, x - 0.5, y - 0.5, 1, 1, pw > 0.85 ? PAL.au1 : PAL.cr0); }
    // kraftbågen runt bollen (fingret skymmer mätaren längst ner): fylls medsols från toppen, grön → guld → röd
    { const R = 11 + r0, n = 28, f = Math.round(n * pw), bx = sx(b.x), by = sy(b.y);
      for (let i = 0; i < n; i++) {
        const t = -Math.PI / 2 + (i / n) * Math.PI * 2, x = Math.round(bx + Math.cos(t) * R), y = Math.round(by + Math.sin(t) * R);
        if (i < f) { rect(c, x - 1, y - 1, 3, 3, PAL.for0); rect(c, x, y, 1, 1, i / n > 0.85 ? PAL.rd1 : i / n > 0.6 ? PAL.au1 : PAL.cr0); }
        else rect(c, x, y, 1, 1, 'rgba(20,30,16,0.55)');
      } }
    // fingret
    const fx = Pt.x / k, fy = Pt.y / k;
    rect(c, fx - 1, fy - 1, 3, 3, 'rgba(233,240,208,0.5)');
    // Siktkvisten: var bollen studsar första gången
    if (P.club === 'kvist' && pw > 0.05) {
      const key = Math.round(a * 200) + ':' + Math.round(pw * 100);
      if (P.kvistKey !== key) { P.kvistKey = key; P.kvist = previewBounce(a, pw); }
      for (let i = 0; i < P.kvist.length; i += 2) if ((i / 2) % (z > 1 ? 2 : 3) === 0) rect(c, sx(P.kvist[i]), sy(P.kvist[i + 1]), 1, 1, PAL.au0);
    }
  }
  // första hålets hand: visar hur man drar
  if (G.guide === 1 && canAim && !P.aim) {
    const r0 = (z - 1) * 3, k = (G.t * 0.7) % 1, hx = sx(b.x) + k * 2, hy = sy(b.y) + 8 + r0 + k * 30;
    for (let d = 8 + r0; d < 8 + r0 + k * 30; d += 3) rect(c, sx(b.x), sy(b.y) + d, 1, 1, PAL.cr0);
    hand(c, hx, hy);
  }
}
// bollen: vid zoom 2 en egen rund boll på 9×9 px (inte den lilla uppskalad)
const BALL9 = ['..ooooo..', '.oaaaaao.', 'oaWWaaamo', 'oaWaaaamo', 'oaaaaammo', 'oaaaammbo', 'oammmbbbo', '.obbbbbo.', '..ooooo..'];
let morkt = false;   // gruvan och kärret: Lyktbollarna lyser starkare där
function ball(c, x, y, skin, alpha = 1, z = 1) {
  const lys = BALLS[skin]?.lys;
  if (lys && alpha > 0.3) { const p = Math.sin(G.t * 3) * 0.12; glow(c, x, y, (morkt ? 20 : 10) * z * (1 + p * 0.5), lys, (morkt ? 2.8 : 1.4) * alpha * (1 + p)); glow(c, x, y, (morkt ? 7 : 5) * z, '#fff8ec', (morkt ? 1.8 : 1) * alpha); }
  if (z === 1) return drawBall(c, x, y, skin, alpha);
  const B = BALLS[skin] || BALLS.vit, X = Math.round(x) - 4, Y = Math.round(y) - 4;
  const col = { o: B.o, a: B.a, b: B.b, m: mixc(B.a, B.b, 0.5), W: PAL.white };
  c.save(); c.globalAlpha = alpha;
  if (alpha >= 1) { rect(c, X + 2, Y + 8, 7, 2, PAL.shadow); rect(c, X + 7, Y + 6, 2, 2, PAL.shadow); }
  BALL9.forEach((r, j) => { for (let i = 0; i < 9; i++) if (col[r[i]]) rect(c, X + i, Y + j, 1, 1, col[r[i]]); });
  if (B.dots) { rect(c, X + 5, Y + 2, 1, 1, B.dots); rect(c, X + 3, Y + 5, 1, 1, B.dots); rect(c, X + 6, Y + 5, 1, 1, B.dots); }
  c.restore();
}
function hand(c, x, y) {
  const rows = ['..kk....', '.kcck...', '.kcck...', '.kcckkk.', 'kkcccckk', 'kccccccck', 'kccccccck', '.kcccccck', '..kccccck', '...kkkkk.'];
  const P2 = { k: PAL.for0, c: PAL.cr0 };
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (P2[r[i]]) rect(c, x - 3 + i, y + j, 1, 1, P2[r[i]]); });
}
function previewBounce(a, p) {
  const b = cloneBall(P.ball), ev = [], path = [];
  if (!shoot(P.C, b, a, p, fx())) return path;
  for (let i = 0; i < 240 * 3 && b.moving; i++) {
    step(P.C, b, fx(), ev);
    if (i % 3 === 0) path.push(b.x, b.y);
    if (ev.some((e) => ['wood', 'stone', 'tree', 'mush', 'spin'].includes(e.t))) { for (let k = 0; k < 240 * 0.25 && b.moving; k++) { step(P.C, b, fx(), ev); if (k % 3 === 0) path.push(b.x, b.y); } break; }
    if (b.inTunnel || ev.some((e) => e.t === 'water' || e.t === 'cup')) break;
  }
  return path;
}

// ---------- överst och nederst ----------
function hud(c, topH, botH) {
  const h = P.hole, b = P.ball, x = V.cx, w = V.cw;
  // överst: hålets skylt
  panel(c, 2, V.top + 1, V.W - 4, 27, 'plank');
  const pt = P.opts.party, label = P.opts.daily ? L(['Today\'s hole', 'Dagens hål']) : pt ? `${pt.name} · ${L(h.name)}` : L(h.name);
  if (pt) drawBall(c, x + 8, V.top + 9, pt.skin, 1, 1);
  text(c, label, x + (pt ? 14 : 10), V.top + 5, { color: pt ? pt.col : PAL.cr0, shadow: PAL.wd4 });
  if (pt) text(c, L(['Hole {0}/{1} · par {2}', 'Hål {0}/{1} · par {2}'], pt.nr, pt.av, h.par), x + 10, V.top + 16, { color: PAL.au0 });
  else text(c, P.opts.daily ? L(['No. {0} · par {1}', 'Nr {0} · par {1}'], h.n, h.par) : L(['Hole {0} · par {1}', 'Hål {0} · par {1}'], h.n, h.par), x + 10, V.top + 16, { color: PAL.au0 });
  const sx = x + w - 10;
  text(c, L(['Strokes {0}', 'Slag {0}'], b.strokes), sx - 46, V.top + 5, { align: 'r', color: PAL.cr0, shadow: PAL.wd4 });
  const bump = G.coneBump && G.t - G.coneBump < 0.18 ? -2 : 0, shownC = G.conesShown ? G.conesShown() : S.cones;
  icon(c, 'kotte', sx - 40, V.top + 3 + bump);
  text(c, String(shownC), sx, V.top + 8 + bump, { align: 'r', color: PAL.au0, shadow: PAL.wd4 });
  (G.anchor ||= {}).cones = { x: sx - 40, y: V.top + 3, w: 16, h: 16 };
  // vinden på Grantoppen: pil, ord och styrka under skylten
  if (P.C.wind) {
    const wx = x + 4, wy = V.top + 31, wa = P.C.wind.a + Math.sin(G.t * 3) * 0.08, n = P.C.wind.s < 33 ? 1 : P.C.wind.s < 40 ? 2 : 3;
    rect(c, wx, wy, 62, 13, 'rgba(13,22,15,0.6)');
    for (let k = -4; k <= 4; k++) rect(c, wx + 8 + Math.cos(wa) * k, wy + 6 + Math.sin(wa) * k, 1, 1, PAL.cr0);
    for (const s of [-1, 1]) for (let k = 1; k <= 3; k++) rect(c, wx + 8 + Math.cos(wa) * 4 - Math.cos(wa + s * 0.7) * k, wy + 6 + Math.sin(wa) * 4 - Math.sin(wa + s * 0.7) * k, 1, 1, PAL.cr0);
    text(c, L(['Wind', 'Vind']), wx + 16, wy + 3, { color: PAL.cr0 });
    for (let i = 0; i < 3; i++) rect(c, wx + 48 + i * 4, wy + 10 - (i + 1) * 2, 3, (i + 1) * 2, i < n ? PAL.au1 : 'rgba(246,248,230,0.25)');
  }
  if (P.ghost) { const gs = P.ghost.ball.sunk ? P.ghost.ball.strokes : null; text(c, L(['Ghost {0}: {1}', 'Spöke {0}: {1}'], P.ghost.name, gs ?? '…'), sx - 46, V.top + 16, { align: 'r', color: '#d8d2ff' }); }
  // nederst: klubba, kraft och meny
  const by = V.H - V.bot - 40;
  panel(c, 2, by, V.W - 4, 38, 'moss');
  const clubOk = !P.opts.daily && !pt;
  iconButton(c, x + 6, by + 8, 'club', () => { if (clubOk) G.show('clubs'); else say1(pt ? L(['Everyone plays with the Old Putter when you play together.', 'Alla spelar med Gamla puttern när ni spelar tillsammans.']) : L(['Everyone plays today\'s hole with the Old Putter.', 'Alla spelar dagens hål med Gamla puttern.'])); }, { size: 24 });
  iconButton(c, x + w - 30, by + 8, 'pause', () => G.show('pause'), { size: 24 });
  const mx = x + 36, mw = w - 72;
  if (P.aim) {
    text(c, L(['Power', 'Kraft']), mx + mw / 2, by + 5, { align: 'c', color: PAL.cr1 });
    rect(c, mx, by + 17, mw, 10, PAL.for0); rect(c, mx + 1, by + 18, mw - 2, 8, PAL.for2);
    const f = Math.round((mw - 2) * P.aim.power);
    for (let i = 0; i < f; i++) rect(c, mx + 1 + i, by + 18, 1, 8, i / (mw - 2) > 0.85 ? PAL.rd1 : i / (mw - 2) > 0.6 ? PAL.au1 : PAL.gr3);
    for (let i = 1; i < 10; i++) rect(c, mx + Math.round((mw * i) / 10), by + 18, 1, 2, PAL.for0);
    if (G.anchor) G.anchor.power = { x: mx, y: by + 14, w: mw, h: 16 };
  } else {
    const cl = CLUBS[P.club];
    text(c, L(cl.name), mx + mw / 2, by + 7, { align: 'c', color: PAL.au0 });
    const tip = b.moving ? L(['Rolling …', 'Rullar …']) : P.done ? '' : P.opts.daily ? L(['Same hole for everyone today', 'Samma hål för alla i dag']) : L(['Drag back from the ball', 'Dra bakåt från bollen']);
    text(c, tip, mx + mw / 2, by + 20, { align: 'c', color: PAL.cr2 });
  }
  // nytt på det här hålet
  if (P.tip && !P.done && G.guide !== 1) {
    const tw = Math.min(w - 24, 220), tx = Math.round(V.W / 2 - tw / 2), th = 30, ty = by - th - 6;
    panel(c, tx, ty, tw, th, 'birch');
    icon(c, 'info', tx + 4, ty + 6);
    para(c, L(P.tip), tx + 22, ty + 5, tw - 26, { color: PAL.for1 });
  }
  // hålets tre utmaningar före första slaget (när spelaren har kommit igång: hålet spelat förut eller tre hål klara)
  else if (P.chal && !P.done && !P.shots.length && !b.moving && !P.aim && G.guide !== 1 && (S.holes[P.hole.id] || Object.keys(S.holes).length >= 3)) {
    const tw = Math.min(w - 24, 200), tx = Math.round(V.W / 2 - tw / 2), th = 44, ty = by - th - 6;
    panel(c, tx, ty, tw, th, 'birch');
    drawChalList(c, P.chal, P.hole.id, tx + 6, ty + 6, tw - 12);
  }
  // guidens steg på spelskärmen
  if (G.guide === 1 && !P.aim && !b.moving) guideBubble(c, L(['Drag back from the ball to aim.', 'Dra bakåt från bollen för att sikta.']), topH + 6);
  if (G.guide === 1 && P.aim) guideBubble(c, L(['Longer drag, harder putt. Let go to putt!', 'Längre drag, hårdare slag. Släpp för att slå!']), by - 34);
}
function guideBubble(c, msg, y) {
  const tw = Math.min(V.cw - 24, 220), tx = Math.round(V.W / 2 - tw / 2), th = 26;
  panel(c, tx, y, tw, th, 'birch');
  drawMossGuide(c, tx + 10, y + 23, G.t);
  para(c, msg, tx + 20, y + 4, tw - 66, { color: PAL.for1 });
  button(c, tx + tw - 38, y + 5, 34, 16, L(['Skip', 'Hoppa']), () => G.guideSkip?.(), { kind: 'cream' });
}
export const _play = () => P;
export const _shoot = (a, p) => { if (P && !P.ball.moving && !P.done) doShot(a, p); };   // för proven (tools/shot.mjs)
