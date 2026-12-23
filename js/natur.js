// Naturen runt banan: pixelpenna (Uint32-buffert), sel-out-kontur och alla procedurella sprites – granar, björkar,
// lövträd, buskar, ormbunkar, stenar, stubbar, stockar, svampar, vass, och sakerna vid banan (skylt, bänk,
// bolltvätt, lykta, gruvvagn, lådor, tunnor). Omritat 2026-12-23: platta toner i kluster (inget raster och inget
// pixelbrus), 4–5 toner per material med blå skugga och gult ljus, ljus uppe till vänster, kontur i en mörk ton av
// grannpixelns egen färg (inte svart) och en platt skugga nere till höger.
// Färgerna lagras som ABGR (samma byteordning som ImageData på iPhone och i Chrome), 0 = genomskinlig.
import { hash2 } from './gfx.js';

// ---------- färger ----------
export const hexc = (h) => { const n = parseInt(h.slice(1, 7), 16); return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | ((n >>> 16) & 255)) >>> 0; };
const r_ = (c) => c & 255, g_ = (c) => (c >>> 8) & 255, b_ = (c) => (c >>> 16) & 255;
const cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
export const pack = (r, g, b) => (0xff000000 | (cl(b) << 16) | (cl(g) << 8) | cl(r)) >>> 0;
export const mulc = (c, f) => pack(r_(c) * f, g_(c) * f, b_(c) * f);
export const mixc = (a, b, t) => pack(r_(a) + (r_(b) - r_(a)) * t, g_(a) + (g_(b) - g_(a)) * t, b_(a) + (b_(b) - b_(a)) * t);
export const tones = (arr) => arr.map(hexc);
export const css = (c) => '#' + [r_(c), g_(c), b_(c)].map((v) => v.toString(16).padStart(2, '0')).join('');

// ---------- brus och dithering ----------
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bay = (x, y) => (BAY[(x & 3) + ((y & 3) << 2)] + 0.5) / 16;
export const rnd = (x, y, k) => (hash2(x, y, k) & 0xffff) / 65536;
export function vnoise(x, y, s, k) {
  const fx = x / s, fy = y / s, ix = Math.floor(fx), iy = Math.floor(fy);
  let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
  const a = rnd(ix, iy, k), b = rnd(ix + 1, iy, k), c = rnd(ix, iy + 1, k), d = rnd(ix + 1, iy + 1, k);
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}
// samma brus som vnoise för en hel yta på en gång (mycket snabbare: gittret räknas en gång per rad)
export function field(W, H, s, k) {
  const out = new Float32Array(W * H), sm = new Float32Array(W), ix = new Int32Array(W), A = new Float32Array(W), Bv = new Float32Array(W);
  for (let x = 0; x < W; x++) { const f = x / s, i = Math.floor(f), t = f - i; ix[x] = i; sm[x] = t * t * (3 - 2 * t); }
  const fill = (row, gy) => { for (let x = 0; x < W; x++) { const a = rnd(ix[x], gy, k); row[x] = a + (rnd(ix[x] + 1, gy, k) - a) * sm[x]; } };
  let cur = null;
  for (let y = 0; y < H; y++) {
    const f = y / s, gy = Math.floor(f); let t = f - gy; t = t * t * (3 - 2 * t);
    if (gy !== cur) { fill(A, gy); fill(Bv, gy + 1); cur = gy; }
    for (let x = 0, i = y * W; x < W; x++, i++) out[i] = A[x] + (Bv[x] - A[x]) * t;
  }
  return out;
}
// kontinuerlig ton v (0..n-1) → index, avrundat till platta toner (x, y är kvar i anropen men används inte: inget raster)
export const q = (v, x, y, n) => { const i = Math.floor(v + 0.5); return i < 0 ? 0 : i >= n ? n - 1 : i; };

// ---------- sprites: { w, h, d: Uint32Array, ax, ay } (ax, ay = foten) ----------
export const mk = (w, h) => ({ w, h, d: new Uint32Array(w * h), ax: w >> 1, ay: h - 1 });
export function put(s, x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < s.w && y < s.h) s.d[y * s.w + x] = c; }
export const getp = (s, x, y) => (x >= 0 && y >= 0 && x < s.w && y < s.h ? s.d[y * s.w + x] : 0);
const N4 = [[0, 1], [1, 0], [-1, 0], [0, -1]];
// 1 px sel-out: genomskinlig pixel bredvid en fylld blir en mörk ton av grannens färg
export function selout(s, ink, k = 0.42) {
  const o = mk(s.w + 2, s.h + 2);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) o.d[(y + 1) * o.w + x + 1] = s.d[y * s.w + x];
  const src = o.d.slice();
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    if (src[y * o.w + x]) continue;
    for (const [dx, dy] of N4) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= o.w || yy >= o.h) continue;
      const v = src[yy * o.w + xx];
      if (v) { o.d[y * o.w + x] = mixc(mulc(v, 0.48), ink, k); break; }
    }
  }
  o.ax = s.ax + 1; o.ay = s.ay + 2;
  return o;
}
export function art(rows, pal) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length)), s = mk(w, h);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = pal[r[x]]; if (c) s.d[y * w + x] = typeof c === 'string' ? hexc(c) : c; } });
  return s;
}
// buffert B = { w, h, d } (samma form som en sprite)
export function blit(B, s, x0, y0, flip = false) {
  const W = B.w, H = B.h, d = B.d, sd = s.d, sw = s.w;
  x0 = Math.round(x0); y0 = Math.round(y0);
  for (let y = 0; y < s.h; y++) {
    const yy = y0 + y; if (yy < 0 || yy >= H) continue;
    for (let x = 0; x < sw; x++) {
      const v = sd[y * sw + (flip ? sw - 1 - x : x)]; if (!v) continue;
      const xx = x0 + x; if (xx < 0 || xx >= W) continue;
      d[yy * W + xx] = v;
    }
  }
}
// rita med foten i (x, y)
export const place = (B, s, x, y, flip = false) => blit(B, s, x - (flip ? s.w - 1 - s.ax : s.ax), y - s.ay, flip);
export function darken(B, x, y, f) { if (x < 0 || y < 0 || x >= B.w || y >= B.h) return; const i = y * B.w + x; B.d[i] = mulc(B.d[i], f); }
// platt skuggellips
export function shadowEll(B, cx, cy, rx, ry, f = 0.66) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 < 0.86) darken(B, x, y, f);
  }
}
export function toCanvas(s) {
  const k = document.createElement('canvas'); k.width = s.w; k.height = s.h;
  const g = k.getContext('2d'), im = g.createImageData(s.w, s.h);
  new Uint32Array(im.data.buffer).set(s.d); g.putImageData(im, 0, 0);
  return k;
}

// ---------- paletter ----------
const INK_G = hexc('#10201e'), INK_W = hexc('#2a1512'), INK_S = hexc('#221e26');
const T = {
  pine: tones(['#14352c', '#1d4c35', '#2c683c', '#4c8a42', '#8ab850']),
  spruce: tones(['#12302b', '#19463a', '#27614a', '#43815a', '#7cae74']),
  young: tones(['#1e4426', '#2e602c', '#488236', '#70a53e', '#b2d25c']),
  darkpine: tones(['#122620', '#18352a', '#224834', '#34603f', '#5a8450']),
  birch: tones(['#35682f', '#4c8a34', '#6cab3e', '#96c84c', '#cfe678']),
  oak: tones(['#1f4a2c', '#2e6530', '#458338', '#69a340', '#a4c856']),
  autumn: tones(['#7a3a1c', '#a85522', '#cf7a2c', '#eba53c', '#fbd46a']),
  bush: tones(['#1f4a2a', '#2f652e', '#468436', '#6aa43e', '#9cc452']),
  trunk: tones(['#3a2414', '#5a3a20', '#7d5531']),
  birchBark: tones(['#2a2622', '#c9c2ad', '#ebe6d6']),
  rock: tones(['#46424a', '#625e60', '#858078', '#aca692', '#d8d2b8']),
  mrock: tones(['#322a30', '#4c4240', '#6c5f55', '#918272', '#bcab92']),
  moss: tones(['#2f5a2c', '#4a7e36', '#74a644']),
  fern: tones(['#244a22', '#356b2f', '#4f8c3c', '#6ea94c']),
  wood: tones(['#4a2a15', '#6e4222', '#9a6236', '#b97f48', '#d9a066', '#f0c48a']),
  grain: tones(['#7a4a24', '#a8703c', '#cf9a5c', '#e8bb80']),
};
export const TONES = T;

// ---------- gran: grenvåningar med hängande spetsar ----------
// tonkartan (0 mörkast … 4 ljusast, 5–7 stam, -1 tom) delas med startskärmen och vinjetterna (vista.js)
const FORM = new Map();
export function pineForm(H, W, seed, tierH = 6.4) {
  const key = H + ':' + W + ':' + (seed % 6) + ':' + tierH; let F = FORM.get(key); if (F) return F;
  seed %= 6;
  F = new Int8Array(W * H).fill(-1);
  const cx = (W - 1) / 2, trunkH = H < 9 ? 0 : Math.max(2, Math.round(H * 0.12)), Hc = H - trunkH, n = Math.max(2, Math.round(Hc / tierH));
  const tw = W >= 26 ? 4 : W >= 13 ? 3 : 2, tx0 = Math.round(cx - tw / 2 + 0.01);
  if (trunkH) for (let y = Hc - 2; y < H; y++) for (let j = 0; j < tw; j++) F[y * W + tx0 + j] = j === 0 ? 7 : j === tw - 1 ? 5 : 6;
  for (let k = n - 1; k >= 0; k--) {   // nederst först, varje våning ligger ovanpå den under
    const yB = Math.round((Hc - 1) * Math.pow((k + 1) / n, 0.94)), yT = k === 0 ? 0 : Math.max(0, Math.round(yB - (Hc / n) * 2));
    const hw = Math.max(1, (W / 2 - 0.4) * (0.3 + 0.7 * Math.pow((k + 1) / n, 0.9))), curve = Math.min(3, (Hc / n) * 0.42);
    const lean = ((hash2(k, seed, 5) % 3) - 1) * (W > 14 ? 0.6 : 0);
    for (let x = 0; x < W; x++) {
      const dx = x - cx - lean, a = Math.abs(dx) / hw; if (a > 1) continue;
      const tooth = W < 9 ? 0 : (x + k * 2 + seed) % 3 === 0 ? 1 : 0;   // var tredje kolumn hänger ner en spets
      const yE = Math.min(Hc - 1, Math.round(yB - a * a * curve) - (tooth ? 0 : 1)), yS = yT + (yB - yT) * Math.pow(a, 1.25);
      if (k < n - 1) for (let j = 1; j <= (H > 20 ? 2 : 1); j++) { const i = (yE + j) * W + x; if (yE + j < Hc && F[i] >= 0 && F[i] < 5) F[i] = 0; }
      for (let y = Math.max(0, Math.ceil(yS)); y <= yE; y++) {
        const u = dx / hw, top = y - yS < 1.2;
        let t = u < -0.28 ? 3 : u < 0.34 ? 2 : 1;
        if (top && u < 0.1 && k > 0) t = 3;
        if (tooth && y >= yE - 1) t = u < -0.2 ? 4 : u < 0.3 ? 3 : 2;               // ljus på spetsarna
        else if (!tooth && y === yE && t > 0) t--;
        else if (W > 18 && (x + k) % 5 === 1 && ((y + seed) >> 1) % 4 === 0 && t === 2) t = 1;   // enstaka barrstråk, två pixlar höga
        F[y * W + x] = t;
      }
    }
  }
  F[Math.round(cx)] = 4;
  FORM.set(key, F); return F;
}
export function pine(H, W, seed, tn = T.pine, ink = INK_G, tierH = 6.4) {
  const s = mk(W, H), F = pineForm(H, W, seed, tierH);
  for (let i = 0; i < W * H; i++) if (F[i] >= 0) s.d[i] = F[i] > 4 ? T.trunk[F[i] - 5] : tn[F[i]];
  return selout(s, ink, 0.5);
}

// ---------- lövträd, björk och buske: runda lövklungor, var och en med egen ljus hätta och skugga ----------
export function leafy(H, W, seed, kind, tn) {
  tn = tn || (kind === 'birch' ? T.birch : kind === 'bush' ? T.bush : T.oak);
  const s = mk(W, H), bush = kind === 'bush';
  const trunkH = bush ? 0 : Math.round(H * (kind === 'birch' ? 0.34 : 0.26));
  const Hc = bush ? H : H - trunkH + 2, cx = (W - 1) / 2;
  if (!bush) {   // stammen först (kronan ritas över)
    const tw = W >= 16 ? 4 : W >= 13 ? 3 : 2, tx0 = Math.round(cx - tw / 2 + 0.01);
    for (let y = Math.round(Hc * 0.6); y < H; y++) for (let j = 0; j < tw; j++) {
      let c;
      if (kind === 'birch') { c = T.birchBark[j === tw - 1 ? 1 : 2]; if ((y + seed) % 4 === 0 && j !== (y >> 2) % tw) c = T.birchBark[0]; }
      else c = T.trunk[j === 0 ? 2 : j === tw - 1 ? 0 : 1];
      put(s, tx0 + j, y, c);
    }
    for (let j = 0; j < tw; j++) put(s, tx0 + j, Hc, kind === 'birch' ? T.birchBark[1] : T.trunk[0]);   // kronans skugga på stammen
    if (kind !== 'birch') { put(s, tx0 - 1, H - 1, T.trunk[1]); put(s, tx0 + tw, H - 1, T.trunk[0]); }
  }
  // klungorna: en ring runt mitten, de övre sist så att de ligger framför
  const rx = W / 2, ry = Hc / 2, P = [], n = W < 12 ? 3 : W < 18 ? 5 : 6, r0 = Math.min(rx, ry) * (n < 5 ? 0.66 : 0.56);
  for (let i = 0; i < n; i++) {
    const a = Math.PI * 2 * (i / n) + 0.5 + (hash2(i, seed, 3) % 10) * 0.05, r = r0 * (0.86 + (hash2(i, seed, 4) % 5) * 0.06);
    P.push([rx + Math.cos(a) * (rx - r - 0.3), ry + Math.sin(a) * (ry - r - 0.3), r]);
  }
  P.push([rx - 0.5, ry - 0.5, r0 * 1.12]);
  P.sort((a, b) => b[1] - a[1]);
  for (const [px, py, r] of P) for (let y = Math.floor(py - r - 1); y <= py + r + 1; y++) for (let x = Math.floor(px - r - 1); x <= px + r + 1; x++) {
    if (x < 0 || y < 0 || x >= W || y >= Hc) continue;
    const dx = x + 0.5 - px, dy = y + 0.5 - py, an = Math.atan2(dy, dx), nb = Math.max(5, Math.round(r * 1.7));
    const lob = Math.abs(Math.sin((an * nb) / 2 + seed)) * (r > 4 ? 0.8 : 0.4), d = Math.hypot(dx, dy) - lob + 0.4;   // lövkanten buktar
    if (d > r) continue;
    const c1 = Math.hypot(dx + r * 0.2, dy + r * 0.24) - lob * 0.7, c2 = Math.hypot(dx + r * 0.32, dy + r * 0.4) - lob * 0.4;
    let t = d > r - 0.9 && dx + dy > 0 ? 0 : c2 < r * 0.3 ? 4 : c1 < r * 0.62 ? 3 : dx + dy > r * 0.75 ? 1 : 2;
    s.d[y * W + x] = tn[t];
  }
  return selout(s, kind === 'birch' ? hexc('#16281a') : INK_G, 0.5);
}

// ---------- ormbunke ----------
export function fern(seed, tn = T.fern) {
  const s = mk(15, 10), bx = 7, by = 9;
  const n = 5 + (seed % 2);
  for (let f = 0; f < n; f++) {
    const a = -Math.PI * (0.1 + (0.8 * f) / (n - 1)) + (rnd(f, seed, 1) - 0.5) * 0.25, len = 5 + rnd(f, seed, 2) * 2.5;
    for (let t = 0; t <= len; t += 0.5) {
      const x = bx + Math.cos(a) * t, y = by + Math.sin(a) * t + t * t * 0.07;
      put(s, x, y, tn[1]);
      if ((t * 2) % 2 === 0 && t > 0.8 && t < len - 0.5) {
        const px = -Math.sin(a), py = Math.cos(a);
        put(s, x + px, y + py - 1, tn[2]); put(s, x - px, y - py - 1, tn[3]);
      }
    }
  }
  return selout(s, INK_G, 0.5);
}

// ---------- sten (mossig eller ren): huggen i tre plan – ljus ovansida, mellanljus vänstersida, mörk högersida ----------
export function rock(w, h, seed, tn = T.rock, moss = true) {
  const s = mk(w, h), cx = (w - 1) / 2, cy = (h - 1) / 2 + 0.4, big = w > 16, k0 = 0.12 + ((seed % 3) - 1) * 0.12;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const nx = (x - cx) / (w / 2), ny = (y - cy) / (h / 2), a = Math.atan2(ny, nx);
    const rr = 0.95 + 0.07 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 5 + seed * 2);
    if (nx * nx + ny * ny > rr * rr) continue;
    const ridge = -0.08 + (nx < k0 ? (nx - k0) * -0.18 : (nx - k0) * 0.5), split = k0 + ny * 0.22;
    let t = ny < ridge ? (nx < k0 - 0.1 && ny < ridge - 0.22 ? 4 : 3) : nx < split ? 2 : 1;
    if (ny > 0.62) t = Math.max(0, t - 1);
    if (Math.abs(ny - ridge) < 1.1 / h && nx < split) t = big ? 4 : 3;                       // ljus kant mellan planen
    if (big && nx > split && Math.abs(ny - ridge - 0.35 - nx * 0.2) < 0.7 / h) t = 0;            // en spricka
    let c = tn[t];
    const m = ridge - 0.12 + 0.2 * Math.sin(nx * 5 + seed * 1.7);
    if (moss && ny < m && nx > -0.75) c = T.moss[ny < m - 0.42 && nx < 0.25 ? 2 : ny > m - 1.5 / h ? 0 : 1];
    s.d[y * w + x] = c;
  }
  s.ay = h - 1;
  return selout(s, INK_S, 0.45);
}

// ---------- stubbe ----------
export function stump(seed) {
  const s = mk(11, 9);
  for (let y = 3; y < 8; y++) for (let x = 1; x < 10; x++) { const c = x < 3 ? T.trunk[2] : x > 7 ? T.trunk[0] : T.trunk[1]; put(s, x, y, (x + seed) % 3 === 0 && y > 3 ? T.trunk[0] : c); }
  put(s, 0, 8, T.trunk[1]); put(s, 1, 8, T.trunk[2]); put(s, 9, 8, T.trunk[0]); put(s, 10, 8, T.trunk[0]);
  for (let y = 0; y < 5; y++) for (let x = 1; x < 10; x++) {
    const t = Math.hypot((x - 5) / 4.4, (y - 2) / 2.2); if (t > 1) continue;
    put(s, x, y, t > 0.78 ? T.grain[0] : (Math.round(t * 3.2) & 1) ? T.grain[2] : T.grain[3]);
  }
  if (seed % 2) { put(s, 3, 3, T.moss[1]); put(s, 2, 4, T.moss[2]); put(s, 4, 4, T.moss[1]); }
  return selout(s, INK_W);
}

// ---------- liggande stock ----------
export function fallenLog(len, seed) {
  const s = mk(len, 7);
  for (let y = 0; y < 7; y++) for (let x = 0; x < len - 3; x++) {
    let c = [T.trunk[2], T.trunk[2], T.trunk[1], T.trunk[1], T.trunk[0], T.trunk[0], T.trunk[0]][y];
    if ((x + y * 5 + seed) % 11 < 4 && (y === 2 || y === 4)) c = T.trunk[0];
    if (y < 2 + ((x >> 2) + seed) % 2 && Math.sin(x * 0.55 + seed) > 0.1) c = T.moss[y === 0 ? 2 : 1];
    put(s, x + 1, y, c);
  }
  for (let y = 0; y < 7; y++) for (let x = len - 5; x < len; x++) {
    const t = Math.hypot((x - (len - 3)) / 2.2, (y - 3) / 3.3); if (t > 1) continue;
    put(s, x, y, t > 0.75 ? T.grain[0] : (Math.round(t * 2.5) & 1) ? T.grain[2] : T.grain[3]);
  }
  put(s, 6 + (seed % 5), -1, T.trunk[1]);
  return selout(s, INK_W);
}

// ---------- små svampar ----------
export function shrooms(seed) {
  const red = seed % 3 !== 0, cap = red ? tones(['#7a1f1a', '#c23a2c', '#e85a40', '#f49a7a']) : tones(['#4a2c16', '#7a4a24', '#a06a38', '#c99a60']);
  const s = mk(9, 7);
  const one = (x, y, r) => {
    for (let j = 0; j < 2; j++) { put(s, x, y - j, hexc('#e6dcc0')); }
    for (let dy = -r; dy <= 0; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx / (r * r) + (dy * dy) / ((r * 0.8) ** 2) > 1.05) continue;
      put(s, x + dx, y - 2 + dy, cap[dy === 0 ? 0 : dx < 0 && dy < -r / 2 ? 3 : dx > 0 ? 1 : 2]);
    }
    if (red) { put(s, x - 1, y - 3, hexc('#fbfbf2')); if (r > 1) put(s, x + 1, y - 2 - r + 1, hexc('#fbfbf2')); }
  };
  one(3, 6, 2); one(6, 6, 1);
  if (seed % 2) one(7, 4, 1);
  return selout(s, INK_W, 0.5);
}

// ---------- vass med kaveldun ----------
export function reeds(seed) {
  const s = mk(9, 13), g = tones(['#3a6a2c', '#5a8f3c', '#7cae52']);
  for (let i = 0; i < 6; i++) {
    const x = 1 + ((i * 3 + seed) % 7), h = 6 + ((seed + i * 5) % 6), lean = (rnd(i, seed, 2) - 0.5) * 0.5;
    for (let y = 0; y < h; y++) put(s, x + lean * y, 12 - y, g[(i + y) % 3 === 0 ? 2 : i % 2]);
    if (i % 3 === 0) { const tx = x + lean * h; put(s, tx, 12 - h, hexc('#6b4022')); put(s, tx, 11 - h, hexc('#8a5530')); put(s, tx, 10 - h, hexc('#6b4022')); put(s, tx, 9 - h, g[1]); }
  }
  return selout(s, INK_G, 0.55);
}

// ---------- blomtuva (sprite, för gläntorna) ----------
export function flowers(seed, col) {
  const s = mk(9, 6), leaf = tones(['#3d6e2e', '#5a9443']), c = hexc(col), mid = hexc('#f2c23b');
  for (let i = 0; i < 4; i++) {
    const x = 1 + ((i * 2 + seed) % 7), y = 2 + ((i + seed) % 3);
    for (let j = y; j < 6; j++) put(s, x, j, leaf[j & 1]);
    put(s, x, y, mid); put(s, x - 1, y, c); put(s, x + 1, y, c); put(s, x, y - 1, c);
  }
  return selout(s, INK_G, 0.6);
}

// ---------- sakerna vid banan ----------
const DIG = { 0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '011', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'] };
// träskylt med hålets nummer på en stolpe
export function sign(num) {
  const str = String(num), w = Math.max(11, str.length * 4 + 5), h = 15, s = mk(w, h), W = T.wood;
  for (let y = 0; y < 9; y++) for (let x = 0; x < w; x++) {
    let c = y === 0 ? W[5] : y < 7 ? W[3] : W[1];
    if (y === 1) c = W[4]; else if (y === 6) c = W[2];
    put(s, x, y, c);
  }
  put(s, 1, 1, hexc('#8a8478')); put(s, w - 2, 1, hexc('#8a8478'));
  const x0 = Math.round((w - (str.length * 4 - 1)) / 2);
  [...str].forEach((d, k) => DIG[d]?.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '1') { put(s, x0 + k * 4 + i, 2 + j, hexc('#3a1f0f')); } }));
  const px = (w >> 1) - 1;
  for (let y = 9; y < h; y++) { put(s, px, y, W[2]); put(s, px + 1, y, W[1]); }
  put(s, px - 1, h - 1, W[1]); put(s, px + 2, h - 1, W[0]);
  return selout(s, INK_W);
}
export function bench() {
  return selout(art([
    '.lpppppppppppppl.',
    '.lPPPPPPPPPPPPPl.',
    '.l.............l.',
    '.lpppppppppppppl.',
    '.lPPPPPPPPPPPPPl.',
    'sssssssssssssssss',
    'sSSSSSSSSSSSSSSSs',
    'FFFFFFFFFFFFFFFFF',
    '.ff...........ff.',
    '.ff...........ff.',
  ], { p: '#d9a066', P: '#a86a35', l: '#6b3d1c', s: '#e8b478', S: '#c08048', F: '#7a4521', f: '#5a3018' }), INK_W);
}
export function washer() {
  return selout(art([
    '...hh..',
    '..h..h.',
    '.kkkkk.',
    '.BbbbBk',
    '.BbwbBk',
    '.BbbbBk',
    '.Bbbbdk',
    '.kdddkk',
    '...pP..',
    '...pP..',
    '...pP..',
    '...pP..',
    '..ppPP.',
  ], { h: '#c9c6b8', k: '#2e4a2a', B: '#5c9a45', b: '#4f8a3c', w: '#e9f0d0', d: '#2f5a2a', p: '#8a8478', P: '#5c5a50' }), INK_S);
}
export function lantern() {
  return selout(art([
    '..kk...',
    '.kkkk..',
    'kYyYyk.',
    'kyWWyk.',
    'kyWWyk.',
    'kYyyYk.',
    '.kkkk..',
    '..pP...',
    '..pP...',
    '..pP...',
    '..pP...',
    '..pP...',
    '..pP...',
    '.ppPP..',
  ], { k: '#2a2a30', Y: '#d9a32a', y: '#f2d34b', W: '#fff6b8', p: '#8a5a32', P: '#5e3a1e' }), INK_W);
}
export function cart() {
  return selout(art([
    '..o.oO.oo.o..',
    '.oOoAoOoOAoo.',
    'hhhhhhhhhhhhh',
    'mMMMMMMMMMMMd',
    'mMrMMMMMMMrMd',
    'mMMMMMMMMMMMd',
    'mddddddddddd.',
    '..kWk...kWk..',
    '..kkk...kkk..',
  ], { o: '#5e5a52', O: '#8a857a', A: '#f2d34b', h: '#a8a596', m: '#7a786d', M: '#5f5d55', d: '#3e3d37', r: '#a8a596', k: '#1e1d1a', W: '#53524b' }), INK_S);
}
export function crate(seed) {
  return selout(art([
    'tttttttt',
    'TTTTTTTT',
    'fxffffxf',
    'ffxffxff',
    'fffxxfff',
    'ffxffxff',
    'fxffffxf',
    'dddddddd',
  ], { t: '#e0ac70', T: '#c08048', f: seed % 2 ? '#a86a35' : '#9a5e2e', x: '#6b3d1c', d: '#5a3018' }), INK_W);
}
export function barrel() {
  return selout(art([
    '.tttt.',
    'TggggT',
    'kkkkkk',
    'wWwwwd',
    'wWwwwd',
    'kkkkkk',
    'wWwwwd',
    '.dddd.',
  ], { t: '#c08048', T: '#8a5226', g: '#5a3018', k: '#53524b', w: '#a86a35', W: '#cf9a5c', d: '#6b3d1c' }), INK_W);
}
// spelets egna föremål på banan
export function boulder(seed, mine, z = 1) { return rock(12 * z, 9 * z, seed, mine ? T.mrock : T.rock, !mine); }
export function mushroomBumper(squish, z = 1) {
  if (z > 1) return bigMushroom(squish);
  const rows = squish ? [
    '..kkkkkkkk..',
    '.kRRwRRRRRk.',
    'kRwRRRRwRrrk',
    'kRRRRRRRRrrk',
    '.kuuuuuuuuk.',
    '...kSssk....',
  ] : [
    '...kkkkk...',
    '..kRRwRRk..',
    '.kRwRRRRrk.',
    'kRRRRRwRrrk',
    'kRwRRRRRrrk',
    '.kuuuuuuuk.',
    '...kSssk...',
    '...kSssk...',
    '...kSssk...',
  ];
  const s = art(rows, { k: '#6e1f1c', R: '#e0563f', r: '#a8342a', w: '#fbfbf2', u: '#d9c9a0', S: '#f6f8e6', s: '#cfc6a8' });
  // överkanten av hatten får ljus
  for (let x = 0; x < s.w; x++) for (let y = 0; y < s.h; y++) { const i = y * s.w + x; if (s.d[i] === hexc('#e0563f') && (getp(s, x, y - 1) === hexc('#6e1f1c'))) { s.d[i] = hexc('#f49a7a'); break; } }
  return selout(s, INK_W, 0.5);
}

// studssvampen vid zoom 2: samma svamp med dubbelt så många pixlar (hatt med prickar, skivor, fot)
function bigMushroom(squish) {
  const w = squish ? 25 : 21, capH = squish ? 8 : 10, gillH = 2, stemH = squish ? 3 : 7, h = capH + gillH + stemH;
  const s = mk(w, h), R = hexc('#e0563f'), Rh = hexc('#f49a7a'), Rl = hexc('#c23a2c'), Rd = hexc('#a8342a'), Wh = hexc('#fbfbf2'), Wd = hexc('#e6dcc0');
  const cx = w / 2;
  for (let y = 0; y < capH; y++) for (let x = 0; x < w; x++) {
    const nx = (x + 0.5 - cx) / (w / 2), ny = (y + 0.5 - capH) / capH;   // ny: -1 överst … 0 vid kanten
    if (nx * nx + ny * ny > 1) continue;
    const l = -0.6 * nx - 0.8 * ny;
    let c = l > 0.95 ? Rh : l > 0.55 ? R : l > 0.15 ? (l > 0.3 ? R : Rl) : l > -0.2 ? Rl : Rd;
    if (y >= capH - 1) c = nx > 0.3 ? Rd : Rl;
    s.d[y * w + x] = c;
  }
  // vita prickar
  const spots = squish ? [[6, 3, 1.6], [13, 2, 1.4], [19, 4, 1.3], [10, 5, 0.9]] : [[5, 4, 1.6], [11, 2, 1.5], [16, 5, 1.4], [9, 7, 0.9], [14, 8, 0.8]];
  for (const [sx, sy, r] of spots) for (let y = Math.floor(sy - r); y <= sy + r; y++) for (let x = Math.floor(sx - r); x <= sx + r; x++) {
    if (Math.hypot(x + 0.5 - sx, y + 0.5 - sy) > r + 0.1 || !getp(s, x, y)) continue;
    s.d[y * w + x] = x + 0.5 > sx + r * 0.3 && y + 0.5 > sy ? Wd : Wh;
  }
  // skivorna under hatten
  for (let y = capH; y < capH + gillH; y++) for (let x = 2 + (y - capH); x < w - 2 - (y - capH); x++) s.d[y * w + x] = hexc(y === capH ? ((x & 1) ? '#d9c9a0' : '#b8a57c') : '#9c8a64');
  // foten
  const f0 = Math.round(cx - 3.5);
  for (let y = capH + gillH; y < h; y++) for (let j = 0; j < 7; j++) s.d[y * w + f0 + j] = hexc(j < 2 ? '#f6f8e6' : j < 5 ? '#e6e2cc' : '#cfc6a8');
  if (stemH > 4) { s.d[(h - 3) * w + f0 + 2] = hexc('#cfc6a8'); s.d[(h - 2) * w + f0 + 4] = hexc('#cfc6a8'); }
  return selout(s, INK_W, 0.5);
}

// ---------- ruinens pelare: en kort, bruten kolonn med räfflor, mossa på toppen och en sten vid foten ----------
export function pillar(seed, sz = 1) {
  const w = 9, hgt = [12, 17, 23][sz] + (seed % 2) * 2, s = mk(w + 4, hgt + 3), tn = T.rock;
  // foten (bredare platta)
  for (let x = 0; x < w + 2; x++) { put(s, x + 1, hgt + 1, tn[x < 2 ? 3 : x > w - 1 ? 0 : 1]); put(s, x + 1, hgt, tn[x < 2 ? 4 : x > w - 1 ? 1 : 2]); }
  // stammen med räfflor: ljus till vänster, skugga till höger
  for (let y = 2; y < hgt; y++) for (let x = 0; x < w; x++) {
    let k = x < 2 ? 4 : x < 4 ? 3 : x < 7 ? 2 : 1;
    if (x === 2 || x === 5) k--;   // räfflor
    if ((y + seed) % 7 === 0 && x > 1) k = Math.max(0, k - 1);
    put(s, x + 2, y, tn[k]);
  }
  // bruten topp: en ojämn kant
  for (let x = 0; x < w; x++) { const cut = 2 + (hash2(x, seed, 33) % 3) - (x > 5 ? 1 : 0); for (let y = 0; y < cut; y++) put(s, x + 2, y, 0); put(s, x + 2, cut, tn[4]); }
  for (let x = 1; x < w - 1; x++) if (hash2(x, seed, 34) % 3) put(s, x + 2, 2 + (hash2(x, seed, 33) % 3) - (x > 5 ? 1 : 0) + 1, T.moss[x % 3]);
  for (let y = 4; y < hgt - 1; y += 3) if (hash2(y, seed, 35) % 2) put(s, 2 + (y % 2 ? 0 : 1), y, T.moss[1]);
  s.ax = (w + 4) >> 1; s.ay = hgt + 2;
  return selout(s, INK_S, 0.35);
}
