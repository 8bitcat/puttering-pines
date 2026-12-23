// Mossfolkets by (s6 i apprapporten, 2026-12-20): när gruvan är lagad vill mossfolket bygga en by runt stugan på
// startskärmen. Spelaren lägger kottar på lyktor, bänkar och hus (11 byggen, 1 720 kottar), i valfri ordning. Ger
// kottarna ett mål när alla delar är lagade. Allt ritas i kod i Drömgården-stilen: ljus uppifrån vänster, 3–5 toner
// per material, sel-out-kontur (mörkare ton av grannfärgen, aldrig svart) och markskugga.
//   S.by = { <id>: 1 }      byggt
//   drawVillage(c, L, t)    ritar byn i startskärmens scen (L = vista.js homeLayout)
//   registerBy(M)           rutan «Mossfolkets by»
import { PAL, V, rect, mixc, glow } from './gfx.js';
import { text, para } from './font.js';
import { button, modal, scroll, endScroll } from './ui.js';
import { G, say1 } from './app.js';
import { L } from './i18n.js';
import { S, persist } from './state.js';
import { play } from './sound.js';

// ---------- byggena: id, namn, kostnad, läge (andel av ängens bredd/höjd, fot mitt under) ----------
export const BYGGEN = [
  { id: 'lykta', name: ['Lantern', 'Lykta'], cost: 30, fx: 0.47, fy: 0.07 },
  { id: 'bank', name: ['Bench', 'Bänk'], cost: 50, fx: 0.33, fy: 0.12 },
  { id: 'rabatt', name: ['Flower bed', 'Blomrabatt'], cost: 60, fx: 0.56, fy: 0.98 },
  { id: 'ved', name: ['Woodpile', 'Vedtrave'], cost: 80, fx: 0.05, fy: 0.27 },
  { id: 'ring', name: ['Mushroom ring', 'Svampring'], cost: 100, fx: 0.64, fy: 0.13 },
  { id: 'brunn', name: ['Well', 'Brunn'], cost: 140, fx: 0.06, fy: 0.62 },
  { id: 'svamphus', name: ['Mushroom house', 'Svamphus'], cost: 180, fx: 0.57, fy: 0.05 },
  { id: 'land', name: ['Vegetable patch', 'Trädgårdsland'], cost: 200, fx: 0.83, fy: 0.97 },
  { id: 'stubbhus', name: ['Stump house', 'Stubbhus'], cost: 240, fx: 0.76, fy: 0.05 },
  { id: 'ekollon', name: ['Acorn house', 'Ekollonhus'], cost: 280, fx: 0.94, fy: 0.80 },
  { id: 'torn', name: ['Lookout tower', 'Utkikstorn'], cost: 360, fx: 0.89, fy: 0.06 },
];
export const BY_TOTAL = BYGGEN.reduce((s, b) => s + b.cost, 0);
export const byOpen = () => !!S.repaired?.mine;
export const byBuilt = () => BYGGEN.filter((b) => S.by?.[b.id]).length;
export const byNext = () => BYGGEN.find((b) => !S.by?.[b.id]) || null;     // billigaste som inte är byggt (listan är sorterad)
export const byCanBuild = () => byOpen() && BYGGEN.some((b) => !S.by?.[b.id] && S.cones >= b.cost);

export function build(id) {
  const b = BYGGEN.find((x) => x.id === id);
  if (!b || !byOpen() || S.by?.[id] || S.cones < b.cost) return false;
  S.cones -= b.cost; S.by = { ...(S.by || {}), [id]: 1 }; persist();
  pop = { id, t: G.t };
  return true;
}
let pop = null;   // senast byggt: hoppar upp med gnistor på startskärmen

// ---------- pixelbuffert med sel-out-kontur ----------
const OUT = '#2a1c1e';
function spr(w, h, paint) {
  const p = new Array(w * h).fill(null);
  const g = {
    set(x, y, c) { x = Math.round(x); y = Math.round(y); if (c && x >= 0 && y >= 0 && x < w && y < h) p[y * w + x] = c; },
    fill(x, y, ww, hh, c) { for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) g.set(x + i, y + j, c); },
    ell(cx, cy, rx, ry, f, y0 = -1e9, y1 = 1e9) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (y < y0 || y > y1) continue;
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 1) g.set(x, y, f(nx, ny, x, y));
      }
    },
    get: (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? p[y * w + x] : null),
  };
  paint(g);
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = w + 2; cv.height = h + 2;
  const c = cv.getContext('2d');
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    if (g.get(x, y)) continue;
    const n = g.get(x, y + 1) || g.get(x, y - 1) || g.get(x - 1, y) || g.get(x + 1, y);
    if (n) { c.fillStyle = mixc(n, OUT, 0.72); c.fillRect(x + 1, y + 1, 1, 1); }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = p[y * w + x]; if (v) { c.fillStyle = v; c.fillRect(x + 1, y + 1, 1, 1); } }
  return cv;
}
const WIN = '#ffd870', WIN2 = '#fff6c8';

// varje bygge: bild + var ljusen sitter (för glöden) + var en flagga/rök sitter
const ART = {
  lykta: () => ({ im: spr(5, 15, (g) => {
    g.fill(2, 5, 1, 10, PAL.wd2); g.fill(1, 5, 1, 10, PAL.wd1);
    g.fill(0, 0, 5, 1, PAL.st3); g.fill(1, 1, 3, 1, PAL.st2);
    g.fill(1, 2, 3, 3, WIN); g.set(1, 2, WIN2); g.set(2, 3, WIN2);
    g.fill(0, 5, 5, 1, PAL.st3); g.fill(1, 14, 3, 1, PAL.wd3);
  }), lights: [[3, 4, 11]] }),
  bank: () => ({ im: spr(15, 8, (g) => {
    g.fill(1, 0, 13, 1, PAL.wd0); g.fill(1, 1, 13, 1, PAL.wd1);       // ryggstöd
    g.fill(2, 2, 1, 2, PAL.wd2); g.fill(12, 2, 1, 2, PAL.wd2);
    g.fill(0, 4, 15, 1, PAL.wd0); g.fill(0, 5, 15, 1, PAL.wd2);        // sits
    g.fill(1, 6, 2, 2, PAL.wd3); g.fill(12, 6, 2, 2, PAL.wd3);         // ben
    g.set(6, 4, PAL.wd1); g.set(9, 1, PAL.wd2);
  }) }),
  rabatt: () => ({ im: spr(18, 7, (g) => {
    g.fill(1, 3, 16, 2, PAL.wd3); g.fill(1, 3, 16, 1, PAL.wd2);
    for (let i = 0; i < 6; i++) { g.fill(i * 3, 5, 3, 2, i % 2 ? PAL.st2 : PAL.st1); g.set(i * 3, 5, PAL.st0); }
    const fl = [PAL.rd1, PAL.au1, PAL.cr0, PAL.wa1, PAL.rd0, PAL.au1, '#c88ae0'];
    for (let i = 0; i < 7; i++) { const x = 2 + i * 2; g.set(x, 2, PAL.gr1); g.set(x, 1 + (i % 2), fl[i]); if (i % 2 === 0) g.set(x, 0, mixc(fl[i], PAL.cr0, 0.4)); }
  }) }),
  ved: () => ({ im: spr(14, 10, (g) => {
    const log = (cx, cy) => g.ell(cx, cy, 2.6, 2.6, (nx, ny) => { const d = nx * nx + ny * ny; return d > 0.62 ? (nx + ny < -0.3 ? PAL.wd2 : PAL.wd3) : d > 0.3 ? PAL.sa1 : d > 0.08 ? PAL.sa2 : PAL.sa1; });
    log(2.5, 7.5); log(7, 7.5); log(11.5, 7.5); log(4.8, 3.6); log(9.3, 3.6);
    g.fill(6, 0, 2, 1, PAL.gr2);
  }) }),
  ring: () => ({ im: spr(21, 8, (g) => {
    const pos = [[2, 4], [6, 1], [12, 0], [17, 2], [15, 5], [8, 5]];
    pos.forEach(([x, y], i) => {
      const cap = i % 3 === 1 ? PAL.wd1 : PAL.rd1;
      g.fill(x, y + 2, 1, 2, PAL.cr1); g.set(x + 1, y + 2, PAL.cr2);
      g.fill(x - 1, y + 1, 3, 1, mixc(cap, OUT, 0.3)); g.fill(x - 1, y, 3, 1, cap); g.set(x - 1, y, mixc(cap, PAL.cr0, 0.45));
      if (cap === PAL.rd1) g.set(x + 1, y, PAL.cr0);
    });
  }), lights: [] }),
  brunn: () => ({ im: spr(14, 17, (g) => {
    g.fill(2, 0, 10, 1, PAL.rd2); g.fill(1, 1, 12, 1, PAL.rd1); g.fill(0, 2, 14, 1, PAL.rd2); g.fill(1, 1, 3, 1, PAL.rd0);   // tak
    g.fill(1, 3, 1, 8, PAL.wd2); g.fill(12, 3, 1, 8, PAL.wd3); g.fill(2, 4, 10, 1, PAL.wd2);                                    // stolpar + vev
    g.fill(7, 5, 1, 3, PAL.wd4); g.fill(6, 8, 3, 2, PAL.st2); g.set(6, 8, PAL.st1);                                               // rep + hink
    g.ell(7, 13.5, 7, 3.5, (nx, ny, x, y) => { if (ny < -0.3 && Math.abs(nx) < 0.7) return ny < -0.6 ? PAL.st3 : PAL.wa4; const j = (x + (y >> 1) % 2 * 2) % 5 === 0 || y === 14; return j ? PAL.st3 : nx < -0.3 ? PAL.st0 : ny > 0.5 ? PAL.st2 : PAL.st1; });
  }) }),
  svamphus: () => ({ im: spr(20, 23, (g) => {
    g.fill(4, 9, 12, 13, PAL.cr1); g.fill(13, 9, 3, 13, PAL.cr2); g.fill(4, 9, 1, 13, PAL.cr0); g.fill(4, 22, 12, 1, PAL.cr3);   // fot/vägg
    g.fill(8, 15, 4, 7, PAL.wd3); g.fill(9, 14, 2, 1, PAL.wd3); g.set(8, 15, PAL.wd2); g.set(10, 18, PAL.au2);                  // dörr
    g.fill(5, 11, 2, 2, WIN); g.fill(13, 12, 2, 2, WIN); g.set(5, 11, WIN2);                                                       // fönster
    g.ell(10, 8, 10, 8, (nx, ny) => (ny > 0.15 ? null : nx < -0.35 && ny < -0.3 ? PAL.rd0 : ny > -0.15 || nx > 0.55 ? PAL.rd2 : PAL.rd1));
    g.fill(1, 8, 18, 1, PAL.cr2);
    [[5, 3], [10, 1], [14, 4], [8, 5], [16, 7], [3, 6]].forEach(([x, y]) => { g.set(x, y, PAL.cr0); g.set(x + 1, y, PAL.cr1); });
  }), lights: [[6, 12, 9], [14, 13, 8]] }),
  land: () => ({ im: spr(21, 8, (g) => {
    g.fill(0, 3, 21, 5, PAL.wd3); for (let r = 0; r < 3; r++) g.fill(0, 4 + r * 1.5, 21, 1, PAL.wd2);
    for (let i = 0; i < 6; i++) { const x = 1 + i * 3.5; g.set(x, 2, PAL.gr3); g.set(x + 1, 1, PAL.gr2); g.set(x, 3, PAL.wd1); }   // morötter
    for (let i = 0; i < 4; i++) { const x = 3 + i * 5; g.fill(x, 4, 3, 2, PAL.gr2); g.set(x, 4, PAL.gr4); }                         // kål
  }) }),
  stubbhus: () => ({ im: spr(18, 20, (g) => {
    g.fill(13, 0, 2, 4, PAL.st2); g.set(13, 0, PAL.st1);                                                          // skorsten
    g.fill(2, 5, 14, 14, PAL.wd2); g.fill(2, 5, 3, 14, PAL.wd1); g.fill(14, 5, 2, 14, PAL.wd3);
    for (const x of [6, 9, 12]) g.fill(x, 7, 1, 12, PAL.wd3);
    g.fill(1, 18, 16, 2, PAL.wd3); g.set(0, 19, PAL.wd3); g.set(17, 19, PAL.wd3);                               // rötter
    g.ell(9, 5, 7.5, 2.5, (nx, ny) => { const d = nx * nx + ny * ny; return d > 0.7 ? PAL.gr2 : d > 0.35 ? PAL.wd0 : PAL.sa1; });
    g.fill(7, 12, 4, 7, PAL.wd4); g.fill(8, 11, 2, 1, PAL.wd4); g.set(10, 15, PAL.au2);                         // dörr
    g.ell(12.5, 9.5, 1.6, 1.6, () => WIN); g.set(12, 9, WIN2);
    g.fill(3, 4, 3, 1, PAL.gr3); g.set(4, 3, PAL.gr3);
  }), lights: [[13, 10, 8]], smoke: [14, 0] }),
  ekollon: () => ({ im: spr(16, 21, (g) => {
    g.ell(8, 13, 7, 8, (nx, ny) => (ny < -0.45 ? null : nx < -0.45 ? PAL.wd0 : nx > 0.45 ? PAL.wd2 : PAL.wd1));
    g.ell(8, 6, 8, 5, (nx, ny, x, y) => (ny > 0.5 ? null : y % 3 === 0 || (x + (Math.floor(y / 3) & 1) * 2) % 4 === 0 ? PAL.wd4 : nx < -0.3 && ny < 0 ? PAL.wd2 : PAL.wd3));
    g.fill(7, 0, 2, 2, PAL.wd3); g.set(8, 0, PAL.wd2);
    g.fill(6, 15, 4, 6, PAL.wd4); g.fill(7, 14, 2, 1, PAL.wd4); g.set(9, 17, PAL.au2);
    g.fill(10, 10, 2, 2, WIN); g.set(10, 10, WIN2);
  }), lights: [[11, 11, 8]] }),
  torn: () => ({ im: spr(14, 36, (g) => {
    g.fill(6, 0, 1, 6, PAL.wd3);                                                         // flaggstång
    g.fill(1, 6, 12, 1, PAL.rd2); g.fill(2, 5, 10, 1, PAL.rd1); g.fill(4, 4, 6, 1, PAL.rd1); g.fill(5, 3, 4, 1, PAL.rd0);   // tak
    g.fill(2, 7, 10, 6, PAL.wd2); g.fill(2, 7, 2, 6, PAL.wd1); g.fill(10, 7, 2, 6, PAL.wd3);
    g.fill(5, 8, 4, 3, WIN); g.set(5, 8, WIN2);
    g.fill(0, 13, 14, 2, PAL.wd1); g.fill(0, 13, 14, 1, PAL.wd0);                      // plattform
    g.fill(1, 15, 2, 21, PAL.wd2); g.fill(11, 15, 2, 21, PAL.wd3);                     // ben
    for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) g.set(3 + i, 17 + k * 6 + (k % 2 ? 7 - i : i) * 0.6, PAL.wd3);   // kryss
    g.fill(3, 33, 8, 1, PAL.wd3);
  }), lights: [[7, 10, 10]], flag: [7, 0] }),
};
const art = {};
const getArt = (id) => (art[id] ??= ART[id]());

// skylten «Mossbyn» syns när byn är öppen, och den går att trycka på
const sign = () => (art._sign ??= { im: spr(13, 13, (g) => {
  g.fill(6, 5, 1, 8, PAL.wd3); g.fill(5, 5, 1, 8, PAL.wd2);
  g.fill(0, 0, 13, 6, PAL.wd1); g.fill(0, 0, 13, 1, PAL.wd0); g.fill(0, 5, 13, 1, PAL.wd3);
  g.fill(2, 2, 2, 2, PAL.wd3); g.set(2, 2, PAL.wd2);                      // kotte
  for (let i = 0; i < 6; i++) g.set(5 + i, 2 + (i % 2), PAL.wd3);           // «text»
  g.set(12, 1, PAL.gr3); g.set(11, 0, PAL.gr2);
}) });

export function villagePos(L, b) { return { x: Math.round(L.x + L.w * b.fx), y: Math.round(L.gy + L.mh * b.fy) }; }
export function signPos(L) { return { x: Math.round(L.x + L.w * 0.27), y: Math.round(L.gy + L.mh * 0.3) }; }

// ---------- ritas i startskärmens scen ----------
export function drawVillage(c, L, t) {
  if (!byOpen()) return;
  const fl = (s) => 1 + Math.sin(t * 9 + s) * 0.12 + Math.sin(t * 23 + s * 3) * 0.08;
  const list = BYGGEN.filter((b) => S.by?.[b.id]).map((b) => ({ b, ...villagePos(L, b) })).sort((a, b) => a.y - b.y);
  for (const { b, x, y } of list) {
    const a = getArt(b.id); if (!a.im) continue;
    const w = a.im.width, h = a.im.height;
    let sy = 1;
    if (pop?.id === b.id) { const k = (t - pop.t) / 0.7; if (k < 1) sy = k < 0.6 ? k / 0.6 * 1.2 : 1.2 - (k - 0.6) / 0.4 * 0.2; else pop = { ...pop, done: true }; }
    rect(c, x - Math.round(w / 2) + 1, y - 1, w - 2, 2, PAL.shadow);
    if (sy === 1) c.drawImage(a.im, x - Math.floor(w / 2), y - h + 1);
    else { const hh = Math.max(1, Math.round(h * sy)); c.drawImage(a.im, 0, 0, w, h, x - Math.floor(w / 2), y - hh + 1, w, hh); }
    for (const [lx, ly, r] of a.lights || []) glow(c, x - Math.floor(w / 2) + lx, y - h + 1 + ly, r, '#ffc060', 1.1 * fl(lx + ly));
    if (a.smoke) for (let i = 0; i < 4; i++) {
      const k = ((t * 0.25 + i / 4) % 1), rr = 1 + k * 2;
      c.globalAlpha = 0.5 * (1 - k);
      rect(c, x - Math.floor(w / 2) + a.smoke[0] + Math.sin(t + i * 2) * 1.5 + k * 6 - rr, y - h + a.smoke[1] - k * 16 - rr, rr * 2, rr * 1.5, '#c8b8c8');
      c.globalAlpha = 1;
    }
    if (a.flag) { const fx = x - Math.floor(w / 2) + a.flag[0], fy = y - h + 1 + a.flag[1], wv = Math.round(Math.sin(t * 5) * 0.8); rect(c, fx, fy, 4, 1, PAL.au1); rect(c, fx, fy + 1, 3 + wv, 1, PAL.au2); }
    if (pop?.id === b.id && t - pop.t < 1.6) for (let i = 0; i < 10; i++) { const an = i * 0.63 + t * 2, rr = 4 + (t - pop.t) * 18; rect(c, x + Math.cos(an) * rr, y - h / 2 + Math.sin(an) * rr * 0.6, 1, 1, [PAL.au1, PAL.cr0, PAL.gr4][i % 3]); }
  }
  // skylten vid stugan, med en prick när något går att bygga
  const s = sign(), p = signPos(L);
  if (s.im) {
    rect(c, p.x - 4, p.y - 1, 8, 2, PAL.shadow);
    c.drawImage(s.im, p.x - 7, p.y - s.im.height + 1);
    if (byCanBuild()) { const bob = Math.round(Math.sin(t * 4)); rect(c, p.x + 5, p.y - 16 + bob, 3, 3, PAL.rd1); rect(c, p.x + 5, p.y - 16 + bob, 1, 1, PAL.rd0); }
  }
}
// var man trycker för att öppna byn (skylten och området runt den)
export function villageHit(L) { const p = signPos(L); return { x: p.x - 10, y: p.y - 18, w: 22, h: 22 }; }

// ---------- rutan ----------
export function registerBy(M) {
  M.by = (c, d) => {
    const n = byBuilt(), all = n === BYGGEN.length;
    const r = modal(c, 238, Math.min(344, V.H - V.top - V.bot - 30), L(['Moss Folk Village', 'Mossfolkets by']), G.close);
    let y = r.y;
    para(c, d?.intro ? L(['The moss folk want to build a village around the cabin! Spend pinecones on lanterns, benches and houses.', 'Mossfolket vill bygga en by runt stugan! Lägg kottar på lyktor, bänkar och hus.'])
      : all ? L(['The village is complete. The moss folk thank you!', 'Byn är klar. Mossfolket tackar dig!']) : L(['Spend pinecones on the village. Everything you build stands by the cabin.', 'Lägg kottar på byn. Allt du bygger står vid stugan.']), r.x + 2, y, r.w - 4, { color: PAL.for1, align: 'c' });
    y += 22;
    text(c, L(['{0}/{1} built', '{0}/{1} byggt'], n, BYGGEN.length), r.x + 2, y, { color: PAL.wd3 });
    text(c, L(['{0} pinecones', '{0} kottar'], S.cones), r.x + r.w - 2, y, { align: 'r', color: PAL.wd3 });
    y += 12;
    const rowH = 42, off = scroll(c, 'by', r.x, y, r.w, r.y + r.h - y, BYGGEN.length * rowH);
    BYGGEN.forEach((b, i) => {
      const yy = y + i * rowH - off, own = !!S.by?.[b.id], can = !own && S.cones >= b.cost;
      rect(c, r.x, yy, r.w - 4, rowH - 3, own ? 'rgba(79,138,60,0.18)' : i % 2 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.15)');
      const a = getArt(b.id);
      if (a.im) { const s = a.im.height > rowH - 4 ? 0 : 1; if (s) c.drawImage(a.im, r.x + 20 - Math.floor(a.im.width / 2), yy + rowH - 5 - a.im.height); else c.drawImage(a.im, 0, a.im.height - (rowH - 4), a.im.width, rowH - 4, r.x + 20 - Math.floor(a.im.width / 2), yy, a.im.width, rowH - 4); }
      text(c, L(b.name), r.x + 42, yy + 10, { color: own ? PAL.gr0 : PAL.wd3 });
      text(c, own ? L(['Built ✓', 'Byggt ✓']) : L(['{0} pinecones', '{0} kottar'], b.cost), r.x + 42, yy + 22, { color: own ? PAL.gr0 : PAL.for1 });
      if (!own) (G.anchor ||= {})['by_' + b.id] = { x: r.x + r.w - 64, y: yy + 9, w: 56, h: 20 };
      if (!own) button(c, r.x + r.w - 64, yy + 9, 56, 20, L(['Build', 'Bygg']), () => {
        if (build(b.id)) {
          play('kop'); G.st8('by_bygg'); G.st8('by_' + b.id);
          G.close();
          if (byBuilt() === BYGGEN.length) { play('trofe'); G.st8('by_klar'); G.show('reward', { icon: 'star', title: L(['The village is complete!', 'Byn är klar!']), body: L(['The moss folk light every lantern for you.', 'Mossfolket tänder alla lyktor för dig.']) }); }
        } else { play('fel'); say1(L(['{0} more pinecones. Sink balls in few strokes to earn more.', '{0} kottar till. Sänk bollen på få slag för fler.'], b.cost - S.cones)); }
      }, { kind: can ? 'gold' : 'dark', icon: 'hammer' });
    });
    endScroll(c);
  };
}
