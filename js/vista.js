// Målningarna: startskärmens utsikt (kvällshimmel, sol, två bergskedjor, skogssjö, granskog i djupet, ängen med green,
// timmerstuga, stig, lyktor, eldflugor, banvakten och mossfolket), loggans snidade träskylt och parkkartans vinjetter.
// Omritat 2026-12-23: plana toner och tydliga former i stället för raster. Granarna är samma som på banorna
// (natur.js pineForm). Det som står still ritas en gång till en dold canvas (cache per skärmstorlek).
import { PAL, rect, hash2, drawBall, glow } from './gfx.js';
import { pineForm } from './natur.js';
import { text, textW } from './font.js';
import { drawMoss, drawRangerBig, drawWalker, mossSprite } from './folk.js';
import { drawVillage } from './by.js';

const ok = typeof document !== 'undefined';
const canvas = (w, h) => { const k = document.createElement('canvas'); k.width = Math.max(1, w); k.height = Math.max(1, h); const g = k.getContext('2d'); g.imageSmoothingEnabled = false; return [k, g]; };
const px = (g, x, y, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
const hx = (c) => parseInt(c.slice(1), 16);
const hexOf = (n) => '#' + (n & 0xffffff).toString(16).padStart(6, '0');
function mixHex(a, b, t) { const A = hx(a), B = hx(b); const ch = (s) => Math.round(((A >> s) & 255) + ((((B >> s) & 255) - ((A >> s) & 255)) * t)); return hexOf((ch(16) << 16) | (ch(8) << 8) | ch(0)); }

// lodrät toning i plana band; varje bandgräns bryts upp av några vågräta streck så att den inte blir en linjal
function vgrad(g, x0, y0, w, h, stops, bh = 6) {
  const n = Math.max(2, Math.min(Math.round(h / bh), 22)), at = (p) => { let i = 0; while (i < stops.length - 2 && p > stops[i + 1][0]) i++; const [p0, c0] = stops[i], [p1, c1] = stops[i + 1]; return mixHex(c0, c1, Math.max(0, Math.min(1, (p - p0) / ((p1 - p0) || 1)))); };
  for (let b = 0; b < n; b++) {
    const ya = Math.round((h * b) / n), yb = Math.round((h * (b + 1)) / n), col = at(b / (n - 1));
    rect(g, x0, y0 + ya, w, yb - ya, col);
    if (b && h > 20) for (let x = -(hash2(b, h, 3) % 20); x < w; x += 15 + (hash2(x, b, 4) % 22)) {
      const l = 5 + (hash2(x, b, 6) % 12), a = Math.max(0, x), e = Math.min(w, x + l); if (e > a) rect(g, x0 + a, y0 + ya - 1, e - a, 1, col);
    }
  }
}
// slöja (dimma, dis) i plana steg: f(y) ger tätheten 0–1
function veil(g, x0, y0, w, h, col, f) {
  g.save();
  for (let y = 0; y < h; y++) { const k = Math.round(f(y / Math.max(1, h - 1)) * 6) / 6; if (k <= 0) continue; g.globalAlpha = Math.min(1, k); rect(g, x0, y0 + y, w, 1, col); }
  g.restore();
}
function ellipse(g, cx, cy, rx, ry, fn) {
  for (let y = Math.floor(-ry); y <= Math.ceil(ry); y++) {
    const half = rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2));
    for (let x = Math.round(-half); x <= Math.round(half); x++) { const col = fn(x / rx, y / ry, x, y); if (col) px(g, cx + x, cy + y, col); }
  }
}

// ---------- gran i valfri storlek: samma form som på banorna, här med mörk vänstersida och kvällsljus från höger ----------
// C: { dk, md, lt, rim?, trunk?, snow?, flip? }  (flip: ljuset från vänster, för dagsljusvinjetterna)
function pine(g, x, base, h, C, seed = 0) {
  x = Math.round(x); base = Math.round(base); h = Math.max(4, Math.round(h));
  const w = Math.max(3, Math.round(h * 0.6) | 1), F = pineForm(h, w, seed, h < 16 ? 4 : h < 34 ? 6 : 8), x0 = x - (w >> 1), y0 = base - h + 1;
  const T = [mixHex(C.dk, '#0c1420', 0.3), C.dk, C.md, C.lt, C.rim || C.lt], tr = C.trunk || C.dk;
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
    const t = F[y * w + (C.day ? xx : w - 1 - xx)]; if (t < 0) continue;
    let col = t > 4 ? tr : T[t];
    if (C.snow && (t === 4 || t === 3)) col = t === 4 ? '#ffffff' : C.snow;
    px(g, x0 + xx, y0 + y, col);
  }
}

// ---------- sten med mossa ----------
function rock(g, cx, cy, rw, rh, moss = true) {
  ellipse(g, cx + 1, cy + 1, rw / 2 + 1, rh / 2, () => 'rgba(8,16,10,0.35)');
  ellipse(g, cx, cy, rw / 2, rh / 2, (nx, ny) => {
    const l = -0.55 * nx - 0.8 * ny;
    if (ny > 0.55) return PAL.st3;
    if (moss && ny < -0.45 + Math.abs(nx) * 0.2) return l > 0.5 ? PAL.gr3 : PAL.gr2;
    return l > 0.45 ? PAL.st0 : l > -0.1 ? PAL.st1 : PAL.st2;
  });
}
// liten flugsvamp
function toadstool(g, x, y, s = 1) {
  rect(g, x, y - 2 * s, s, 2 * s, PAL.cr1);
  rect(g, x - s, y - 3 * s, 3 * s, s, PAL.rd1); px(g, x - s, y - 3 * s, PAL.rd0); px(g, x, y - 4 * s, PAL.rd1); px(g, x, y - 3 * s, PAL.white);
}
function flower(g, x, y, col) { px(g, x, y + 1, PAL.gr0); px(g, x, y, col); }
function tuft(g, x, y, dk, lt) { px(g, x, y, dk); px(g, x + 2, y, dk); px(g, x + 1, y - 1, lt); px(g, x + 1, y, dk); }

// =====================================================================================================
// Startskärmen
// =====================================================================================================
// kvällshimlen: tonerna uppifrån och ner (vgrad gör plana band av dem)
const SKY = [[0, '#1c2348'], [0.25, '#37305e'], [0.45, '#6a3f6e'], [0.62, '#a95070'], [0.77, '#e0745c'], [0.9, '#f8a860'], [1, '#ffdf96']];
let homeCache = null;
function homeLayout(o) {
  const { W, x, w, horizon: H0, py } = o;
  const gy = H0 + 40, mh = py - gy;
  const gcx = Math.round(x + w * 0.6), gcy = Math.round(gy + mh * 0.56), grx = Math.round(Math.min(w * 0.36, 84)), gry = Math.round(Math.max(9, Math.min(mh * 0.28, 26)));
  const hole = { x: Math.round(gcx + grx * 0.45), y: gcy - 2 };
  const cab = { x: Math.round(x + 10), base: gy + 17, w: 48, wallH: 19, roofH: 18 };
  const log = { x: Math.round(x + w * 0.04), y: py - 4, w: 30 };
  const rockR = { x: Math.round(x + w * 0.9), y: Math.round(gy + mh * 0.42) };
  const lanterns = [{ x: cab.x + 60, y: gy + 22 }, { x: Math.round(x + w * 0.2), y: Math.round(gy + mh * 0.64) }];
  return { W, H0, gy, mh, py, x, w, gcx, gcy, grx, gry, hole, cab, log, rockR, lanterns, logoBot: o.logoBot || H0 - 80, sun: { x: Math.round(W * 0.7), y: H0 - 27 } };
}
function buildSky(L) {
  const [k, g] = canvas(L.W, L.gy);
  vgrad(g, 0, 0, L.W, L.H0 + 8, SKY);
  rect(g, 0, L.H0 + 8, L.W, L.gy - L.H0 - 8, '#ffd890');
  // solen: stor och låg, med två plana strålringar
  const s = L.sun;
  ellipse(g, s.x, s.y, 27, 27, (nx, ny) => (nx * nx + ny * ny > 0.55 ? 'rgba(255,214,130,0.14)' : 'rgba(255,220,140,0.3)'));
  ellipse(g, s.x, s.y, 13, 13, (nx, ny) => { const d = Math.hypot(nx + 0.12, ny + 0.16); return d > 0.86 ? '#ffc868' : d > 0.55 ? '#ffe49a' : '#fff6cc'; });
  // månskära uppe till vänster
  const mx = Math.round(L.W * 0.14), my = Math.max(Math.round(L.logoBot) + 12, Math.round(L.H0 * 0.3));
  ellipse(g, mx, my, 5, 5, (nx, ny, X, Y) => {
    const ox = X - 2.2, oy = Y + 1.6;
    if (ox * ox + oy * oy < 18) return null;
    return nx < -0.5 ? '#fffbe8' : ny > 0.4 ? '#d8cca8' : '#f3ecd0';
  });
  return k;
}
// två bergskedjor: hopfällda plan med solsida åt höger, skuggsida åt vänster och snö på topparna
function mountains(g, L) {
  const kedja = (peaks, base, C, snow) => {
    for (let x = 0; x < L.W; x++) {
      let best = null; for (const p of peaks) { const y = p.y + Math.abs(x - p.x) * p.k + (hash2(x >> 2, p.x, 5) % 3) - 1; if (!best || y < best.y) best = { y, p }; }
      const top = Math.round(best.y), p = best.p; if (top >= base) continue;
      for (let y = top; y < base; y++) {
        // åsen slingrar sig ner från toppen och skiljer solsidan från skuggsidan
        const d = y - p.y, rx = p.x + Math.sin(d * 0.3 + p.x) * 2.5 - d * 0.14, sun = x > rx, rib = Math.abs(x - p.x) > 6 && ((x - p.x) * (sun ? 1 : -1) - d * 0.55) % 17 < 5 && d > 7;
        let col = sun ? (rib ? C[2] : C[3]) : (rib ? C[0] : C[1]);
        const sl = p.y + snow + (hash2(x >> 1, p.x, 7) % 4) * 1.5 + (Math.abs(x - p.x) % 5 < 2 ? 3 : 0);
        if (snow && y < sl && d >= 0) col = sun ? '#ffd8b8' : '#b48aa8';
        px(g, x, y, col);
      }
      if (x > p.x) px(g, x, top, C[4]);
    }
  };
  const W = L.W, b = L.H0 + 10;
  kedja([[0.02, 34, 0.62], [0.22, 47, 0.7], [0.45, 33, 0.6], [0.92, 38, 0.6], [1.1, 30, 0.6]].map(([f, h, k]) => ({ x: Math.round(W * f), y: L.H0 - h, k })), b, ['#6b4a78', '#775282', '#a8687e', '#bc7884', '#f0a88c'], 8);
  kedja([[-0.05, 17, 0.42], [0.13, 21, 0.45], [0.36, 17, 0.4], [0.6, 14, 0.36], [0.82, 22, 0.44], [1.04, 18, 0.42]].map(([f, h, k]) => ({ x: Math.round(W * f), y: L.H0 - h, k })), b, ['#4c3c64', '#56446c', '#74506e', '#845a72', '#b87878'], 0);
}
function forestBand(g, L, base, hmin, hmax, step, C, fill, seed, gap = null) {
  if (gap) { rect(g, 0, base - 1, gap[0], (L.gy + 2) - base + 1, fill); rect(g, gap[1], base - 1, L.W - gap[1], (L.gy + 2) - base + 1, fill); } else rect(g, 0, base - 1, L.W, (L.gy + 2) - base + 1, fill);
  for (let i = -1, xx = -4; xx < L.W + 8; i++) {
    const h = hash2(i, seed, 13), ph = hmin + (h % (hmax - hmin + 1));
    if (!gap || xx < gap[0] + 2 || xx > gap[1] - 2) pine(g, xx, base + (h >>> 9) % 3, ph, C, seed * 31 + i);
    xx += step + ((h >>> 5) % 4);
  }
}
function buildLand(L) {
  const [k, g] = canvas(L.W, L.py + 12);
  const { W, H0, gy, mh, py } = L;
  mountains(g, L);
  veil(g, 0, H0 - 4, W, 12, '#e08c78', (p) => 0.42 * p);
  // skog i tre lager: blålila längst bort, blågrön i mitten, varm grön närmast ängen
  forestBand(g, L, H0 + 8, 8, 14, 4, { dk: '#443c60', md: '#4e4468', lt: '#5e4e70', rim: '#94647c' }, '#443c60', 1);
  // skogssjön som speglar himlen
  const sx = Math.round(L.x + L.w * 0.64), sw = Math.round(L.w * 0.3), sy = H0 + 20;
  rect(g, 0, H0 + 9, W, gy - H0 - 8, '#2c3e4c');
  forestBand(g, L, H0 + 19, 11, 18, 6, { dk: '#263c4a', md: '#2e4a50', lt: '#3c5c56', rim: '#8a7258' }, '#263c4a', 4);
  ellipse(g, sx, sy + 8, sw, 9, (nx, ny, X, Y) => (ny < -0.82 ? '#ffe2a0' : Math.abs(X + (L.sun.x - sx) * -1) < 5 + (Y & 1) * 3 ? '#ffd888' : (Y + 20) % 5 === 0 && (X + 90) % 23 < 11 ? '#f8b070' : ny < -0.2 ? '#d87868' : '#a45a70'));
  forestBand(g, L, H0 + 35, 15, 26, 7, { dk: '#17302c', md: '#204034', lt: '#2e563a', rim: '#d09a50', trunk: '#38221c' }, '#17302c', 2, [sx - sw + 8, sx + sw - 8]);
  // ängen: kvällssolen ligger på längst bort, saftigt grönt närmast
  vgrad(g, 0, gy, W, py + 12 - gy, [[0, '#7c9640'], [0.14, '#5e8c3e'], [0.5, '#569442'], [1, '#64a848']], 9);
  // gräset: v-formade tuvor som växer mot förgrunden
  for (let i = 0; i < 90; i++) {
    const h = hash2(i, 5, 21), x = h % W, y = gy + 5 + ((h >>> 10) % Math.max(4, mh + 6)), nr = (y - gy) / Math.max(1, mh);
    px(g, x, y, '#9cd05c'); px(g, x + 2, y, '#9cd05c'); px(g, x + 1, y + 1, '#3f7a38'); if (nr > 0.45) { px(g, x, y - 1, '#b8e070'); px(g, x + 1, y, '#4c8a3c'); }
  }
  // gran nära till höger och vänster (ramar in bilden)
  const near = { dk: '#16302e', md: '#1f4436', lt: '#30603a', rim: '#e0a04c', trunk: '#4a2c1e' };
  pine(g, L.x + L.w - 3, gy + 14, 66, near, 91);
  pine(g, L.x + L.w + 12, gy + 26, 78, near, 92);
  pine(g, L.x - 4, gy + 5, 62, near, 93); pine(g, L.x + 66, gy + 2, 40, near, 94);
  // stigen från stugan
  path(g, L);
  cabin(g, L);
  // greenen
  green(g, L);
  // stenar, stock, svampar och blommor
  rock(g, L.rockR.x, L.rockR.y, 14, 9);
  rock(g, L.rockR.x - 9, L.rockR.y + 4, 7, 5, false);
  rock(g, Math.round(L.x + L.w * 0.34), py - 10, 9, 6);
  logArt(g, L.log.x, L.log.y, L.log.w);
  toadstool(g, L.rockR.x + 7, L.rockR.y + 5); toadstool(g, L.rockR.x + 10, L.rockR.y + 6);
  toadstool(g, L.log.x + L.log.w + 3, L.log.y + 3);
  const fl = [PAL.cr0, PAL.au1, PAL.rd0, '#c8a8f0'];
  for (let i = 0; i < 40; i++) {
    const h = hash2(i, 8, 2), x = L.x + (h % L.w), y = gy + 6 + ((h >>> 9) % Math.max(4, mh - 4));
    if (Math.abs((x - L.gcx) / (L.grx + 6)) ** 2 + Math.abs((y - L.gcy) / (L.gry + 5)) ** 2 < 1) continue;
    flower(g, x, y, fl[h % 4]);
  }
  // förgrund: höga grässtrån och ormbunkar längs kanten mot panelen
  for (let x = -2; x < W + 2; x += 2) {
    const h = hash2(x, 9, 4); if (h % 3 === 0) continue;
    const hh = 3 + (h % 6), lean = (h >>> 5) % 3 - 1;
    for (let k = 0; k < hh; k++) px(g, x + (k > hh / 2 ? lean : 0), py + 8 - k, k > hh - 2 ? '#5a9a44' : k > hh / 2 ? '#3a6a30' : '#28462a');
  }
  fern(g, L.x + 4, py + 4, 1); fern(g, L.x + L.w - 6, py + 4, -1);
  return k;
}
function fern(g, x, y, dir) {
  for (let i = 0; i < 16; i++) {
    const fx = x + dir * i, fy = y - Math.round(Math.sin((i / 16) * Math.PI * 0.8) * 10);
    px(g, fx, fy, '#2f5a2c');
    if (i % 2 === 0 && i < 14) { const l = 3 - Math.floor(i / 6); for (let k = 1; k <= l; k++) { px(g, fx, fy - k, '#4c8a3a'); px(g, fx, fy + k, '#2a4a28'); } }
  }
}
function logArt(g, x, y, w) {
  rect(g, x + 1, y + 6, w, 2, 'rgba(8,16,10,0.35)');
  rect(g, x, y, w, 7, PAL.wd3);
  rect(g, x, y + 1, w, 2, PAL.wd2);
  rect(g, x, y + 5, w, 2, PAL.wd4);
  for (let i = 0; i < w; i += 4) px(g, x + i + (hash2(i, y, 1) % 3), y + 3, PAL.wd4);
  // mossa ovanpå
  for (let i = 0; i < w; i++) { if (hash2(i, 2, 9) % 4) px(g, x + i, y, PAL.gr2); if (hash2(i, 3, 9) % 3 === 0) px(g, x + i, y - 1, PAL.gr3); }
  // snittytan med årsringar
  ellipse(g, x + w, y + 3, 3, 3.5, (nx, ny) => { const d = Math.sqrt(nx * nx + ny * ny); return d > 0.8 ? PAL.wd2 : d > 0.45 ? PAL.wd0 : d > 0.25 ? PAL.wd1 : PAL.wd0; });
}
const pathPoints = (L) => ({ ax: L.cab.x + 38, ay: L.cab.base + 5, bx: Math.round(L.x + L.w * 0.28), by: L.py + 10, mx: L.cab.x + 62, my: Math.round((L.cab.base + 1 + L.py + 10) / 2) });
function pathAt(P, t) {
  const x = (1 - t) ** 2 * P.ax + 2 * (1 - t) * t * P.mx + t * t * P.bx, y = (1 - t) ** 2 * P.ay + 2 * (1 - t) * t * P.my + t * t * P.by;
  const dx = 2 * (1 - t) * (P.mx - P.ax) + 2 * t * (P.bx - P.mx), dy = 2 * (1 - t) * (P.my - P.ay) + 2 * t * (P.by - P.my);
  return { x, y, dx, dy };
}
function path(g, L) {
  const P = pathPoints(L), N = 9;
  for (let i = 0; i <= N; i++) {
    const t = i / N, { x, y } = pathAt(P, t);
    const s = 2 + t * 4;
    ellipse(g, Math.round(x) + 1, Math.round(y) + 1, s + 0.5, s * 0.45 + 0.5, () => 'rgba(8,16,10,0.3)');
    ellipse(g, Math.round(x), Math.round(y), s, s * 0.45, (nx, ny) => (ny > 0.4 ? PAL.st2 : -0.5 * nx - 0.8 * ny > 0.35 ? PAL.st0 : PAL.sa2));
  }
}
function cabin(g, L) {
  const { x, base, w, wallH, roofH } = L.cab, wy = base - wallH, W1 = ['#4a2a22', '#74442c', '#9c6238', '#c48448', '#e8b06a'];
  rect(g, x - 3, base + 1, w + 12, 2, 'rgba(24,30,30,0.4)'); rect(g, x + 2, base + 3, w + 12, 1, 'rgba(24,30,30,0.25)');
  // stengrund
  for (let i = -1; i < w + 1; i += 5) { rect(g, x + i, base - 2, 5, 3, i % 2 ? PAL.st2 : PAL.st1); rect(g, x + i, base - 2, 4, 1, PAL.st0); rect(g, x + i + 4, base - 2, 1, 3, PAL.st3); }
  // liggande stockar, varje stock rund: ljus rygg, mörk undersida, knutar i hörnen
  for (let r = 0; r < wallH - 2; r += 4) {
    const y = wy + r;
    rect(g, x, y, w, 4, W1[2]); rect(g, x, y, w, 1, W1[4]); rect(g, x, y + 1, w, 1, W1[3]); rect(g, x, y + 3, w, 1, W1[0]);
    for (let i = 0; i < 3; i++) { const h = hash2(i, r, 6); rect(g, x + 4 + (h % (w - 14)), y + 2, 4 + (h % 5), 1, W1[1]); }
    for (const ex of [x - 2, x + w - 1]) { rect(g, ex, y, 3, 3, W1[4]); px(g, ex + 1, y + 1, W1[1]); rect(g, ex, y + 3, 3, 1, W1[0]); }
  }
  rect(g, x, wy, w, 2, W1[0]);   // takets skugga
  // fönstret: varmt ljus, spröjs, luckor och blomlåda
  const wx = x + 9, yy = wy + 4;
  rect(g, wx - 1, yy - 1, 12, 10, W1[0]); rect(g, wx, yy, 10, 8, '#ffc858'); rect(g, wx, yy, 10, 3, '#ffe898'); px(g, wx + 1, yy + 1, '#fffbe0'); px(g, wx + 2, yy, '#fffbe0');
  rect(g, wx + 4, yy, 2, 8, W1[1]); rect(g, wx, yy + 4, 10, 1, W1[1]);
  for (const lx of [wx - 5, wx + 11]) { rect(g, lx, yy - 1, 4, 10, '#3c7a4a'); rect(g, lx, yy - 1, 4, 1, '#74b464'); rect(g, lx + 3, yy, 1, 9, '#265a3a'); rect(g, lx + 1, yy + 2, 1, 5, '#265a3a'); }
  rect(g, wx - 2, yy + 9, 14, 3, W1[2]); rect(g, wx - 2, yy + 9, 14, 1, W1[4]);
  for (let i = 0; i < 6; i++) { px(g, wx - 1 + i * 2, yy + 8, ['#f07a5a', '#ffd860', '#f8a8b8'][i % 3]); px(g, wx + i * 2, yy + 8, '#6cb04c'); }
  // dörren med rundat överstycke, handtag och trappsten
  const dx = x + 32, dh = 15;
  rect(g, dx - 1, base - dh - 1, 11, dh, W1[0]); rect(g, dx, base - dh, 9, dh - 1, '#a04c30'); rect(g, dx, base - dh, 9, 1, '#d8784c'); rect(g, dx, base - dh, 1, dh - 1, '#d8784c');
  for (const i of [3, 6]) rect(g, dx + i, base - dh + 1, 1, dh - 2, '#74342a');
  rect(g, dx + 3, base - dh + 2, 3, 3, '#ffd870'); px(g, dx + 7, base - 8, '#ffe898');
  rect(g, dx - 2, base - 1, 13, 2, PAL.st1); rect(g, dx - 2, base - 1, 13, 1, PAL.st0);
  // skorstenen av natursten (bakom taket)
  const cx2 = x + w - 13, ct = wy - roofH - 3;
  for (let r = 0; r < 14; r++) { rect(g, cx2, ct + r, 8, 1, r % 4 === 3 ? PAL.st3 : PAL.st2); if (r % 4 < 3) { rect(g, cx2, ct + r, 3, 1, PAL.st1); px(g, cx2 + (r % 8 < 4 ? 3 : 5), ct + r, PAL.st3); } px(g, cx2 + 7, ct + r, '#e8a868'); }
  rect(g, cx2 - 1, ct - 2, 10, 2, PAL.st1); rect(g, cx2 - 1, ct - 2, 10, 1, PAL.st0);
  // taket: valmat, i rader av spån med ljus framkant, mossa i kluster
  const over = 6;
  for (let r = 0; r < roofH; r++) {
    const f = r / (roofH - 1), a = Math.round(x + 9 - (9 + over) * f), b = Math.round(x + w - 9 + (9 + over) * f), row = Math.floor(r / 3), rr = r % 3;
    for (let X = a; X <= b; X++) {
      const k = (X + row * 4 + 60) % 8;
      let col = rr === 2 ? '#5c3040' : rr === 0 ? '#c8705a' : '#a0504c';
      if (k === 0) col = '#5c3040'; else if (rr < 2 && hash2(Math.floor((X + row * 4 + 60) / 8), row, 9) % 4 === 0) col = rr ? '#8a4448' : '#b46054';
      if (X === a || X === b) col = '#4a2834';
      px(g, X, wy - roofH + r + 1, col);
    }
  }
  rect(g, x + 8, wy - roofH, w - 15, 1, '#eca078');
  rect(g, x - over, wy + 1, w + 2 * over + 1, 2, W1[1]); rect(g, x - over, wy + 1, w + 2 * over + 1, 1, W1[3]);
  for (const [mx, my, mw] of [[x - 4, wy - 2, 9], [x + 1, wy - 5, 6], [x + 40, wy - 1, 10], [x + 12, wy - roofH, 7]]) { rect(g, mx, my, mw, 2, '#5a9440'); rect(g, mx + 1, my - 1, mw - 3, 1, '#94c85a'); rect(g, mx + 1, my + 2, mw - 4, 1, '#3c6c38'); }
}
function green(g, L) {
  const { gcx, gcy, grx, gry } = L;
  // skugga och krage
  ellipse(g, gcx + 2, gcy + 2, grx + 3, gry + 2, () => 'rgba(8,16,10,0.25)');
  ellipse(g, gcx, gcy, grx + 3, gry + 2, (nx, ny) => (ny > 0.55 ? '#3c6e30' : '#4a8238'));
  ellipse(g, gcx, gcy, grx, gry, (nx, ny, X, Y) => {
    const stripe = Math.floor((X + 200) / 7) % 2;
    let col = stripe ? '#7cc05a' : '#6aae4c';
    if (ny < -0.86) col = '#a6d878';
    else if (ny > 0.8) col = '#548f3e';
    else if (nx > 0.62) col = stripe ? '#a4d060' : '#8cc054';   // solsidan
    return col;
  });
  // hålet
  const h = L.hole;
  ellipse(g, h.x, h.y, 3, 1.5, (nx, ny) => (ny > 0.3 ? '#3a5a2a' : '#0e1a10'));
}
function flagArt(c, x, y, t) {
  rect(c, x, y - 18, 1, 18, PAL.cr1); rect(c, x + 1, y - 18, 1, 18, PAL.cr3);
  rect(c, x, y - 19, 2, 1, PAL.au1);
  const w = Math.floor(t * 4) % 3;
  for (let i = 0; i < 9; i++) {
    const hgt = Math.max(1, Math.round(6 * (1 - i / 9))), dy = Math.round(Math.sin(t * 5 - i * 0.7) * (i / 9) * 1.4);
    rect(c, x + 2 + i, y - 18 + dy + (6 - hgt) / 2, 1, hgt, i < 2 ? '#a8342a' : (i + w) % 4 === 0 ? '#f07a5a' : '#e0563f');
  }
}
export function drawHomeScene(c, t, o) {
  if (!ok) return;
  const key = [o.W, o.H, o.x, o.w, o.horizon, o.py, o.logoBot].join(':');
  if (!homeCache || homeCache.key !== key) { const L = homeLayout(o); homeCache = { key, L, sky: buildSky(L), land: buildLand(L) }; }
  const { L, sky, land } = homeCache;
  c.drawImage(sky, 0, 0);
  // under panelen fortsätter marken: gräset mörknar i två plan ner mot skärmens kant
  rect(c, 0, L.py + 8, L.W, o.H, '#4c8a40'); rect(c, 0, L.py + 70, L.W, o.H, '#3a7038'); rect(c, 0, L.py + 150, L.W, o.H, '#2c5832');
  // stjärnor som tindrar
  for (let i = 0; i < 34; i++) {
    const h = hash2(i, 3, 5), sx = h % L.W, sy = (h >>> 8) % Math.max(10, Math.floor(L.H0 * 0.45));
    const tw = Math.sin(t * (1 + (h % 5) * 0.4) + i) ;
    if (tw > -0.3) rect(c, sx, sy, 1, 1, tw > 0.75 && h % 3 === 0 ? PAL.white : '#cfc8e0');
    if (tw > 0.92 && h % 4 === 0) { rect(c, sx - 1, sy, 3, 1, 'rgba(255,255,255,0.35)'); rect(c, sx, sy - 1, 1, 3, 'rgba(255,255,255,0.35)'); }
  }
  // moln som driver, upplysta underifrån
  for (let i = 0; i < 4; i++) {
    const h = hash2(i, 11, 3), cw = 30 + (h % 30), cy = Math.round(L.logoBot + 8 + (L.H0 - 34 - L.logoBot) * ((i % 3) / 2)) + ((h >>> 6) % 8);
    const cx = Math.round(((h >>> 3) % (L.W + 60) + t * (1.2 + i * 0.35)) % (L.W + 70)) - 50;
    cloud(c, cx, cy, cw, i);
  }
  c.drawImage(land, 0, 0);
  drawVillage(c, L, t);   // mossfolkets by (s6)
  // rök ur skorstenen
  const ch = { x: L.cab.x + L.cab.w - 9, y: L.cab.base - L.cab.wallH - L.cab.roofH - 6 };
  for (let i = 0; i < 6; i++) {
    const k = ((t * 0.22 + i / 6) % 1), r = 1 + k * 3;
    c.globalAlpha = 0.55 * (1 - k);
    rect(c, ch.x + Math.sin(t * 0.8 + i * 2) * 2 + k * 10 - r, ch.y - k * 26 - r, r * 2, r * 1.6, '#c8b8c8');
    c.globalAlpha = 1;
  }
  // varma ljus: fönstret och lyktorna fladdrar
  const fl = (s) => 1 + Math.sin(t * 9 + s) * 0.12 + Math.sin(t * 23 + s * 3) * 0.08;
  glow(c, L.cab.x + 14, L.cab.base - 11, 15, '#ffc060', 1.2 * fl(1));
  for (const [i, l] of L.lanterns.entries()) lantern(c, l.x, l.y, fl(i * 2.3));
  // en besökare går stigen från stugan ner mot oss, och senare tillbaka in
  const k = (t % 6) / 6, cheer = k > 0.6 && k < 0.86;
  const cyc = t % 40, P = pathPoints(L);
  if (cyc < 14 || (cyc > 20 && cyc < 34)) {
    const down = cyc < 14, u = down ? cyc / 14 : 1 - (cyc - 20) / 14;
    const q = pathAt(P, u * 0.95), dir = Math.abs(q.dx) > Math.abs(q.dy) * 1.2 ? ((q.dx > 0) === down ? 'right' : 'left') : (down ? 'down' : 'up');
    drawWalker(c, q.x, q.y, 0, dir, t);
  }
  // mossgubben på taket
  drawMoss(c, L.cab.x + 18, L.cab.base - L.cab.wallH - L.cab.roofH + 2, { kind: 'acorn', body: 2, t, cheer, seed: 4, shadow: false });
  // hålet, flaggan och greenens figurer (bakifrån och framåt)
  const H = L.hole;
  flagArt(c, H.x, H.y, t);
  drawMoss(c, H.x + 14, H.y + 6, { kind: 'mushroom', body: 0, t, cheer, seed: 1 });
  drawMoss(c, L.rockR.x + 2, L.rockR.y + 1, { kind: 'leaf', body: 1, t, cheer, seed: 2, flip: true });
  // banvakten puttar: tillbakasving, slag, bollen rullar och sjunker, ny boll
  const vx = Math.round(L.gcx - L.grx * 0.62), vy = L.gcy + 5;
  let sw = 0;
  if (k > 0.86) sw = -Math.min(1, (k - 0.86) / 0.1);
  else if (k < 0.04) sw = -1 + (k / 0.04) * 1.6;
  else if (k < 0.3) sw = 0.6 * (1 - Math.max(0, (k - 0.15) / 0.15));
  drawRangerBig(c, vx, vy, sw, t);
  const bx0 = vx + 12, by0 = vy - 1, rollK = Math.min(1, k / 0.55), ease = 1 - (1 - rollK) ** 2;
  if (k < 0.6) drawBall(c, Math.round(bx0 + (H.x - bx0) * ease), Math.round(by0 + (H.y - by0) * ease), o.ball);
  else if (k > 0.74) drawBall(c, bx0, by0, o.ball);
  drawMoss(c, Math.round(L.gcx - L.grx * 0.12), L.gcy + L.gry + 6, { kind: 'flower', body: 0, t, cheer, seed: 5 });
  drawMoss(c, L.log.x + 12, L.log.y, { kind: 'sprout', body: 1, t, cheer, seed: 6 });
  if (cheer) for (let i = 0; i < 10; i++) { const a = i * 0.63 + t * 2, r = 8 + (k - 0.6) * 70; rect(c, H.x + Math.cos(a) * r, H.y - 8 + Math.sin(a) * r * 0.6, 1, 1, [PAL.au1, PAL.cr0, PAL.gr4, PAL.rd0][i % 4]); }
  // eldflugor
  for (let i = 0; i < 14; i++) {
    const h = hash2(i, 3, 9), fx = (h % L.W) + Math.sin(t * 0.6 + i) * 8, fy = L.H0 + 10 + ((h >>> 8) % Math.max(8, L.py - L.H0 - 20)) + Math.cos(t * 0.8 + i * 2) * 5;
    const on = Math.sin(t * 1.7 + i * 1.9);
    if (on > 0.1) { glow(c, fx, fy, 4, '#d8ff7a', on); rect(c, fx, fy, 1, 1, on > 0.6 ? '#f4ffb0' : '#b8e070'); }
  }
  return L;
}
// ett moln: runda bullar med lila skugga och solen underifrån (ritas en gång per storlek)
const CLOUDS = new Map();
function cloud(c, x, y, w, i) {
  let im = CLOUDS.get(w + ':' + i);
  if (!im) {
    const h = 13, [k, g] = canvas(w, h), P = [], n = 3 + (i % 3);
    for (let j = 0; j < n; j++) { const f = (j + 0.5) / n, r = (j === 1 + (i % 2) ? 5.4 : 3.6) - Math.abs(f - 0.5) * 2; P.push([4 + f * (w - 8), h - 3 - r * 0.7, r]); }
    const inn = (X, Y) => (Y < h - 2 && Y > 0 && P.some(([a, b, r]) => ((X - a) / (r * 1.7)) ** 2 + ((Y - b) / r) ** 2 < 1)) || (Y >= h - 5 && Y < h - 2 && X > 2 + (h - Y) && X < w - 3 - (h - Y));
    for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) if (inn(X, Y)) px(g, X, Y, !inn(X, Y + 1) ? '#ffd090' : !inn(X, Y + 2) || !inn(X + 1, Y + 1) ? '#f49a78' : !inn(X, Y - 2) ? '#9a5e84' : '#c4707e');
    CLOUDS.set(w + ':' + i, im = k);
  }
  c.drawImage(im, x, y - 5);
}
function lantern(c, x, y, f) {
  rect(c, x + 1, y - 1, 2, 2, PAL.shadow);
  rect(c, x, y - 11, 1, 11, PAL.wd3); rect(c, x + 1, y - 11, 1, 11, PAL.wd4);
  rect(c, x - 1, y - 11, 5, 1, PAL.wd3);
  rect(c, x + 2, y - 10, 1, 1, PAL.st3);
  rect(c, x + 1, y - 9, 3, 1, PAL.st4);
  rect(c, x + 1, y - 8, 3, 3, '#ffd870'); rect(c, x + 2, y - 7, 1, 1, '#fff6c8');
  rect(c, x + 1, y - 5, 3, 1, PAL.st4);
  glow(c, x + 2, y - 7, 12, '#ffc060', 1.4 * f);
}

// =====================================================================================================
// Loggan: snidad träskylt med ram, två plankor, guldtext och kvistar med kottar
// =====================================================================================================
const goldCache = new Map();
function goldText(s, scale, stops) {
  const key = s + scale + stops.join();
  let k = goldCache.get(key);
  if (k) return k;
  const w = textW(s, scale) + 2, h = 10 * scale;
  const [cv, g] = canvas(w, h);
  text(g, s, 0, 0, { scale, color: '#ffffff' });
  g.globalCompositeOperation = 'source-atop';
  const n = stops.length;
  for (let y = 0; y < h; y++) { g.fillStyle = stops[Math.min(n - 1, Math.floor((y / (7 * scale)) * n))]; g.fillRect(0, y, w, 1); }
  goldCache.set(key, cv);
  return cv;
}
function drawGold(c, s, cx, y, scale, stops, edge) {
  const im = goldText(s, scale, stops), x = Math.round(cx - textW(s, scale) / 2);
  const dark = goldText(s, scale, [edge]), deep = goldText(s, scale, ['#2a1206']);
  // snidad i träet: djup skugga snett nedåt, 1 px mörk kant runt, sedan guldet
  c.drawImage(deep, x + 1, y + 3); c.drawImage(deep, x, y + 3);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 2], [1, 2]]) c.drawImage(dark, x + dx, y + dy);
  c.drawImage(im, x, y);
}
export function drawLogo(c, lx, ly, lw, lh, t) {
  lx = Math.round(lx); ly = Math.round(ly);
  const bob = Math.round(Math.sin(t * 1.3) * 1.2), y = ly + bob;
  // repen
  for (const rx of [lx + 18, lx + lw - 19]) for (let yy = ly - 12; yy < y + 2; yy++) { rect(c, rx, yy, 1, 1, (yy & 1) ? '#c8a870' : '#8a6a3a'); rect(c, rx + 1, yy, 1, 1, '#5a4020'); }
  // skylten: skugga, tjocklek, ram, plankor
  rect(c, lx + 3, y + lh + 1, lw - 4, 3, 'rgba(8,16,10,0.4)');
  rect(c, lx + 2, y, lw - 4, lh + 2, '#3a1a0a'); rect(c, lx, y + 2, lw, lh - 2, '#3a1a0a');
  rect(c, lx + 2, y + lh - 2, lw - 4, 3, '#5a2c12');
  rect(c, lx + 1, y + 1, lw - 2, lh - 2, '#7a3e1a');
  rect(c, lx + 2, y + 1, lw - 4, 1, '#b8743a'); rect(c, lx + 1, y + 2, 1, lh - 5, '#a0602c');
  rect(c, lx + lw - 2, y + 2, 1, lh - 4, '#5a2c12');
  const ix = lx + 4, iy = y + 4, iw = lw - 8, ih = lh - 9;
  rect(c, ix - 1, iy - 1, iw + 2, ih + 2, '#4a220e');
  const half = Math.floor(ih / 2);
  for (let r = 0; r < ih; r++) {
    const pl = r < half ? 0 : 1, rr = pl ? r - half : r, ph = pl ? ih - half : half;
    let col = rr === 0 ? '#e09a58' : rr === ph - 1 ? '#8a4a22' : '#c06c32';
    rect(c, ix, iy + r, iw, 1, col);
    if (rr > 2 && rr < ph - 2 && rr % 4 === 1) for (let i = 4 + (hash2(r, pl, 17) % 30); i < iw - 30; i += 46 + (hash2(i, r, 3) % 30)) { const n = 14 + (hash2(i, r, 5) % 14); rect(c, ix + i, iy + r, n, 1, '#a85a2c'); rect(c, ix + i + n, iy + r + 1, 5, 1, '#a85a2c'); }
  }
  // kvisthål
  for (const [kx, ky] of [[ix + 12, iy + 7], [ix + iw - 26, iy + ih - 6]]) { rect(c, kx, ky, 3, 2, '#8a4a22'); rect(c, kx + 1, ky, 1, 1, '#5a2c12'); }
  // guldlist innanför ramen
  rect(c, ix + 2, iy + 2, iw - 4, 1, '#d9a32a'); rect(c, ix + 2, iy + ih - 3, iw - 4, 1, '#9c6a16');
  rect(c, ix + 2, iy + 2, 1, ih - 4, '#d9a32a'); rect(c, ix + iw - 3, iy + 2, 1, ih - 4, '#9c6a16');
  // spikar
  for (const [nx, ny] of [[lx + 3, y + 3], [lx + lw - 5, y + 3], [lx + 3, y + lh - 6], [lx + lw - 5, y + lh - 6]]) { rect(c, nx, ny, 2, 2, PAL.st3); rect(c, nx, ny, 1, 1, PAL.st0); }
  // texten
  drawGold(c, 'PINE PUTT', lx + lw / 2, y + 7, 2, ['#fff6b8', '#f8e070', '#f2d34b', '#e8b83a', '#d9a32a', '#b8801e'], '#4a220e');
  drawGold(c, 'MINI GOLF', lx + lw / 2, y + 26, 2, ['#ffffff', '#f6f8e6', '#eef0d8', '#e0e4c4', '#cfd9ae', '#b8c494'], '#4a220e');
  // granris med kottar i hörnen, mossa längs överkanten
  sprig(c, lx - 2, y - 1, 1, t); sprig(c, lx + lw + 1, y - 1, -1, t);
  for (const [k, n] of [[0.2, 14], [0.42, 9], [0.62, 16], [0.8, 8]]) { const mx = lx + Math.round(lw * k); rect(c, mx, y - 1, n, 2, PAL.gr0); rect(c, mx + 1, y - 2, n - 3, 2, PAL.gr1); rect(c, mx + 2, y - 2, Math.floor(n / 3), 1, PAL.gr3); rect(c, mx + n - 5, y + 1, 2, 1, PAL.gr0); }
  // emblem: kotte till vänster, flagga i hål till höger
  cone(c, lx + 16, y + 17);
  miniFlag(c, lx + lw - 24, y + 14, t);
}
function sprig(c, x, y, d, t) {
  // kvisten: barren sitter i klungor, ljusa överst och mörka under
  for (let i = 0; i < 18; i++) {
    const bx = x + d * i, by = y + Math.round(i * 0.35), k = i % 4;
    rect(c, bx, by - 1 - (k === 1 ? 2 : k === 2 ? 1 : 0), 1, 2 + (k === 1 ? 1 : 0), k === 1 ? PAL.gr2 : PAL.gr0);
    rect(c, bx, by + 1, 1, k === 3 ? 3 : 2, PAL.for4);
    if (k === 1) rect(c, bx, by - 3, 1, 1, PAL.gr3);
    rect(c, bx, by, 1, 1, '#5a3a1e');
  }
  const sw = Math.round(Math.sin(t * 1.6) * 0.6);
  cone(c, x + d * 6 - 2 + sw, y + 4, true);
}
function cone(c, x, y, small = false) {
  const rows = small ? ['.kk.', 'khdk', 'kbhk', 'kdbk', '.kk.'] : ['..kkkk..', '.khhbdk.', 'khdbbddk', 'kbbhdbdk', 'khdbbddk', 'kbbhdbdk', '.kdbbdk.', '.kbhddk.', '..kddk..', '...kk...'];
  const P = { k: '#3a1a0a', h: '#e0ac70', b: '#a8743e', d: '#7a4c2a' };
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (P[r[i]]) rect(c, x + i, y + j, 1, 1, P[r[i]]); });
  if (!small) { rect(c, x + 3, y - 2, 2, 2, '#7a4c2a'); rect(c, x + 5, y - 2, 3, 1, PAL.gr2); rect(c, x + 6, y - 3, 3, 1, PAL.gr3); }
}
function miniFlag(c, x, y, t) {
  ellipse(c, x + 4, y + 13, 6, 2, (nx, ny) => (ny < -0.2 ? PAL.gr3 : PAL.gr1));
  rect(c, x + 3, y + 12, 3, 1, '#0e1a10');
  rect(c, x + 4, y, 1, 13, PAL.cr1);
  const f = Math.floor(t * 3) % 2;
  rect(c, x + 5, y, 5 + f, 2, PAL.rd1); rect(c, x + 5, y + 2, 4 - f, 2, PAL.rd1); rect(c, x + 5, y, 2, 4, PAL.rd2);
}

// =====================================================================================================
// Parkkartan: små målade vinjetter. open = full färg · repair = trasig (bron, ingången) · locked = blek, övervuxen,
// med hänglås på en skylt · soon = blek i dimma, mossfolket bygger (byggnadsställning)
// =====================================================================================================
const vigCache = new Map();
export function drawAreaArt(c, a, state, x, y, w, h, t) {
  if (!ok) return;
  const key = `${a}:${state}:${w}x${h}`;
  let im = vigCache.get(key);
  if (!im) { im = vignette(a, state, w, h); vigCache.set(key, im); }
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.drawImage(im, x, y);
  live(c, a, state, x, y, w, h, t);
  c.restore();
  // ram: mörk kant och ljus innerkant uppe/vänster, som en inramad bild
  rect(c, x - 1, y - 1, w + 2, 1, '#2a160a'); rect(c, x - 1, y + h, w + 2, 1, '#2a160a'); rect(c, x - 1, y, 1, h, '#2a160a'); rect(c, x + w, y, 1, h, '#2a160a');
  c.save(); c.globalAlpha = 0.35; rect(c, x, y, w, 1, '#ffffff'); rect(c, x, y + 1, 1, h - 1, '#ffffff'); c.restore();
}
function vignette(a, state, w, h) {
  const [k, g] = canvas(w, h);
  const broken = state === 'repair';
  (VIG[a] || VIG.meadow)(g, w, h, broken);
  if (state === 'locked' || state === 'soon') {
    const im = g.getImageData(0, 0, w, h), d = im.data;
    const sat = state === 'locked' ? 0.28 : 0.42, dark = state === 'locked' ? 0.72 : 0.86;
    for (let i = 0; i < d.length; i += 4) {
      const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
      d[i] = (l + (d[i] - l) * sat) * dark; d[i + 1] = (l + (d[i + 1] - l) * sat) * dark; d[i + 2] = (l + (d[i + 2] - l) * sat) * dark + (state === 'soon' ? 10 : 4);
    }
    g.putImageData(im, 0, 0);
    if (state === 'locked') { vines(g, w, h); plaque(g, w - 21, 3); }
    else scaffold(g, w, h);
  }
  return k;
}
function vines(g, w, h) {
  const leaf = ['#3c7a34', '#5a9a40', '#2a5a28'];
  for (let i = 0; i < w; i++) { const yy = Math.round(2 + Math.sin(i * 0.35) * 1.5 + (hash2(i, 1, 5) % 2)); px(g, i, yy, '#2f4a22'); if (hash2(i, 2, 5) % 3 === 0) { px(g, i, yy + 1, leaf[i % 3]); px(g, i + 1, yy + 1, leaf[(i + 1) % 3]); } }
  for (let j = 0; j < h; j++) { const xx = Math.round(2 + Math.sin(j * 0.4) * 1.5); px(g, xx, j, '#2f4a22'); if (hash2(j, 3, 5) % 3 === 0) { px(g, xx + 1, j, leaf[j % 3]); px(g, xx + 1, j + 1, leaf[(j + 2) % 3]); } }
  for (let i = 0; i < 6; i++) { const len = 4 + (hash2(i, 4, 5) % 9), vx = 8 + i * Math.floor(w / 6); for (let j = 0; j < len; j++) { px(g, vx + Math.round(Math.sin(j * 0.8)), 3 + j, '#2f4a22'); if (j % 2) px(g, vx + 1 + Math.round(Math.sin(j * 0.8)), 3 + j, leaf[j % 3]); } }
}
function plaque(g, x, y) {
  rect(g, x + 4, y - 3, 1, 4, '#5a4020'); rect(g, x + 13, y - 3, 1, 4, '#5a4020');
  rect(g, x, y, 18, 13, '#3a1a0a'); rect(g, x + 1, y + 1, 16, 11, PAL.wd1); rect(g, x + 1, y + 1, 16, 1, PAL.wd0); rect(g, x + 1, y + 11, 16, 1, PAL.wd2);
  // hänglås
  const lx = x + 5, ly = y + 2;
  rect(g, lx + 2, ly, 4, 1, PAL.st1); rect(g, lx + 1, ly + 1, 1, 3, PAL.st1); rect(g, lx + 6, ly + 1, 1, 3, PAL.st2);
  rect(g, lx, ly + 4, 8, 6, PAL.au3); rect(g, lx + 1, ly + 4, 6, 5, PAL.au1); rect(g, lx + 1, ly + 4, 6, 1, PAL.au0); rect(g, lx + 3, ly + 6, 2, 2, PAL.wd4);
}
function scaffold(g, w, h) {
  const x0 = Math.round(w * 0.58), y0 = Math.round(h * 0.28), x1 = w - 6, y1 = h - 6;
  for (const xx of [x0, x1]) { rect(g, xx, y0, 2, y1 - y0, PAL.wd2); rect(g, xx, y0, 1, y1 - y0, PAL.wd0); }
  for (let yy = y0 + 4; yy < y1; yy += 10) { rect(g, x0 - 2, yy, x1 - x0 + 6, 2, PAL.wd1); rect(g, x0 - 2, yy, x1 - x0 + 6, 1, PAL.wd0); rect(g, x0 - 2, yy + 2, x1 - x0 + 6, 1, 'rgba(8,16,10,0.4)'); }
  for (let i = 0; i < y1 - y0 - 6; i++) px(g, x0 + 2 + Math.round((i / (y1 - y0 - 6)) * (x1 - x0 - 2)), y0 + 4 + i, PAL.wd3);
  // en hink och en planka
  rect(g, x0 + 4, y1 - 4, 5, 4, PAL.st2); rect(g, x0 + 4, y1 - 4, 5, 1, PAL.st0);
}

// ---------- vinjetterna ----------
const FAR = { dk: '#3a6a48', md: '#467a52', lt: '#52885a' };
const MID = { dk: '#1f4a2a', md: '#2a5e32', lt: '#3a743c', trunk: '#4a2e1a' };
const NEAR = { dk: '#173a22', md: '#21502a', lt: '#2f6a32', trunk: '#3d2414', rim: '#8ac060' };
function ground(g, w, h, y0, top = '#74b452', bot = '#4c8c3e') {
  vgrad(g, 0, y0, w, h - y0, [[0, top], [1, bot]], 9);
  for (let i = 0; i < Math.round(w * h / 420); i++) { const hh = hash2(i, y0, 7); tuft(g, hh % w, y0 + 4 + ((hh >>> 9) % Math.max(2, h - y0 - 5)), '#3c7836', '#92cc62'); }
}
function treeline(g, w, base, C, hmin, hmax, step, seed) { for (let x = -3, i = 0; x < w + 4; i++) { const hh = hash2(i, seed, 2); pine(g, x, base + (hh >>> 8) % 2, hmin + (hh % (hmax - hmin + 1)), C, seed + i); x += step + (hh >>> 4) % 3; } }
const VIG = {
  meadow(g, w, h) {
    vgrad(g, 0, 0, w, 24, [[0, '#7cc0dc'], [0.6, '#bfe2d8'], [1, '#f2ecc0']]);
    ellipse(g, w - 14, 8, 4, 4, () => '#fff6c8');
    for (const [cx, cy, cw] of [[12, 7, 14], [40, 12, 18]]) { rect(g, cx, cy, cw, 2, '#ffffff'); rect(g, cx + 3, cy - 1, cw - 7, 1, '#ffffff'); rect(g, cx + 1, cy + 2, cw - 2, 1, '#d8ecf0'); }
    rect(g, 0, 20, w, 6, '#8ab870');
    treeline(g, w, 24, FAR, 5, 9, 4, 3);
    ground(g, w, h, 24, '#68aa4c', '#4c8a3a');
    // greenen med flaggan
    const gx = Math.round(w * 0.55), gy = Math.round(h * 0.6);
    ellipse(g, gx + 1, gy + 1, 20, 7, () => 'rgba(8,16,10,0.25)');
    ellipse(g, gx, gy, 20, 7, (nx, ny, X) => (ny < -0.8 ? '#a6d878' : ny > 0.7 ? '#4f8a3a' : Math.floor((X + 40) / 5) % 2 ? '#80c45c' : '#6eb24e'));
    ellipse(g, gx + 8, gy - 1, 2, 1, () => '#0e1a10');
    rect(g, gx + 8, gy - 14, 1, 13, PAL.cr1); rect(g, gx + 9, gy - 14, 6, 2, PAL.rd1); rect(g, gx + 9, gy - 12, 4, 2, PAL.rd1); rect(g, gx + 9, gy - 14, 1, 4, PAL.rd2);
    drawBallG(g, gx - 10, gy + 1);
    pine(g, 7, Math.round(h * 0.7), 26, NEAR, 4); pine(g, w - 6, Math.round(h * 0.5), 18, MID, 5); pine(g, w * 0.3, 34, 12, MID, 6);
    logArt(g, 4, h - 10, 18);
    for (let i = 0; i < 16; i++) { const hh = hash2(i, 9, 9); flower(g, hh % w, 30 + ((hh >>> 8) % (h - 32)), [PAL.cr0, PAL.au1, PAL.rd0][i % 3]); }
  },
  brook(g, w, h, broken) {
    vgrad(g, 0, 0, w, 22, [[0, '#86c4e0'], [1, '#e0f0d8']]);
    treeline(g, w, 22, FAR, 5, 9, 4, 7);
    ground(g, w, h, 22);
    // bäcken slingrar sig från övre högra hörnet ner till vänster
    const cxAt = (y) => w * 0.78 - (y - 22) * 0.9 + Math.sin(y * 0.15) * 4, wAt = (y) => 5 + (y - 22) * 0.16;
    for (let y = 22; y < h; y++) {
      const cx = cxAt(y), hw = wAt(y);
      for (let x = Math.floor(cx - hw - 1); x <= Math.ceil(cx + hw + 1); x++) {
        const u = (x - cx) / hw;
        let col = Math.abs(u) > 1 ? (u < 0 ? '#5a4a34' : '#c9a868') : u < -0.6 ? PAL.wa3 : u > 0.6 ? PAL.wa3 : (u < -0.25 ? PAL.wa2 : u < 0.05 ? PAL.wa1 : PAL.wa2);
        px(g, x, y, col);
      }
    }
    for (const yy of [30, 52]) rock(g, Math.round(cxAt(yy)) - 2, yy, 4, 3, false);
    // bron (en båge av plankor)
    const by = Math.round(h * 0.56), bx0 = Math.round(cxAt(by) - 17), bx1 = Math.round(cxAt(by) + 17);
    for (let x = bx0; x <= bx1; x++) {
      const u = (x - bx0) / (bx1 - bx0), lift = Math.round(Math.sin(u * Math.PI) * 5), yy = by - lift;
      const gap = broken && (x % 7 === 3 || (x > (bx0 + bx1) / 2 - 2 && x < (bx0 + bx1) / 2 + 4));
      if (!gap) { rect(g, x, yy, 1, 4, x % 3 === 0 ? PAL.wd2 : PAL.wd1); px(g, x, yy, PAL.wd0); px(g, x, yy + 4, PAL.wd3); }
      if (x % 6 === 0 && !(broken && u > 0.4 && u < 0.7)) { rect(g, x, yy - 5, 1, 5, PAL.wd2); px(g, x, yy - 5, PAL.wd0); }
      if (!(broken && u > 0.35 && u < 0.75)) px(g, x, yy - 5, PAL.wd3);
    }
    if (broken) { rect(g, Math.round(cxAt(h - 10)) - 3, h - 10, 7, 2, PAL.wd1); px(g, Math.round(cxAt(h - 10)) - 3, h - 10, PAL.wd0); }
    pine(g, 8, 44, 24, NEAR, 8); pine(g, w - 8, h - 2, 26, NEAR, 9); pine(g, 22, 32, 12, MID, 10);
    for (let i = 0; i < 6; i++) { const yy = 40 + i * 4, xx = Math.round(cxAt(yy) + wAt(yy) + 2); for (let k = 0; k < 4; k++) px(g, xx + (i % 2), yy - k, k === 3 ? '#a87a3a' : '#4c8a3a'); }
  },
  mine(g, w, h, broken) {
    vgrad(g, 0, 0, w, 16, [[0, '#f0a868'], [1, '#ffe0a0']]);
    // berget med lager och mossa överst
    for (let x = 0; x < w; x++) {
      const top = Math.round(8 + Math.sin(x * 0.09) * 3 + Math.abs(x - w / 2) * 0.12);
      for (let y = top; y < h; y++) {
        // snedställda block: varje block har ljus ovansida, ljus vänstersida och mörk fog
        const r = Math.floor((y - 2) / 9), bw = 13, xx = x + (r & 1) * 6 + (hash2(r, 3, 4) % 5), bx = ((xx % bw) + bw) % bw, yy = (y - 2) - r * 9, kant = 1 + (hash2(Math.floor(xx / bw), r, 6) % 2);
        px(g, x, y, yy === 8 || bx === 0 ? PAL.st3 : yy <= kant ? PAL.st0 : bx <= 3 && yy < 7 ? PAL.st1 : bx > 9 || yy > 6 ? '#6c6a66' : '#8e8a7e');
      }
      for (let k = 0; k < 2 + (hash2(x, 1, 1) % 2); k++) px(g, x, top + k, k ? PAL.gr0 : PAL.gr2);
    }
    pine(g, 10, 14, 13, MID, 1); pine(g, w - 12, 13, 15, MID, 2); pine(g, w - 22, 12, 9, MID, 3);
    // marken framför
    vgrad(g, 0, h - 18, w, 18, [[0, '#8a6a40'], [1, '#6a4e2e']]);
    for (let i = 0; i < w; i += 2) if (hash2(i, 5, 5) % 3 === 0) tuft(g, i, h - 18 + (i % 3), '#3a6e30', '#6aa84a');
    // ingången: timmerram och mörker
    const ex = Math.round(w / 2 - 10), ey = Math.round(h * 0.3), ew = 20, eh = Math.round(h * 0.45);
    vgrad(g, ex, ey, ew, eh, [[0, '#0c0806'], [1, '#2e2016']]);
    if (!broken) {
      // rälsen ut ur gruvan, i perspektiv
      for (let y = ey + eh - 8; y < h; y++) {
        const f = (y - (ey + eh - 8)) / (h - (ey + eh - 8)), hw = 3 + f * 12;
        if (y % 3 === 0) rect(g, w / 2 - hw - 2, y, hw * 2 + 4, 1, PAL.wd3);
        px(g, w / 2 - hw, y, PAL.st0); px(g, w / 2 + hw, y, PAL.st0); px(g, w / 2 - hw + 1, y, PAL.st3); px(g, w / 2 + hw + 1, y, PAL.st3);
      }
      // vagnen med malm
      const vx = Math.round(w / 2 - 7), vy = ey + eh - 10;
      rect(g, vx, vy, 14, 7, PAL.wd2); rect(g, vx, vy, 14, 1, PAL.wd0); rect(g, vx, vy + 3, 14, 1, PAL.st2); rect(g, vx + 13, vy, 1, 7, PAL.wd3);
      for (let i = 0; i < 6; i++) px(g, vx + 2 + i * 2, vy - 1 - (i % 2), i % 3 ? PAL.st1 : PAL.au1);
      px(g, vx + 5, vy - 2, PAL.au0);
      rect(g, vx + 2, vy + 7, 3, 2, PAL.st4); rect(g, vx + 9, vy + 7, 3, 2, PAL.st4);
    } else {
      // raset: stenar fyller öppningen, brädor i kors
      for (let i = 0; i < 16; i++) { const hh = hash2(i, 2, 8); rock(g, ex + 2 + (hh % (ew - 2)), ey + eh - 3 - ((hh >>> 8) % Math.round(eh * 0.7)), 4 + (hh % 4), 3 + (hh % 3), false); }
      for (let i = 0; i < ew + 4; i++) { px(g, ex - 2 + i, ey + 4 + Math.round(i * 0.6), PAL.wd1); px(g, ex - 2 + i, ey + 5 + Math.round(i * 0.6), PAL.wd3); px(g, ex - 2 + i, ey + eh - 6 - Math.round(i * 0.6), PAL.wd1); px(g, ex - 2 + i, ey + eh - 5 - Math.round(i * 0.6), PAL.wd3); }
    }
    for (const xx of [ex - 3, ex + ew]) { rect(g, xx, ey - 1, 3, eh + 1, PAL.wd2); rect(g, xx, ey - 1, 1, eh + 1, PAL.wd0); rect(g, xx + 2, ey - 1, 1, eh + 1, PAL.wd3); }
    rect(g, ex - 5, ey - 5, ew + 10, 4, PAL.wd1); rect(g, ex - 5, ey - 5, ew + 10, 1, PAL.wd0); rect(g, ex - 5, ey - 2, ew + 10, 1, PAL.wd3);
    for (const xx of [ex - 9, ex + ew + 7]) { rect(g, xx, ey + 4, 1, eh - 4, PAL.wd3); rect(g, xx - 1, ey + 2, 3, 3, broken ? PAL.st2 : '#ffd870'); px(g, xx, ey + 3, broken ? PAL.st3 : '#fff6c8'); }
  },
  ruins(g, w, h, broken) {
    vgrad(g, 0, 0, w, 26, [[0, '#f0a878'], [0.6, '#f8cc90'], [1, '#fdeab8']]);
    ellipse(g, 26, 14, 7, 7, () => '#fff4cc');
    treeline(g, w, 26, FAR, 5, 9, 4, 11);
    ground(g, w, h, 26, '#6aa648', '#4a8a3a');
    const col = (x, base, ht, cap = true) => {
      rect(g, x + 1, base - 1, 9, 2, 'rgba(8,16,10,0.3)');
      rect(g, x, base - ht, 8, ht, PAL.st1); rect(g, x, base - ht, 2, ht, PAL.st0); rect(g, x + 3, base - ht, 1, ht, PAL.st2); rect(g, x + 5, base - ht, 1, ht, PAL.st2); rect(g, x + 6, base - ht, 2, ht, '#6c6a72');
      for (let y = base - 9; y > base - ht + 2; y -= 11) rect(g, x, y, 8, 1, PAL.st3);
      rect(g, x - 1, base - 3, 10, 3, PAL.st1); rect(g, x - 1, base - 3, 10, 1, PAL.st0); rect(g, x + 6, base - 3, 3, 3, '#6c6a72');
      if (cap) { rect(g, x - 1, base - ht - 3, 10, 3, PAL.st1); rect(g, x - 1, base - ht - 3, 10, 1, PAL.st0); rect(g, x - 1, base - ht - 1, 10, 1, PAL.st2); }
      for (let i = 0; i < 6; i++) { const hh = hash2(x, i, 3); px(g, x + (hh % 8), base - ht - (cap ? 3 : 0) + (hh >>> 4) % 3, hh % 2 ? PAL.gr2 : PAL.gr0); }
      for (let i = 0; i < ht; i += 2) if (hash2(x, i, 9) % 3 === 0) px(g, x + (i % 3 ? 7 : 0), base - ht + i, PAL.gr0);
    };
    // bågen
    col(10, h - 12, 32); col(32, h - 12, 32);
    for (let i = 0; i < 30; i++) { const ax = 10 + i, ay = h - 47 - Math.round(Math.sin((i / 29) * Math.PI) * 6); if (i > 18 && i < 23) continue; rect(g, ax, ay, 1, 4, PAL.st1); px(g, ax, ay, PAL.st0); px(g, ax, ay + 3, PAL.st2); }
    col(w - 16, h - 8, 22, false);
    for (let i = 0; i < 4; i++) px(g, w - 16 + i * 2, h - 31 + (i % 2), PAL.st2);
    // kullfallen pelare
    rect(g, 30, h - 8, 20, 6, PAL.st1); rect(g, 30, h - 8, 20, 1, PAL.st0); rect(g, 30, h - 3, 20, 1, PAL.st3);
    ellipse(g, 50, h - 5, 2, 3, (nx, ny) => (nx * nx + ny * ny < 0.3 ? PAL.st2 : PAL.st0));
    for (let i = 0; i < 10; i++) px(g, 31 + i * 2, h - 9, PAL.gr2);
    pine(g, w - 5, 40, 18, MID, 12);
    if (broken) {   // rasmassor i bågen
      for (let i = 0; i < 14; i++) { const hh = hash2(i, 4, 11); rock(g, 12 + (hh % 24), h - 14 - ((hh >>> 8) % 12), 4 + (hh % 4), 3 + (hh % 3), false); }
    }
  },
  marsh(g, w, h, broken) {
    vgrad(g, 0, 0, w, 30, [[0, '#8cb8b4'], [1, '#d8e6d0']]);
    // döda träd långt bort i dimman
    for (const [x, ht] of [[14, 14], [46, 18], [60, 10]]) { rect(g, x, 30 - ht, 1, ht, '#7a948a'); px(g, x - 1, 30 - ht + 3, '#7a948a'); px(g, x + 1, 30 - ht + 5, '#7a948a'); px(g, x + 2, 30 - ht + 4, '#7a948a'); }
    treeline(g, w, 31, { dk: '#5a7a70', md: '#647f74', lt: '#6e887a' }, 4, 7, 4, 13);
    vgrad(g, 0, 31, w, h - 31, [[0, '#5a8a84'], [0.5, '#3f6e6a'], [1, '#2f5a58']]);
    for (let i = 0; i < 30; i++) { const hh = hash2(i, 6, 6); rect(g, hh % w, 33 + ((hh >>> 8) % (h - 34)), 3 + (hh % 4), 1, '#7aa8a0'); }
    // näckrosblad
    for (const [x, y] of [[12, 44], [26, 54], [50, 48], [8, 60]]) { ellipse(g, x, y, 3, 1.5, (nx) => (nx > 0.3 ? '#3c7a3c' : '#5a9a48')); }
    px(g, 26, 53, '#f4b8c8'); px(g, 27, 53, PAL.white);
    // spången
    for (let i = 0; i < 9; i++) { const x = 20 + i * 6, y = h - 4 - i * 3; rect(g, x, y, 7, 2, PAL.wd1); rect(g, x, y, 7, 1, PAL.wd0); rect(g, x + 1, y + 2, 1, 2, PAL.wd3); rect(g, x + 5, y + 2, 1, 2, PAL.wd3); }
    // kaveldun
    for (let i = 0; i < 7; i++) { const x = 3 + i * 3 + (i > 3 ? 44 : 0), ht = 8 + (i % 3) * 3; rect(g, x, h - ht, 1, ht, '#4a7a3a'); rect(g, x, h - ht - 3, 1, 3, '#6a4026'); px(g, x + 1, h - ht + 2, '#5a8a44'); }
    if (broken) {   // spången har sjunkit: plankor som sticker upp ur vattnet
      for (let i = 3; i < 7; i++) { const x = 20 + i * 6, y = h - 4 - i * 3; rect(g, x - 1, y - 1, 9, 5, '#3f6e6a'); rect(g, x + (i % 2) * 3, y + 1, 3, 1, PAL.wd2); }
      for (let i = 0; i < 3; i++) { rect(g, 40 + i * 5, h - 22 + i * 2, 1, 4, PAL.wd3); }
    }
    veil(g, 0, 26, w, 14, '#e8f0e4', (p) => 0.5 * (1 - Math.abs(p - 0.4) * 2));
  },
  peak(g, w, h, broken) {
    vgrad(g, 0, 0, w, 34, [[0, '#5a8ac4'], [1, '#d4e6f2']]);
    for (const [cx, cy, cw] of [[6, 8, 16], [34, 5, 12]]) { rect(g, cx, cy, cw, 2, '#f4fafc'); rect(g, cx + 3, cy - 1, cw - 7, 1, '#f4fafc'); rect(g, cx + 1, cy + 2, cw - 3, 1, '#bcd4ea'); }
    // bergen: solsida till vänster, skuggsida till höger, snöhätta med tänder och en ås som bryter ytan
    const mtn = (cx, top, sp, c, sno) => {
      for (let x = 0; x < w; x++) {
        const d = x - cx, y0 = Math.round(top + Math.abs(d) * sp + (hash2(x >> 2, cx, 1) % 3) * (Math.abs(d) > 3 ? 1 : 0));
        for (let y = y0; y < h; y++) {
          const as = cx + (y - top) * 0.28 + ((y >> 2) & 1), ljus = x < as, kant = sno + ((x * 7 + (x >> 1) * 5) % 6);
          px(g, x, y, y - top < kant ? (ljus ? '#fbfdfd' : '#c0d4ec') : ljus ? (x < cx - (y - top) * 0.45 ? c[1] : c[0]) : x > as + (y - top) * 0.4 ? c[3] : c[2]);
        }
      }
    };
    mtn(16, 14, 1.0, ['#9aa8cc', '#8494bc', '#6a78a4', '#5c6a96'], 11);
    mtn(48, 6, 1.0, ['#a8a4c0', '#928eb0', '#6e6a94', '#5e5a86'], 17);
    rect(g, 48, 0, 1, 7, PAL.wd3); rect(g, 49, 0, 5, 3, PAL.rd1); rect(g, 49, 0, 5, 1, PAL.rd0);
    veil(g, 0, 30, w, 10, '#e8f0f8', (p) => 0.5 * (1 - p));
    treeline(g, w, h - 6, { dk: '#1f4a3a', md: '#2a5e46', lt: '#3a7452', snow: '#f0f6fa' }, 10, 18, 6, 15);
    vgrad(g, 0, h - 6, w, 6, [[0, '#e8f0f4'], [1, '#c8d8e4']]);
    if (broken) {   // en fallen gran tvärs över stigen
      for (let i = 0; i < 34; i++) { const x = 14 + i, y = h - 10 + Math.round(i * 0.12); rect(g, x, y, 1, 3, i % 5 ? PAL.wd2 : PAL.wd3); px(g, x, y, PAL.wd1); }
      for (let i = 0; i < 9; i++) { const x = 18 + i * 4; rect(g, x, h - 14 + Math.round(i * 0.5), 3, 4, '#2a5e46'); px(g, x, h - 14 + Math.round(i * 0.5), '#3a7452'); }
    }
  },
};
function drawBallG(g, x, y) { rect(g, x, y + 2, 4, 1, 'rgba(8,16,10,0.35)'); rect(g, x, y, 3, 3, PAL.white); rect(g, x + 1, y - 1, 1, 1, PAL.white); rect(g, x + 2, y + 1, 1, 2, PAL.cr2); }

// det som rör sig i vinjetterna
function live(c, a, state, x, y, w, h, t) {
  if (state === 'soon') {
    for (let i = 0; i < 3; i++) {
      const yy = y + 18 + i * 16, off = ((t * (4 + i * 2) + i * 30) % (w + 40)) - 40;
      c.save(); c.globalAlpha = 0.28; rect(c, x + off, yy, 36, 3, '#e8eef0'); rect(c, x + off + 6, yy - 1, 22, 1, '#e8eef0'); c.restore();
    }
    const k = Math.floor(t * 3) % 4;
    if (k === 0) { rect(c, x + w * 0.58 + 6, y + h * 0.28 + 1, 1, 1, PAL.au0); rect(c, x + w * 0.58 + 8, y + h * 0.28 - 1, 1, 1, PAL.au1); }
    drawMoss(c, x + w - 18, y + h - 3, { kind: 'acorn', body: 2, t, seed: 9, cheer: false });
    return;
  }
  if (state === 'locked') { for (let i = 0; i < 4; i++) { const hh = hash2(i, 5, 2), fx = x + (hh % w) + Math.sin(t * 0.7 + i) * 4, fy = y + 20 + ((hh >>> 8) % (h - 24)) + Math.cos(t + i) * 3; if (Math.sin(t * 1.6 + i * 2) > 0.3) rect(c, fx, fy, 1, 1, '#d8ff7a'); } return; }
  if (a === 'meadow') {
    drawMoss(c, x + w - 13, y + h - 2, { kind: 'mushroom', body: 0, t, seed: 2 });
    const f = Math.floor(t * 3) % 2; rect(c, x + w * 0.55 + 9 + 4, y + h * 0.6 - 14, 1 + f, 1, PAL.rd0);
  } else if (a === 'brook') {
    for (let i = 0; i < 7; i++) {
      const k = ((t * 0.25 + i / 7) % 1), yy = 22 + k * (h - 22), cx = w * 0.78 - (yy - 22) * 0.9 + Math.sin(yy * 0.15) * 4;
      rect(c, x + cx - 1 + (i % 3) - 1, y + yy, 2, 1, PAL.wa0);
    }
  } else if (a === 'mine') {
    if (state === 'open') {
      const ex = Math.round(w / 2 - 10), ey = Math.round(h * 0.3);
      for (const xx of [ex - 9, ex + ew0()]) glow(c, x + xx, y + ey + 3, 9, '#ffc060', 1.3 + Math.sin(t * 8 + xx) * 0.2);
    }
  } else if (a === 'marsh') {
    for (let i = 0; i < 5; i++) { const hh = hash2(i, 7, 7), fx = x + (hh % w) + Math.sin(t * 0.7 + i) * 5, fy = y + 34 + ((hh >>> 8) % (h - 38)) + Math.cos(t + i) * 3; if (Math.sin(t * 1.6 + i * 2) > 0) { glow(c, fx, fy, 3, '#d8ff7a', 1); rect(c, fx, fy, 1, 1, '#eaff9a'); } }
  }
  function ew0() { return 20 + 7; }
}

// =====================================================================================================
// Delningsbilden: kvällshimmel, berg och granar bakom panelerna, och jublande mossfolk
// =====================================================================================================
export function drawShareBackdrop(c, W, H) {
  vgrad(c, 0, 0, W, 150, SKY);
  ellipse(c, Math.round(W * 0.7), 118, 12, 12, (nx, ny) => { const d = nx * nx + ny * ny; return d > 0.8 ? '#ffd27a' : d > 0.4 ? '#ffe7a6' : '#fff4c8'; });
  for (let i = 0; i < 30; i++) { const h = hash2(i, 2, 7); rect(c, h % W, (h >>> 8) % 60, 1, 1, i % 4 ? '#cfc8e0' : PAL.white); }
  const L = { W, H0: 140, gy: H };
  mountains(c, L);
  forestBand(c, L, 150, 6, 11, 5, { dk: '#3b3a52', md: '#45435c', lt: '#504a62', rim: '#7e5a72' }, '#3b3a52', 1);
  forestBand(c, L, 170, 13, 24, 7, { dk: '#1c2e26', md: '#243a2c', lt: '#2e4a32', rim: '#b87a48', trunk: '#2a1c14' }, '#1c2e26', 2);
  vgrad(c, 0, 176, W, H - 176, [[0, '#2a4a2a'], [1, '#1b2a1f']]);
  const near = { dk: '#14241a', md: '#1c3020', lt: '#264028', rim: '#d08a48', trunk: '#2a1a10' };
  pine(c, 6, H + 4, 70, near, 5); pine(c, W - 6, H + 6, 74, near, 6);
}
export function drawShareFolk(c, W, H) {
  for (const [x, kind, body, flip] of [[24, 'mushroom', 0, false], [W - 24, 'leaf', 1, true]]) {
    const im = mossSprite(kind, body, 3, flip);
    if (im) { rect(c, x - 5, H - 6, 10, 2, PAL.shadow); c.drawImage(im, x - 8, H - 24); }
  }
}
