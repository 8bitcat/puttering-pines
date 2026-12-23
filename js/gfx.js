// Ritytan och grafiken. Canvas i heltalsskala, logisk bredd 216–264 px, stående. All grafik är handpixlad i koden
// (ikoner, kotte och bollar i ikoner.js) eller ritad ruta för ruta (banan), i konceptets palett:
// #1b2a1f skog, #4f8a3c gräs, #e9f0d0 ljus, #c46a2b trä, #f2d34b guld.
import { text } from './font.js';
import { ikon, harIkon, storIkon, bollBild } from './ikoner.js';

export const PAL = {
  for0: '#0d160f', for1: '#1b2a1f', for2: '#243a22', for3: '#2f4b2a', for4: '#3c5e33',
  gr0: '#386a2c', gr1: '#4f8a3c', gr2: '#5c9a45', gr3: '#76b453', gr4: '#9fd170',
  cr0: '#f6f8e6', cr1: '#e9f0d0', cr2: '#cfd9ae', cr3: '#a7b585', cr4: '#7b8a5e',
  wd0: '#eab070', wd1: '#c46a2b', wd2: '#934c20', wd3: '#643117', wd4: '#3d1d0e',
  st0: '#d6d2c2', st1: '#a8a596', st2: '#7a786d', st3: '#53524b', st4: '#36352f',
  wa0: '#bfe8ee', wa1: '#7cc4d4', wa2: '#4a95b2', wa3: '#2f6b8a', wa4: '#1f4a66',
  sa0: '#f6e6b0', sa1: '#e6cd88', sa2: '#c9a860', sa3: '#9c7c40',
  au0: '#fff6b8', au1: '#f2d34b', au2: '#d9a32a', au3: '#9c6a16',
  rd0: '#f49a7a', rd1: '#e0563f', rd2: '#a8342a', rd3: '#6e1f1c',
  sky0: '#ffcf86', sky1: '#e08a4a', sky2: '#a85a3a',
  white: '#fbfbf2', ink: '#1b2a1f', shadow: 'rgba(8,16,10,0.35)',
  // gränssnittets ram (2026-12-14): mörkt furu/valnöt, mässing, pergament, varmt bläck
  pn0: '#a06c43', pn1: '#7a4b2c', pn2: '#613a22', pn3: '#472918', pn4: '#24140b',
  br0: '#fff3c0', br1: '#f2c94e', br2: '#c58f2a', br3: '#7e5016',
  pa0: '#fdf6e2', pa1: '#f4e8c8', pa2: '#e8d7aa', pa3: '#cfb47e', pa4: '#9a7b4b',
  ink2: '#2b1a0e', veil: 'rgba(10,14,8,0.74)',
};

// färghjälp för gränssnittet: blanda och skugga #rrggbb
const hx = (s) => parseInt(s.slice(1, 7), 16);
const cs = (n) => '#' + (n & 0xffffff).toString(16).padStart(6, '0');
export function mixc(a, b, t) {
  const A = hx(a), B = hx(b), f = (s) => Math.round(((A >> s) & 255) + (((B >> s) & 255) - ((A >> s) & 255)) * t);
  return cs((f(16) << 16) | (f(8) << 8) | f(0));
}
export const shade = (a, k) => mixc(a, k < 1 ? '#000000' : '#ffffff', k < 1 ? 1 - k : k - 1);

export const cv = typeof document !== 'undefined' ? document.getElementById('game') : null;
export const ctx = cv ? cv.getContext('2d') : null;
export const V = { W: 216, H: 400, S: 5, top: 0, bot: 0, cx: 0, cw: 216 };
// banans egen duk under gränssnittet (zoom i steg, se play.js): en bildpunkt = Sw skärmpixlar, så pixlarna blir jämna
export const wcv = typeof document !== 'undefined' ? document.getElementById('world') : null;
export const wctx = wcv ? wcv.getContext('2d', { alpha: false }) : null;
export function worldCanvas(Sw) {
  if (!wcv) return null;
  if (!Sw) { if (wcv.style.display !== 'none') wcv.style.display = 'none'; return null; }
  const dpr = window.devicePixelRatio || 1, w = Math.ceil(V.W * V.S / Sw), h = Math.ceil(V.H * V.S / Sw);
  if (wcv.width !== w || wcv.height !== h || wcv.dataset.sw !== String(Sw)) {
    wcv.width = w; wcv.height = h; wcv.dataset.sw = String(Sw);
    wcv.style.width = (w * Sw / dpr) + 'px'; wcv.style.height = (h * Sw / dpr) + 'px';
    wctx.imageSmoothingEnabled = false;
  }
  if (wcv.style.display !== 'block') wcv.style.display = 'block';
  return { c: wctx, W: w, H: h };
}

let probe = null;
function insets() {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
    document.body.appendChild(probe);
  }
  const cs = getComputedStyle(probe);
  return { top: parseFloat(cs.paddingTop) || 0, bot: parseFloat(cs.paddingBottom) || 0 };
}
export function resize() {
  const dpr = window.devicePixelRatio || 1, iw = window.innerWidth, ih = window.innerHeight;
  const dw = Math.round(iw * dpr), dh = Math.round(ih * dpr);
  const S = Math.max(1, Math.min(Math.floor(dw / 216), Math.floor(dh / 400)));
  V.S = S; V.W = Math.ceil(dw / S); V.H = Math.ceil(dh / S);
  cv.width = V.W; cv.height = V.H;
  cv.style.width = (V.W * S / dpr) + 'px'; cv.style.height = (V.H * S / dpr) + 'px';
  ctx.imageSmoothingEnabled = false;
  const ins = insets();
  let top = ins.top, bot = ins.bot;
  const native = !!window.Capacitor?.isNativePlatform?.();
  if (native && top === 0 && ih / iw > 2) { top = 50; bot = 30; }
  const q = new URLSearchParams(location.search);
  if (q.has('notch')) { top = 59; bot = 34; }
  V.top = Math.ceil(top * dpr / S); V.bot = Math.ceil(bot * dpr / S);
  V.cw = Math.min(V.W, 264); V.cx = Math.floor((V.W - V.cw) / 2);
  V.px = (cssX) => cssX * dpr / S;
}

// ---------- små hjälpare ----------
export function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
export const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export const hash2 = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

// ---------- sprites: rader av tecken, varje tecken en färg ur en palett (punkt = genomskinlig) ----------
const sprCache = new Map();
export function sprite(name, rows, pal) {
  const key = name;
  if (sprCache.has(key)) return sprCache.get(key);
  if (typeof document === 'undefined') return null;
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const k = document.createElement('canvas'); k.width = w; k.height = h;
  const g = k.getContext('2d');
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const col = pal[r[x]]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } } });
  sprCache.set(key, k);
  return k;
}
export function draw(c, im, x, y, flip = false) {
  if (!im) return;
  if (flip) { c.save(); c.translate(Math.round(x) + im.width, Math.round(y)); c.scale(-1, 1); c.drawImage(im, 0, 0); c.restore(); } else c.drawImage(im, Math.round(x), Math.round(y));
}
export function drawScaled(c, im, x, y, s, flip = false) {
  if (!im) return;
  c.save(); c.imageSmoothingEnabled = false; c.translate(Math.round(x), Math.round(y));
  if (flip) { c.translate(im.width * s, 0); c.scale(-1, 1); }
  c.drawImage(im, 0, 0, im.width * s, im.height * s); c.restore();
}

// kotten i text och listor (16×16)
export const SPR = { kotte: () => ikon('kotte') };
export function icon(c, name, x, y) {
  if (!harIkon(name)) { rect(c, x + 3, y + 3, 10, 10, PAL.for3); text(c, (name[0] || '?').toUpperCase(), x + 8, y + 4, { align: 'c', color: PAL.au1 }); return; }
  draw(c, ikon(name), x, y);
}
// stor ikon 26×26 med mitten i (x, y)
export function iconBig(c, name, x, y) { const im = storIkon(name); if (im) draw(c, im, x - 13, y - 13); else icon(c, name, x - 8, y - 8); }

// ---------- rutor och paneler i spelets stil: skyltar av trä, näver och mossa ----------
const pats = new Map();
const PAT_SIZE = { plank: [128, 16], birch: [56, 48], moss: [52, 48], forest: [48, 52] };
function makePat(name) {
  const [W, H] = PAT_SIZE[name] || [16, 16];
  const k = document.createElement('canvas'); k.width = W; k.height = H;
  const g = k.getContext('2d');
  const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  if (name === 'plank') {
    // mörka furubrädor, 8 px höga: två plana toner, ljus kant upptill, fog nedtill, glesa ådringsstreck och en kvist
    const T = [PAL.pn1, mixc(PAL.pn1, PAL.pn2, 0.4)];
    for (let r = 0; r < 2; r++) { g.fillStyle = T[r]; g.fillRect(0, r * 8, W, 8); g.fillStyle = mixc(T[r], PAL.pn0, 0.42); g.fillRect(0, r * 8, W, 1); g.fillStyle = PAL.pn3; g.fillRect(0, r * 8 + 7, W, 1); }
    for (const [x, r, l, len, k] of [[6, 0, 3, 22, 0], [40, 0, 5, 14, 0], [66, 0, 2, 12, 1], [96, 0, 4, 24, 0], [14, 1, 4, 18, 0], [48, 1, 2, 26, 0], [72, 1, 5, 20, 0], [100, 1, 3, 12, 1]]) { g.fillStyle = k ? mixc(T[r], PAL.pn0, 0.3) : mixc(T[r], PAL.pn2, 0.75); g.fillRect(x, r * 8 + l, len, 1); g.fillRect(x + len, r * 8 + l + 1, 4, 1); }
    for (const [jx, r] of [[58, 0], [122, 1]]) { g.fillStyle = PAL.pn3; g.fillRect(jx, r * 8, 1, 7); g.fillStyle = mixc(T[r], PAL.pn0, 0.3); g.fillRect(jx + 1, r * 8 + 1, 1, 6); }
    g.fillStyle = mixc(PAL.pn1, PAL.pn2, 0.9); g.fillRect(84, 2, 5, 3); g.fillStyle = PAL.pn3; g.fillRect(85, 3, 3, 1);
  } else if (name === 'birch') {
    // pergament: plan yta med några få fibrer
    g.fillStyle = PAL.pa1; g.fillRect(0, 0, W, H);
    g.fillStyle = mixc(PAL.pa1, PAL.pa2, 0.6); for (const [x, y, l] of [[5, 7, 5], [40, 19, 4], [18, 34, 6], [50, 44, 4]]) g.fillRect(x, y, l, 1);
    g.fillStyle = PAL.pa0; for (const [x, y, l] of [[28, 11, 4], [8, 25, 3], [46, 31, 5], [30, 45, 3]]) g.fillRect(x, y, l, 1);
  } else if (name === 'moss') {
    // mörk mossa: plan yta med små tuvor
    g.fillStyle = PAL.for2; g.fillRect(0, 0, W, H);
    for (const [x, y] of [[6, 8], [28, 20], [44, 6], [14, 36], [36, 42]]) { px(x, y, PAL.for3); px(x + 2, y, PAL.for3); px(x + 1, y + 1, PAL.for3); px(x + 1, y + 2, PAL.for1); }
  } else if (name === 'forest') {
    // nattskog: små granar i en ton ovanpå mörkret
    g.fillStyle = PAL.for1; g.fillRect(0, 0, W, H);
    const col = mixc(PAL.for1, PAL.for2, 0.8), lt = mixc(PAL.for2, PAL.for3, 0.4);
    for (const [x, y, n] of [[12, 6, 4], [36, 30, 4], [30, 10, 3], [6, 34, 3]]) for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const w = 1 + i + k; g.fillStyle = col; g.fillRect(x - w, y + i * 4 + k, w * 2, 1); if (k === 3) { g.fillStyle = lt; g.fillRect(x - w, y + i * 4 + k, Math.max(1, w - 1), 1); } }
  }
  return k;
}
export function fillPat(c, name, x, y, w, h) {
  let p = pats.get(name);
  if (!p) { p = c.createPattern(makePat(name), 'repeat'); pats.set(name, p); }
  c.save(); c.translate(Math.round(x), Math.round(y)); c.fillStyle = p; c.fillRect(0, 0, Math.round(w), Math.round(h)); c.restore();
}
// mässingsspik 2×2
export function nail(c, x, y) { rect(c, x, y, 2, 2, PAL.br2); rect(c, x, y, 1, 1, PAL.br0); rect(c, x + 1, y + 1, 1, 1, PAL.br3); }
// rundad ram: fyller (x,y,w,h) utom de fyra hörnpixlarna
export function rrect(c, x, y, w, h, col) { rect(c, x + 1, y, w - 2, h, col); rect(c, x, y + 1, w, h - 2, col); }
function dropShadow(c, x, y, w, h) { rect(c, x + 1, y + h, w - 1, 1, 'rgba(6,8,4,0.5)'); rect(c, x + 2, y + h + 1, w - 3, 1, 'rgba(6,8,4,0.22)'); }
// kind: 'plank' (mörk furuskylt med mässingsspik), 'birch' (pergament), 'moss' (mörk mossa i träram)
export function panel(c, x, y, w, h, kind = 'birch') {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (w < 4 || h < 4) return;
  dropShadow(c, x, y, w, h);
  if (kind === 'plank') {
    rrect(c, x, y, w, h, PAL.pn4);
    fillPat(c, 'plank', x + 1, y + 1, w - 2, h - 2);
    rect(c, x + 2, y + 1, w - 4, 1, PAL.pn0); rect(c, x + 1, y + 2, 1, h - 4, mixc(PAL.pn1, PAL.pn0, 0.6));
    rect(c, x + 2, y + h - 2, w - 4, 1, PAL.pn3); rect(c, x + w - 2, y + 2, 1, h - 4, PAL.pn3);
    if (w >= 48 && h >= 24) {   // inskuren list runt kanten
      rect(c, x + 3, y + 3, w - 6, 1, PAL.pn3); rect(c, x + 3, y + 4, 1, h - 7, PAL.pn3);
      rect(c, x + 4, y + h - 4, w - 7, 1, mixc(PAL.pn1, PAL.pn0, 0.5)); rect(c, x + w - 4, y + 4, 1, h - 7, mixc(PAL.pn1, PAL.pn0, 0.5));
    }
    if (w >= 20 && h >= 14) for (const [nx, ny] of [[x + 2, y + 2], [x + w - 4, y + 2], [x + 2, y + h - 4], [x + w - 4, y + h - 4]]) nail(c, nx, ny);
  } else if (kind === 'moss') {
    rrect(c, x, y, w, h, PAL.pn4);
    rect(c, x + 1, y + 1, w - 2, h - 2, PAL.pn2);
    rect(c, x + 2, y + 1, w - 4, 1, PAL.pn0); rect(c, x + 1, y + 2, 1, h - 4, PAL.pn1);
    rect(c, x + 2, y + 2, w - 4, h - 4, PAL.for0);
    fillPat(c, 'moss', x + 3, y + 3, w - 6, h - 6);
    rect(c, x + 3, y + h - 3, w - 6, 1, mixc(PAL.for2, PAL.for4, 0.5)); rect(c, x + w - 3, y + 3, 1, h - 6, mixc(PAL.for2, PAL.for4, 0.35));
    if (w >= 40 && h >= 30) for (const [nx, ny] of [[x + 1, y + 1], [x + w - 3, y + 1], [x + 1, y + h - 3], [x + w - 3, y + h - 3]]) nail(c, nx, ny);
  } else {
    rrect(c, x, y, w, h, PAL.pn3);
    fillPat(c, 'birch', x + 1, y + 1, w - 2, h - 2);
    rect(c, x + 2, y + 1, w - 4, 1, PAL.pa0); rect(c, x + 1, y + 2, 1, h - 4, PAL.pa0);
    rect(c, x + 2, y + h - 2, w - 4, 1, PAL.pa2); rect(c, x + w - 2, y + 2, 1, h - 4, PAL.pa2);
    if (h >= 16 && w >= 24) {   // tunn innerlinje
      const col = mixc(PAL.pa1, PAL.pa2, 0.75);
      rect(c, x + 4, y + 3, w - 8, 1, col); rect(c, x + 4, y + h - 4, w - 8, 1, col); rect(c, x + 3, y + 4, 1, h - 8, col); rect(c, x + w - 4, y + 4, 1, h - 8, col);
    }
    // hörnlappar
    if (w >= 30 && h >= 20) for (const [cx2, cy2, sx, sy] of [[x + 1, y + 1, 1, 1], [x + w - 2, y + 1, -1, 1], [x + 1, y + h - 2, 1, -1], [x + w - 2, y + h - 2, -1, -1]]) {
      rect(c, cx2, cy2, 1, 1, PAL.pa4); rect(c, cx2 + sx, cy2, 1, 1, PAL.pa3); rect(c, cx2, cy2 + sy, 1, 1, PAL.pa3);
    }
  }
}

// sken i tre plana ringar (inget raster)
const glows = new Map();
export function glow(c, x, y, r, color = '#f2d34b', strength = 1) {
  r = Math.max(2, Math.round(r));
  const key = r + color;
  let g = glows.get(key);
  if (!g) {
    g = document.createElement('canvas'); g.width = g.height = r * 2;
    const k = g.getContext('2d'); k.fillStyle = color;
    for (let py = 0; py < r * 2; py++) for (let px = 0; px < r * 2; px++) {
      const d = Math.hypot(px - r + 0.5, py - r + 0.5) / r; if (d >= 1) continue;
      k.globalAlpha = d < 0.4 ? 0.8 : d < 0.7 ? 0.42 : 0.18; k.fillRect(px, py, 1, 1);
    }
    glows.set(key, g);
  }
  c.save(); c.globalAlpha = Math.min(1, 0.22 * strength); c.globalCompositeOperation = 'lighter'; c.drawImage(g, Math.round(x - r), Math.round(y - r)); c.restore();
}

// ---------- bollarna: utseende (spelaren väljer i boden) ----------
export const BALLS = {
  vit: { a: PAL.white, b: PAL.cr2, o: PAL.st3 },
  kotte: { a: PAL.wd0, b: PAL.wd2, o: PAL.wd4 },
  mossa: { a: PAL.gr3, b: PAL.gr0, o: PAL.for1 },
  glod: { a: PAL.au1, b: PAL.rd1, o: PAL.rd3 },
  guld: { a: '#ffd84e', b: '#d08c1e', o: '#6e3c0e' },
  is: { a: PAL.wa0, b: PAL.wa2, o: PAL.wa4 },
  run: { a: '#c6c2b0', b: '#807d71', o: '#2a2925', dots: '#5fd0c0' },
  dimma: { a: '#e4ece6', b: '#9fb8ae', o: '#2a3a34', dots: '#c9a0e8' },
  topp: { a: '#f4f8fa', b: '#7a9ab8', o: '#24303e', dots: '#2f6e4a' },
  spok: { a: '#e8e4ff', b: '#a89ee0', o: '#4a4380' },
  svamp: { a: PAL.rd1, b: PAL.rd2, o: PAL.rd3, dots: PAL.white },
  natt: { a: '#5a5f8a', b: '#33375c', o: '#14162a', dots: PAL.au0 },
  // Lyktbollarna: lys = skenets färg (play.js lyser runt bollen, starkast i gruvan och kärret)
  lyktgul: { a: '#fff2b8', b: '#f2b840', o: '#6a3a10', lys: '#ffd86a' },
  lysmask: { a: '#eaffd6', b: '#7ed860', o: '#1e4a22', lys: '#b8ff8a' },
  manljus: { a: '#eef7ff', b: '#7ab8f0', o: '#1c3258', lys: '#9fd4ff' },
  rosen: { a: '#fff0f6', b: '#f08ac0', o: '#5a1e40', lys: '#ff9ad0' },
};
// (x, y) = mitten. scale 1–4 väljer en ritad storlek (5, 11, 17, 21), bollen skalas aldrig upp
const BALLD = [0, 5, 11, 17, 21];
export function drawBallD(c, x, y, skin, d, alpha = 1) {
  const s = BALLS[skin] ? skin : 'vit', X = Math.round(x - d / 2), Y = Math.round(y - d / 2);
  c.save(); c.globalAlpha = alpha;
  if (alpha >= 1) { const w = Math.round(d * 0.7); rect(c, X + d - w, Y + d - 1, w, Math.max(1, Math.round(d / 7)), PAL.shadow); if (d >= 9) rect(c, X + d - 2, Y + d - 4, 2, 3, PAL.shadow); }
  c.drawImage(bollBild(s, BALLS[s], d), X, Y); c.restore();
}
export const drawBall = (c, x, y, skin = 'vit', alpha = 1, scale = 1) => drawBallD(c, x, y, skin, BALLD[scale] || 5, alpha);
// spåren efter bollen
export const TRAILS = { prickar: { col: PAL.cr1 }, lov: { col: PAL.gr3, leaf: true }, gnistor: { col: PAL.au1, spark: true }, eldflugor: { col: '#d8ff7a', fly: true }, bubblor: { col: PAL.wa0, bub: true }, lyktsken: { col: '#ffe08a', lys: true } };
