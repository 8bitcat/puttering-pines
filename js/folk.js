// Figurerna: mossfolket (parkens maskotar), banvakten på banan och folket på startskärmen.
// Mossfolket och den lilla banvakten ritas pixel för pixel i små rutnät med tre–fyra toners skuggning (ljus uppe till
// vänster) och en 1 px sel-out-kontur: en mörkare ton av grannfärgen, som i Cafe Tycoon (js/cafe-art.js outlined()).
// Startskärmens stora banvakt och besökarna ritas här också (figGrid, 20×40, 2026-12-19 i stället för den kopierade figurmotorn).
// Allt cachas som små canvas per utseende och bildruta.
import { PAL, rect, hash2 } from './gfx.js';

// ---------- färger som heltal 0xRRGGBB ----------
const css = (c) => '#' + (c & 0xffffff).toString(16).padStart(6, '0');
function mul(c, f) { return ((Math.min(255, ((c >> 16) & 255) * f) | 0) << 16) | ((Math.min(255, ((c >> 8) & 255) * f) | 0) << 8) | (Math.min(255, (c & 255) * f) | 0); }
function mix(a, b, t) { const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255; return (((ar + (((b >> 16) & 255) - ar) * t) | 0) << 16) | (((ag + (((b >> 8) & 255) - ag) * t) | 0) << 8) | ((ab + ((b & 255) - ab) * t) | 0); }
const INK = 0x101a12;

// ---------- pixelrutnät ----------
const grid = (w, h) => ({ w, h, d: new Int32Array(w * h).fill(-1) });
const gset = (G, x, y, c) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < G.w && y < G.h) G.d[y * G.w + x] = c; };
const gget = (G, x, y) => (x >= 0 && y >= 0 && x < G.w && y < G.h ? G.d[y * G.w + x] : -1);
// 1 px kontur runt figuren i en mörk ton av grannpixeln
function outlined(G, ink = INK) {
  const O = grid(G.w + 2, G.h + 2);
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) O.d[(y + 1) * O.w + x + 1] = G.d[y * G.w + x];
  const src = O.d.slice();
  for (let y = 0; y < O.h; y++) for (let x = 0; x < O.w; x++) {
    if (src[y * O.w + x] !== -1) continue;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= O.w || yy >= O.h) continue;
      const n = src[yy * O.w + xx];
      if (n === -1) continue;
      O.d[y * O.w + x] = mix(mul(n, 0.4), ink, 0.5);
      break;
    }
  }
  return O;
}
function toCanvas(G, flip = false) {
  const k = document.createElement('canvas'); k.width = G.w; k.height = G.h;
  const g = k.getContext('2d'), im = g.createImageData(G.w, G.h);
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
    const v = G.d[y * G.w + (flip ? G.w - 1 - x : x)];
    if (v === -1) continue;
    const i = (y * G.w + x) * 4;
    im.data[i] = (v >> 16) & 255; im.data[i + 1] = (v >> 8) & 255; im.data[i + 2] = v & 255; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return k;
}
const CACHE = new Map();
function cached(key, make) { let v = CACHE.get(key); if (!v) { v = make(); CACHE.set(key, v); } return v; }
const ok = typeof document !== 'undefined';

// =====================================================================================================
// Mossfolket: runda mosstussar med stora ögon. Fem huvudbonader (grodd, flugsvamp, löv, ekollon, blomma)
// och tre mossfärger. Bildrutor: 0 står · 1 blinkar · 2 hopsjunken (guppar) · 3 jublar (armarna upp, glad mun)
// =====================================================================================================
export const MOSS_KINDS = ['sprout', 'mushroom', 'leaf', 'acorn', 'flower'];
const BODIES = [
  { hi: 0xa9da7a, base: 0x74b24f, lo: 0x4c8b3a, dk: 0x2f5f2c, sp: 0x92c862 },   // mossgrön
  { hi: 0xa2d9a2, base: 0x5ba679, lo: 0x3c7e5a, dk: 0x26583f, sp: 0x80c091 },   // blågrön
  { hi: 0xdde88c, base: 0xa6bf54, lo: 0x76923b, dk: 0x4d6429, sp: 0xc3d76a },   // lav
];
const EYE = 0x1e1a26, SHINE = 0xffffff, BLUSH = 0xf0907c, MOUTH = 0x3a1e22, TONGUE = 0xd0503e;
const FOOT = 0x6e4a2a, FOOT2 = 0x4a301a;

function mossGrid(kind, bi, frame) {
  const B = BODIES[bi % BODIES.length], G = grid(14, 17);
  const sq = frame === 2, cheer = frame === 3;
  const cx = 7, cy = sq ? 11.5 : 11, rx = sq ? 6.6 : 6, ry = sq ? 4.6 : 5.1;
  const seed = bi * 7 + MOSS_KINDS.indexOf(kind);
  // kroppen: ljus uppe till vänster, mörk kant nertill, mossfjun
  for (let y = 0; y < 17; y++) for (let x = 0; x < 14; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, r2 = nx * nx + ny * ny;
    if (r2 > 1) {
      if (r2 < 1.22 && ny < -0.35 && hash2(x, y, 31 + seed) % 3 === 0) gset(G, x, y, B.hi);   // tussar överst
      continue;
    }
    const l = -0.5 * nx - 0.85 * ny;
    let c;
    if (l > 0.5) c = B.hi;
    else if (l > -0.36) c = B.base;
    else c = B.lo;
    if (r2 > 0.72 && ny > 0.45) c = B.dk;
    gset(G, x, y, c);
  }
  // mossfjun: några korta strån i två toner, alltid på samma ställen
  for (const [x, y] of [[3, 13], [9, 7 + (seed % 2)], [11, 12]]) if (gget(G, x, y) === B.base) { gset(G, x, y, B.sp); gset(G, x + 1, y, B.sp); }
  const top = Math.round(cy - ry);
  // fötterna (små rötter)
  for (const fx of [3, 9]) { gset(G, fx, 16, FOOT); gset(G, fx + 1, 16, FOOT2); }
  // armarna
  const ey = Math.round(cy) - 3;
  if (cheer) {
    for (const [x, y] of [[1, ey + 1], [0, ey], [0, ey - 1]]) gset(G, x, y, y === ey - 1 ? B.hi : B.base);
    for (const [x, y] of [[12, ey + 1], [13, ey], [13, ey - 1]]) gset(G, x, y, y === ey - 1 ? B.hi : B.base);
  } else {
    gset(G, 0, ey + 4, B.lo); gset(G, 0, ey + 5, B.dk);
    gset(G, 13, ey + 4, B.lo); gset(G, 13, ey + 5, B.dk);
  }
  // ansiktet
  const L = [4, 5], R = [8, 9];
  if (frame === 1) { for (const x of [...L, ...R]) gset(G, x, ey + 2, EYE); }
  else if (cheer) { for (const [ox] of [[3], [8]]) { gset(G, ox, ey + 2, EYE); gset(G, ox + 1, ey + 1, EYE); gset(G, ox + 2, ey + 2, EYE); } }
  else {
    for (const x of [...L, ...R]) for (let y = ey; y < ey + 3; y++) gset(G, x, y, EYE);
    gset(G, 4, ey, SHINE); gset(G, 8, ey, SHINE);
  }
  gset(G, 2, ey + 3, BLUSH); gset(G, 11, ey + 3, BLUSH);
  if (cheer) { gset(G, 6, ey + 3, MOUTH); gset(G, 7, ey + 3, MOUTH); gset(G, 6, ey + 4, TONGUE); gset(G, 7, ey + 4, TONGUE); }
  else { gset(G, 6, ey + 4, MOUTH); gset(G, 7, ey + 4, MOUTH); gset(G, 5, ey + 3, mul(B.lo, 0.8)); gset(G, 8, ey + 3, mul(B.lo, 0.8)); }
  hat(G, kind, top);
  return G;
}

function hat(G, kind, ty) {
  if (kind === 'mushroom') {
    const HI = 0xf48a6a, BA = 0xdc4a36, LO = 0xa02e28, DK = 0x6e1c1c, GILL = 0xf2e2c0, GILL2 = 0xcdb894;
    for (let r = -5; r <= 0; r++) for (let x = 0; x < 14; x++) {
      const nx = (x + 0.5 - 7) / 7.2, ny = (r + 0.5) / 5.6;
      if (nx * nx + ny * ny > 1) continue;
      const l = -0.55 * nx - 0.7 * ny;
      gset(G, x, ty + r, r === 0 ? (x > 9 ? DK : LO) : l > 0.62 ? HI : l > 0.1 ? BA : LO);
    }
    for (let x = 2; x < 12; x++) gset(G, x, ty + 1, x % 2 ? GILL : GILL2);
    for (const [x, r] of [[3, -3], [7, -4], [10, -2], [5, -1], [12, -1]]) { gset(G, x, ty + r, 0xfbf6ea); }
    gset(G, 8, ty - 4, 0xfbf6ea);
  } else if (kind === 'leaf') {
    const HI = 0xe2ef86, BA = 0xb2d454, LO = 0x7aa23a, VEIN = 0x5d8a2e;
    const a = -0.42, ca = Math.cos(a), sa = Math.sin(a), lx = 7.2, ly = ty - 1.6;
    for (let y = ty - 7; y <= ty + 1; y++) for (let x = 0; x < 14; x++) {
      const dx = x + 0.5 - lx, dy = y + 0.5 - ly, u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
      const len = 7.4, wid = 2.6 * (1 - (u / len) ** 2);
      if (Math.abs(u) > len || Math.abs(v) > wid) continue;
      gset(G, x, y, Math.abs(v) < 0.5 ? VEIN : v < -0.9 ? HI : v > 1.2 ? LO : BA);
    }
    gset(G, 1, ty + 1, VEIN); gset(G, 0, ty + 2, VEIN);
  } else if (kind === 'acorn') {
    const A = 0x9a6a3a, B2 = 0x7a4e28, HI = 0xc8945a, RIM = 0x5a3618;
    for (let r = -3; r <= 1; r++) for (let x = 1; x < 13; x++) {
      const nx = (x + 0.5 - 7) / 6.3, ny = (r + 0.5) / 4;
      if (r < 1 && nx * nx + ny * ny > 1) continue;
      if (r === 1 && (x < 2 || x > 11)) continue;
      gset(G, x, ty + r, r === 1 ? RIM : (nx < -0.35 && r < -1) ? HI : (x + r) % 2 ? A : B2);
    }
    gset(G, 7, ty - 4, RIM); gset(G, 8, ty - 5, RIM); gset(G, 8, ty - 4, 0x6e4422);
  } else if (kind === 'flower') {
    const ST = 0x4f8a3c, P1 = 0xfbf6ea, P2 = 0xd9d0c4, C = 0xf2c43b, C2 = 0xc88a1c;
    for (let r = 1; r <= 3; r++) gset(G, 9, ty - r + 1, ST);
    gset(G, 10, ty - 1, 0x76b453); gset(G, 11, ty - 2, 0x76b453);
    const fx = 9, fy = ty - 4;
    for (const [dx, dy, c] of [[-1, 0, P1], [1, 0, P2], [0, -1, P1], [0, 1, P2], [-1, -1, P1], [1, 1, P2], [-1, 1, P2], [1, -1, P1]]) gset(G, fx + dx, fy + dy, c);
    gset(G, fx, fy, C); gset(G, fx + 1, fy + 1, C2);
  } else { // grodd
    const ST = 0x4f8a3c, HI = 0xb8e070, BA = 0x86c456, LO = 0x5a9a3c;
    for (let r = 0; r <= 2; r++) gset(G, 7, ty - r, ST);
    for (const [x, y, c] of [[5, -3, HI], [6, -3, BA], [4, -4, HI], [5, -4, HI], [6, -2, LO]]) gset(G, x, ty + y, c);
    for (const [x, y, c] of [[8, -3, BA], [9, -4, BA], [10, -4, HI], [9, -3, LO], [10, -5, HI]]) gset(G, x, ty + y, c);
  }
}

// figuren som canvas (16×19 med konturen); fötterna står mitt på nedersta raden
export function mossSprite(kind = 'sprout', body = 0, frame = 0, flip = false) {
  if (!ok) return null;
  if (!MOSS_KINDS.includes(kind)) kind = 'sprout';
  return cached(`m:${kind}:${body}:${frame}:${flip ? 1 : 0}`, () => toCanvas(outlined(mossGrid(kind, body, frame)), flip));
}

// o: { kind, body, t, cheer, flip, seed, scale, shadow }
// (x, y) = mitt under fötterna
export function drawMoss(c, x, y, o = {}) {
  const t = o.t || 0, seed = o.seed || 0, s = o.scale || 1;
  let frame = 0, lift = 0;
  if (o.cheer) {
    const k = (t * 2.6 + seed * 0.37) % 1;
    lift = Math.round(Math.sin(k * Math.PI) * 5);
    frame = k < 0.12 || k > 0.9 ? 2 : 3;
  } else {
    const blink = (t + seed * 1.37) % 3.9 < 0.14;
    const bob = (t * 0.8 + seed * 0.29) % 1;
    frame = blink ? 1 : bob < 0.1 ? 2 : 0;
  }
  const im = mossSprite(o.kind, o.body || 0, frame, o.flip);
  if (!im) return;
  x = Math.round(x); y = Math.round(y);
  if (o.shadow !== false) {
    const sw = Math.max(6, 10 - lift);
    rect(c, x - (sw >> 1) * s, y - s, sw * s, 2 * s, PAL.shadow);
  }
  if (s === 1) c.drawImage(im, x - 8, y - 18 - lift);
  else { c.save(); c.imageSmoothingEnabled = false; c.drawImage(im, x - 8 * s, y - (18 + lift) * s, im.width * s, im.height * s); c.restore(); }
}

// mossgubbe som pratar (guiden): stilla, blinkar och guppar
export function drawMossGuide(c, x, y, t, scale = 1) { drawMoss(c, x, y, { kind: 'sprout', body: 0, t, seed: 3, scale, shadow: false }); }

// åskådarna vid hålet (play.js). Samma platser som förut: course.js spectators(). z = banans zoom: figurerna behåller
// sin storlek och står mitt på sin ruta med fötterna strax nedanför den.
export function drawSpectators(c, list, ox, oy, t, cheer, z = 1) {
  for (const [i, s] of list.entries()) {
    const h = hash2(s.tx, s.ty, 5);
    drawMoss(c, ox + s.x * z, oy + (s.ty + 1) * 8 * z + 2, { kind: MOSS_KINDS[(h + i * 2) % MOSS_KINDS.length], body: ((h >>> 4) + i) % 3, t, cheer, flip: s.flip, seed: i * 3 + (h % 7) });
  }
}

// =====================================================================================================
// Banvakten på banan: 12×18 px (14×20 med konturen), grön keps med guldmärke, orange dunväst över kakiskjorta.
// Klubban ritas för sig, från händerna till bollen, så att den alltid pekar rätt.
// =====================================================================================================
const RANGER_ROWS = [
  '....cccc....',
  '...cCCcccc..',
  '..cCcccYcc..',
  '..kkkkkkkkKK',
  '..hhssssss..',
  '..hssesseS..',
  '..hssssssS..',
  '...smmssS...',
  '....SSSS....',
  '..aVvwwvvA..',
  '..aVvvwvvuA.',
  '.aAVvvwvvuaa',
  '.sAVvvvvvuss',
  '..uuuuuuuu..',
  '...ppqPPP...',
  '...pp..PP...',
  '...pp..PP...',
  '..bbB..bbbB.',
];
const RANGER_PAL = {
  c: 0x3f6b35, C: 0x5f9248, k: 0x26421f, K: 0x1f361a, Y: 0xf2d34b,
  h: 0x6b4226, s: 0xf0c6a0, S: 0xd39a78, e: 0x2a1c1c, m: 0xc07a66,
  v: 0xd06a28, V: 0xf09450, u: 0x9a4a1e, a: 0xe6d08e, A: 0xc4a864, w: 0xf6ead0,
  p: 0x5e4a30, q: 0x4a3a24, P: 0x3e3020, b: 0x2e2218, B: 0x4a3a2a,
};
function rangerGrid(blink) {
  const G = grid(12, 18);
  RANGER_ROWS.forEach((r, y) => { for (let x = 0; x < r.length; x++) { let ch = r[x]; if (blink && ch === 'e') ch = 'S'; const col = RANGER_PAL[ch]; if (col != null) gset(G, x, y, col); } });
  return G;
}
export function rangerSprite(blink = false, flip = false) {
  if (!ok) return null;
  return cached(`r:${blink ? 1 : 0}:${flip ? 1 : 0}`, () => toCanvas(outlined(rangerGrid(blink)), flip));
}
function line(c, x0, y0, x1, y1, col, col2) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, i = 0;
  for (;;) {
    rect(c, x0, y0, 1, 1, col2 && i < 2 ? col2 : col); i++;
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
// bx, by: bollen på skärmen. aim: { angle, power } eller null. Banvakten står snett bakom bollen och siktar.
// z = banans zoom: figuren har samma storlek, men står lite längre från den större bollen.
export function drawRanger(c, bx, by, aim, t, z = 1) {
  const a = aim ? aim.angle : -Math.PI / 2, pw = aim ? aim.power : 0, ba = 9 + (z - 1) * 3, bs = 6 + (z - 1) * 2;
  const sx = Math.round(bx - Math.cos(a) * ba - Math.sin(a) * bs), sy = Math.round(by - Math.sin(a) * ba + Math.cos(a) * bs);
  const flip = bx < sx, fy = sy + 6;
  rect(c, sx - 5, fy - 1, 11, 2, PAL.shadow); rect(c, sx - 4, fy + 1, 9, 1, PAL.shadow);
  const blink = (t % 3.3) < 0.13;
  c.drawImage(rangerSprite(blink, flip), sx - 7, fy - 19);
  // klubban: från händerna till strax bakom bollen (längre bak ju hårdare slag)
  const hx = sx + (flip ? -5 : 5), hy = fy - 6;
  const sway = aim ? 0 : Math.round(Math.sin(t * 2.2));
  const back = 3 + pw * 7 + (z - 1) * 2.5;
  const kx = bx - Math.cos(a) * back + sway, ky = by - Math.sin(a) * back + 1;
  line(c, hx, hy, kx, ky, '#b9b6aa', '#3d1d0e');
  rect(c, kx - 1, ky, 3, 2, '#53524b'); rect(c, kx - 1, ky, 3, 1, '#d6d2c2');
}

// =====================================================================================================
// Startskärmen: den stora banvakten (20×40) med putter, och besökare som promenerar i parken.
// Ritas i samma rutnät som mossfolket: platta toner i en ramp (ljus uppe till vänster), sel-out-kontur.
// look: { skin, hair, style: 'short'|'long', cap (färg eller null), shirt, vest (färg eller null), pants, shoes }
// view: 'side' (mot höger, speglas för vänster) | 'front' | 'back'. frame: 0 står · 1 och 2 kliv · 3 mellansteg.
// hold: armen fram mot putterns grepp (rutan 12,23).
// =====================================================================================================
// ljuset drar mot gult och skuggan mot blåviolett
const ramp = (c) => [mix(c, 0xfff0b4, 0.3), c, mix(c, 0x3a2450, 0.28), mix(c, 0x2a1a40, 0.52)];
function box(G, x0, y0, w, h, c, edge = true) {
  const R = ramp(c);
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    let k = 1;
    if (edge && (x === x0 || y === y0)) k = 0;
    if (edge && (x >= x0 + w - 2 || y === y0 + h - 1)) k = 2;
    if (edge && x === x0 + w - 1 && y === y0 + h - 1) k = 3;
    gset(G, x, y, R[k]);
  }
}
// överkroppen: axlarna rundade, midjan lite smalare, ljus kant uppe till vänster och veck vid armen
function bal(G, x0, y0, w, h, c) {
  const R = ramp(c);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if ((y === 0 && (x === 0 || x === w - 1)) || (y > h - 4 && y < h - 1 && x === w - 1)) continue;
    gset(G, x0 + x, y0 + y, R[(y === 0 && x < w - 2) || (x === 0 && y < h - 3) ? 0 : x >= w - 2 || y === h - 1 ? (x === w - 1 && y > 3 ? 3 : 2) : 1]);
  }
  gset(G, x0 + 2, y0 + h - 3, R[2]); gset(G, x0 + 3, y0 + h - 4, R[2]);
}
function sko(G, x0, y0, w, c) { const R = ramp(c); for (let x = 0; x < w; x++) { if (x < w - 1) gset(G, x0 + x, y0, R[x === 0 ? 0 : 1]); gset(G, x0 + x, y0 + 1, R[x > w - 3 ? 2 : 1]); gset(G, x0 + x, y0 + 2, R[3]); } }
function limb(G, x0, y0, x1, y1, w, c) {
  const n = Math.max(1, Math.abs(y1 - y0)), R = ramp(c);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n);
    for (let k = 0; k < w; k++) gset(G, x + k, y, R[k === 0 ? 1 : k === w - 1 ? 2 : 1]);
  }
}
function headAt(G, cx, cy, L, view, blink) {
  const S = ramp(L.skin), H = ramp(L.hair);
  for (let y = cy - 5; y <= cy + 5; y++) for (let x = cx - 5; x <= cx + 5; x++) {
    const dx = (x - cx + 0.5) / 4.7, dy = (y - cy + 0.5) / 5.4;
    if (dx * dx + dy * dy > 1) continue;
    let col = (dx < -0.35 && dy < 0.2) || dy < -0.6 ? S[0] : dx > 0.45 || dy > 0.7 ? S[2] : S[1];
    // håret: bakhuvudet (sidovy), ramen runt ansiktet (framifrån) eller allt utom nacken (bakifrån)
    const hair = view === 'side' ? (x - cx < -1 && y - cy < 2) || y - cy < -2
      : view === 'back' ? y - cy < 3 || (L.style === 'long')
      : y - cy < -2 || ((x - cx < -3 || x - cx > 2) && y - cy < 1);
    if (hair) col = dy < -0.55 || dx < -0.4 ? H[0] : dx > 0.4 ? H[2] : H[1];
    gset(G, x, y, col);
  }
  const eye = 0x2a1c1c, mouth = mix(L.skin, 0xa0403a, 0.55);
  if (view === 'side') {
    gset(G, cx + 2, cy, blink ? S[2] : eye); gset(G, cx + 2, cy - 1, H[2]);
    gset(G, cx + 5, cy + 1, S[1]);                           // näsan
    gset(G, cx + 3, cy + 3, mouth);
    gset(G, cx - 1, cy + 1, S[2]); gset(G, cx - 1, cy + 2, S[3]);   // örat
  } else if (view === 'front') {
    gset(G, cx - 2, cy, blink ? S[2] : eye); gset(G, cx + 1, cy, blink ? S[2] : eye);
    gset(G, cx - 1, cy + 3, mouth); gset(G, cx, cy + 3, mouth);
    gset(G, cx - 3, cy + 2, mix(L.skin, 0xe06a5a, 0.25)); gset(G, cx + 2, cy + 2, mix(L.skin, 0xe06a5a, 0.25));
  }
  if (L.style === 'long' && view !== 'back') {            // långt hår ner över axlarna
    const x0 = view === 'side' ? cx - 5 : cx - 5, x1 = view === 'side' ? cx - 2 : cx + 4;
    for (let y = cy + 2; y <= cy + 8; y++) { gset(G, x0, y, H[1]); gset(G, x0 + 1, y, H[2]); if (view === 'front') { gset(G, x1, y, H[1]); gset(G, x1 + 1, y, H[2]); } }
  }
  if (L.cap) {
    const C = ramp(L.cap);
    for (let y = cy - 6; y <= cy - 3; y++) for (let x = cx - 5; x <= cx + 4; x++) {
      if (y === cy - 6 && (x === cx - 5 || x === cx + 4)) continue;
      gset(G, x, y, y === cy - 6 || x === cx - 5 ? C[0] : x >= cx + 3 ? C[2] : C[1]);
    }
    if (view === 'side') for (let x = cx + 2; x <= cx + 7; x++) gset(G, x, cy - 2, C[3]);
    else if (view === 'front') { for (let x = cx - 5; x <= cx + 4; x++) gset(G, x, cy - 2, C[3]); gset(G, cx, cy - 5, 0xf2d34b); gset(G, cx - 1, cy - 5, 0xf2d34b); }
    else for (let x = cx - 5; x <= cx + 4; x++) gset(G, x, cy - 2, C[2]);
    if (view === 'side') gset(G, cx, cy - 5, 0xf2d34b);
  }
}
function figGrid(L, view, frame, hold, blink) {
  const G = grid(20, 40);
  const s = frame === 1 ? 1 : frame === 2 ? -1 : 0, bob = frame === 3 ? -1 : 0;
  const shirt = L.shirt, top = L.vest ?? L.shirt;
  if (view === 'side') {
    // bortre benet och armen (mörkare), sedan kroppen, sedan närmre benet och armen
    limb(G, 9, 27 + bob, 9 - 2 * s, 36, 3, mul(L.pants, 0.78));
    sko(G, 8 - 2 * s, 37, 5, mul(L.shoes, 0.8));
    if (!hold) limb(G, 9, 18 + bob, 9 + 2 * s, 25 + bob, 2, mul(shirt, 0.72));
    limb(G, 8, 27 + bob, 8 + 2 * s, 36, 3, L.pants);
    sko(G, 8 + 2 * s, 37, 5, L.shoes);
    bal(G, 6, 16 + bob, 8, 11, top);
    box(G, 6, 26 + bob, 8, 2, mul(L.pants, 0.7), false);                       // bältet
    if (L.vest) { gset(G, 12, 16 + bob, shirt); gset(G, 12, 17 + bob, shirt); gset(G, 13, 16 + bob, mul(shirt, 0.8)); }
    box(G, 8, 14 + bob, 3, 2, mul(L.skin, 0.82), false);                           // halsen
    if (hold) { limb(G, 9, 17 + bob, 12, 22, 2, shirt); box(G, 12, 22, 2, 2, L.skin, false); }
    else { limb(G, 9, 17 + bob, 9 - 2 * s, 24 + bob, 2, shirt); box(G, 9 - 2 * s, 25 + bob, 2, 2, L.skin, false); }
    headAt(G, 10, 9 + bob, L, 'side', blink);
  } else {
    const up = (k) => (s === k ? 1 : 0);
    limb(G, 6, 27 + bob, 6, 36 - up(1), 3, L.pants); limb(G, 11, 27 + bob, 11, 36 - up(-1), 3, mul(L.pants, 0.86));
    sko(G, 5, 37 - up(1), 4, L.shoes); sko(G, 11, 37 - up(-1), 4, mul(L.shoes, 0.86));
    bal(G, 4, 16 + bob, 12, 11, top);
    box(G, 4, 26 + bob, 12, 2, mul(L.pants, 0.7), false);
    if (L.vest && view === 'front') for (let y = 16 + bob; y < 26 + bob; y++) { gset(G, 9, y, mul(shirt, 1.1)); gset(G, 10, y, shirt); }
    limb(G, 2, 17 + bob, 2, 24 + bob + (s > 0 ? -1 : 0), 2, shirt); box(G, 2, 25 + bob + (s > 0 ? -1 : 0), 2, 2, L.skin, false);
    limb(G, 16, 17 + bob, 16, 24 + bob + (s < 0 ? -1 : 0), 2, mul(shirt, 0.86)); box(G, 16, 25 + bob + (s < 0 ? -1 : 0), 2, 2, mul(L.skin, 0.86), false);
    box(G, 8, 14 + bob, 4, 2, mul(L.skin, 0.82), false);
    headAt(G, 10, 9 + bob, L, view, blink);
  }
  return G;
}
function figSprite(L, key, view, frame, hold = false, blink = false, flip = false) {
  if (!ok) return null;
  return cached(`f:${key}:${view}:${frame}:${hold ? 1 : 0}:${blink ? 1 : 0}:${flip ? 1 : 0}`, () => toCanvas(outlined(figGrid(L, view, frame, hold, blink)), flip));
}
// fötterna i (fx, fy): figurens 22×42-duk (med konturen) ritas så att fötterna står på fy
function drawFig(c, fx, fy, im) {
  rect(c, fx - 7, fy - 1, 15, 2, PAL.shadow); rect(c, fx - 5, fy + 1, 11, 1, PAL.shadow);
  c.drawImage(im, Math.round(fx) - 11, Math.round(fy) - 41);
}
export const RANGER_LOOK = { skin: 0xf0c6a0, hair: 0x6b4226, style: 'short', cap: 0x3f6b35, shirt: 0xe6d08e, vest: 0xd06a28, pants: 0x5e4a30, shoes: 0x5a3a26 };
// (fx, fy) = fötterna. swing: -1 (bakåt) … 0 (vid bollen) … 1 (genomsvingen). Putterns huvud hamnar vid (fx + 9, fy - 1).
export function drawRangerBig(c, fx, fy, swing = 0, t = 0) {
  drawFig(c, fx, fy, figSprite(RANGER_LOOK, 'ranger', 'side', 0, true, (t % 3.7) < 0.12));
  const hx = fx + 2, hy = fy - 16;
  const kx = fx + 9 + Math.round(swing * 5), ky = fy - 1 - Math.round(Math.abs(swing) * 2);
  line(c, hx, hy, kx, ky, '#c9c6ba');
  line(c, hx + 1, hy, kx + 1, ky, '#8a877c');
  rect(c, hx, hy - 1, 2, 3, '#3d1d0e');
  rect(c, kx - 2, ky, 5, 2, '#53524b'); rect(c, kx - 2, ky, 5, 1, '#d6d2c2');
  // händerna på greppet
  rect(c, hx, hy + 1, 2, 2, '#f0c6a0'); rect(c, hx + 1, hy + 2, 1, 1, '#d39a78');
}
// parkens besökare: några fasta utseenden i parkens varma färger
const VISITORS = [
  { skin: 0xe8b48c, hair: 0x2a1c1e, style: 'long', cap: null, shirt: 0x4a95b2, vest: null, pants: 0x4a4a62, shoes: 0x643117 },
  { skin: 0xc99070, hair: 0x9c6a16, style: 'short', cap: null, shirt: 0xa8342a, vest: 0xe6cd88, pants: 0x2f4b2a, shoes: 0x3d1d0e },
  { skin: 0xf0c6a0, hair: 0xd9a32a, style: 'long', cap: 0xe0563f, shirt: 0x76b453, vest: null, pants: 0x53524b, shoes: 0x2e2218 },
];
export const visitor = (i) => VISITORS[i % VISITORS.length];
// promenerande besökare; dir 'left' | 'right' | 'up' | 'down'
export function drawWalker(c, x, y, i, dir, t) {
  const frame = [1, 3, 2, 3][Math.floor(t * 5) % 4], view = dir === 'up' ? 'back' : dir === 'down' ? 'front' : 'side';
  drawFig(c, x, y, figSprite(visitor(i), 'v' + i, view, frame, false, false, dir === 'left'));
}
export { css, mix, mul };
