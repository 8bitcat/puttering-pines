// Naturen runt banan: pixelpenna (Uint32-buffert), sel-out-kontur och alla procedurella sprites – granar, björkar,
// lövträd, buskar, ormbunkar, stenar, stubbar, stockar, svampar, vass, och sakerna vid banan (skylt, bänk,
// bolltvätt, lykta, gruvvagn, lådor, tunnor). Stilen följer Cafe Tycoon: 3–5 toner per material, ljus från
// uppe till vänster, kontur i en mörk ton av grannpixelns egen färg (inte svart), mjuk skugga nere till höger.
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
// kontinuerlig ton v (0..n-1) → index, ditherat i Bayer-mönster
export const q = (v, x, y, n) => { const i = Math.floor(v + bay(x, y)); return i < 0 ? 0 : i >= n ? n - 1 : i; };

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
// mjuk, ditherad skuggellips
export function shadowEll(B, cx, cy, rx, ry, f = 0.66) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const t = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
    if (t >= 1) continue;
    if (t > 0.55) { if (bay(x, y) < 0.5) darken(B, x, y, (1 + f) / 2); } else darken(B, x, y, f);
  }
}
export function toCanvas(s) {
  const k = document.createElement('canvas'); k.width = s.w; k.height = s.h;
  const g = k.getContext('2d'), im = g.createImageData(s.w, s.h);
  new Uint32Array(im.data.buffer).set(s.d); g.putImageData(im, 0, 0);
  return k;
}

// ---------- paletter ----------
const INK_G = hexc('#0a160e'), INK_W = hexc('#1c100a'), INK_S = hexc('#16151a');
const T = {
  pine: tones(['#173320', '#1f4429', '#2a5832', '#3a6f3c', '#56914c']),
  spruce: tones(['#132a26', '#1a3c34', '#245043', '#336652', '#4d836a']),
  young: tones(['#1d391c', '#2a5026', '#39692f', '#4e853b', '#70a650']),
  darkpine: tones(['#101f17', '#17301f', '#203f28', '#2c5232', '#41693f']),
  birch: tones(['#3e6c2b', '#528936', '#6ba543', '#8ac259', '#b2dc7c']),
  oak: tones(['#22451f', '#2f5b28', '#3f7433', '#538e40', '#75ad56']),
  autumn: tones(['#6e3f17', '#93581f', '#b8772a', '#d69a3c', '#f0c466']),
  bush: tones(['#203f1d', '#2c5527', '#3b6d31', '#4f873e', '#70a555']),
  trunk: tones(['#3a2414', '#5a3a20', '#7d5531']),
  birchBark: tones(['#2a2622', '#c9c2ad', '#ebe6d6']),
  rock: tones(['#43423c', '#5e5c53', '#7f7c70', '#a3a090', '#cac6b3']),
  mrock: tones(['#2f2a25', '#48413a', '#655c52', '#877c6f', '#ada08f']),
  moss: tones(['#2d5126', '#3f6b30', '#58893d']),
  fern: tones(['#244a22', '#356b2f', '#4f8c3c', '#6ea94c']),
  wood: tones(['#4a2a15', '#6e4222', '#9a6236', '#b97f48', '#d9a066', '#f0c48a']),
  grain: tones(['#7a4a24', '#a8703c', '#cf9a5c', '#e8bb80']),
};
export const TONES = T;

// ---------- gran: tre till sex våningar, ljus vänsterkant, skugga under varje våning ----------
export function pine(H, W, seed, tn = T.pine, ink = INK_G, tierH = 6.2) {
  const s = mk(W, H), cx = (W - 1) / 2;
  const trunkH = Math.max(2, Math.round(H * 0.14)), Hc = H - trunkH + 1;
  const tier = new Int8Array(W * H).fill(-1);
  const n = Math.max(2, Math.round(Hc / tierH));
  for (let k = n - 1; k >= 0; k--) {
    const bot = Math.min(Hc - 1, Math.round((Hc * (k + 1)) / n) - 1);
    const top = k === 0 ? 0 : Math.max(0, Math.round(bot - (Hc / n) * 1.9));
    const hwMax = (W / 2) * (0.4 + (0.6 * (k + 1)) / n);
    for (let y = top; y <= bot; y++) {
      const f = (y - top + 1) / (bot - top + 1);
      const hw = 0.5 + (hwMax - 0.5) * Math.pow(f, 0.85) + ((y + k + seed) & 1 ? 0.55 : -0.25);
      for (let x = 0; x < W; x++) {
        const dx = Math.abs(x - cx);
        if (dx > hw) continue;
        if (y === bot && dx > hw - 1.7 && rnd(x, k, seed) < 0.55) continue;
        tier[y * W + x] = k;
      }
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, k = tier[i]; if (k < 0) continue;
    const u = (x - cx) / (W / 2), up = y > 0 ? tier[i - W] : -1, up2 = y > 1 ? tier[i - 2 * W] : -1;
    let L = 2.15 - u * 1.55 + (rnd(x, y, seed + 7) - 0.5) * 0.8;
    if (up >= 0 && up !== k) L -= 1.7; else if (up2 >= 0 && up2 !== k && up === k) L -= 0.7;
    if (up < 0) L += 0.7;
    let c = tn[q(L, x, y, 4)];
    if (up < 0 && u < 0.15 && rnd(x, y, seed + 3) < 0.55) c = tn[4];
    s.d[i] = c;
  }
  const tw = W >= 28 ? 4 : W >= 15 ? 3 : 2, tx0 = Math.round(cx - tw / 2 + 0.01);
  for (let y = Hc - 2; y < H; y++) for (let j = 0; j < tw; j++) {
    const i = y * W + tx0 + j; if (tier[i] >= 0) continue;
    s.d[i] = T.trunk[j === 0 ? 2 : j === tw - 1 ? 0 : 1];
  }
  if (tw >= 3) { put(s, tx0 - 1, H - 1, T.trunk[1]); put(s, tx0 + tw, H - 1, T.trunk[0]); }
  return selout(s, ink);
}

// ---------- lövträd, björk och buske: en klump av cirklar, ljus uppe till vänster, lövklungor ----------
export function leafy(H, W, seed, kind, tn) {
  tn = tn || (kind === 'birch' ? T.birch : kind === 'bush' ? T.bush : T.oak);
  const s = mk(W, H), bush = kind === 'bush';
  const trunkH = bush ? 0 : Math.round(H * (kind === 'birch' ? 0.36 : 0.26));
  const Hc = bush ? H : H - trunkH + 2, cx = (W - 1) / 2;
  const R0 = Math.min(W / 2, Hc / 2) - 0.6, cy0 = Hc - R0 - 0.6;
  const C = [[cx, cy0, R0]];
  const nC = 3 + (hash2(seed, 1, 5) % 3);
  for (let i = 0; i < nC; i++) {
    const a = -Math.PI * (0.05 + 0.9 * rnd(i, seed, 11)), r = R0 * (0.42 + rnd(i, seed, 12) * 0.25), d = R0 - r * 0.85;
    C.push([cx + Math.cos(a) * d * (W > Hc ? 1.25 : 0.95), cy0 + Math.sin(a) * d * 0.95, r]);
  }
  if (W > Hc * 1.1) { C.push([cx - R0 * 0.75, cy0 + R0 * 0.25, R0 * 0.6]); C.push([cx + R0 * 0.75, cy0 + R0 * 0.25, R0 * 0.6]); }
  // stam först (kronan ritas över)
  if (!bush) {
    const tw = W >= 16 ? 3 : 2, tx0 = Math.round(cx - tw / 2 + 0.01);
    for (let y = Math.round(cy0); y < H; y++) for (let j = 0; j < tw; j++) {
      let c;
      if (kind === 'birch') { c = T.birchBark[j === tw - 1 ? 1 : 2]; if (rnd(tx0, y, seed + 9) < 0.22 || (j === 0 && rnd(y, 3, seed) < 0.12)) c = T.birchBark[0]; }
      else c = T.trunk[j === 0 ? 2 : j === tw - 1 ? 0 : 1];
      put(s, tx0 + j, y, c);
    }
    if (kind !== 'birch') { put(s, tx0 - 1, H - 1, T.trunk[1]); put(s, tx0 + tw, H - 1, T.trunk[0]); }
  }
  for (let y = 0; y < Hc; y++) for (let x = 0; x < W; x++) {
    let best = 0, bc = null;
    for (const c of C) { const v = 1 - Math.hypot(x + 0.5 - c[0], y + 0.5 - c[1]) / c[2]; if (v > best) { best = v; bc = c; } }
    if (!bc) continue;
    if (best < 0.16 && rnd(x, y, seed) < 0.5) continue;
    const nx = (x + 0.5 - bc[0]) / bc[2], ny = (y + 0.5 - bc[1]) / bc[2];
    let L = 1.85 - (nx * 0.95 + ny * 1.25) + (vnoise(x, y, 2.6, seed) - 0.5) * 1.15;
    if (best < 0.2) L -= 0.3;
    let c = tn[q(L, x, y, 4)];
    if (L > 3.1 && rnd(x, y, seed + 2) < 0.35) c = tn[4];
    s.d[y * W + x] = c;
  }
  return selout(s, kind === 'birch' ? hexc('#14200c') : INK_G);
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

// ---------- sten (mossig eller ren) ----------
export function rock(w, h, seed, tn = T.rock, moss = true) {
  const s = mk(w, h), cx = (w - 1) / 2, cy = (h - 1) / 2 + 0.5;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const nx = (x - cx) / (w / 2), ny = (y - cy) / (h / 2), a = Math.atan2(ny, nx);
    const rr = 0.92 + 0.1 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 5 + seed * 2);
    if (nx * nx + ny * ny > rr * rr) continue;
    let L = 2.0 - (nx * 0.9 + ny * 1.3) + (rnd(x >> 1, y >> 1, seed) - 0.5) * 0.9;
    if (ny > 0.45) L -= 0.6;
    let c = tn[q(L, x, y, 5)];
    if (moss && ny < -0.05 && vnoise(x, y, 2.5, seed + 4) > 0.42) c = T.moss[q(L * 0.7 - 0.2, x, y, 3)];
    s.d[y * w + x] = c;
  }
  s.ay = h - 1;
  return selout(s, INK_S, 0.35);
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
    if (y > 0 && rnd(x >> 1, y, seed) < 0.2) c = mulc(c, 0.8);
    if (y < 2 && vnoise(x, y, 3, seed) > 0.55) c = T.moss[y];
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
    if (y > 0 && y < 7 && rnd(x >> 2, y, 3) < 0.25) c = W[2];
    if (y === 3 && x > 0 && x < w - 1 && rnd(x, 7, 2) < 0.12) c = W[2];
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
    let c = l > 0.95 ? Rh : l > 0.55 ? R : l > 0.15 ? (bay(x, y) < (l - 0.15) / 0.4 ? R : Rl) : l > -0.2 ? Rl : Rd;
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
    if (hash2(x, y, seed + 31) % 11 === 0) k = Math.max(0, k - 1);
    put(s, x + 2, y, tn[k]);
  }
  // bruten topp: en ojämn kant
  for (let x = 0; x < w; x++) { const cut = 2 + (hash2(x, seed, 33) % 3) - (x > 5 ? 1 : 0); for (let y = 0; y < cut; y++) put(s, x + 2, y, 0); put(s, x + 2, cut, tn[4]); }
  for (let x = 1; x < w - 1; x++) if (hash2(x, seed, 34) % 3) put(s, x + 2, 2 + (hash2(x, seed, 33) % 3) - (x > 5 ? 1 : 0) + 1, T.moss[x % 3]);
  for (let y = 4; y < hgt - 1; y += 3) if (hash2(y, seed, 35) % 2) put(s, 2 + (y % 2 ? 0 : 1), y, T.moss[1]);
  s.ax = (w + 4) >> 1; s.ay = hgt + 2;
  return selout(s, INK_S, 0.35);
}
