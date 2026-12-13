// Ritytan och grafiken. Canvas i heltalsskala (×5–×6 på en telefon), logisk bredd 216–264 px, stående.
// Bilderna är Fables handpixlade PNG:er (assets/, manifest-a1/a2/b/c1/c2.json). Saknas en bild ritas en enkel reserv,
// så att spelet alltid går att köra.
import { text } from './font.js';

export const PAL = {
  night0: '#12111f', night1: '#1b1a2e', night2: '#262544', night3: '#343a5e',
  fog0: '#4b5d67', fog1: '#64798a', fog2: '#8a9ba6', fog3: '#b4c0c4', fog4: '#d8dedb',
  parch0: '#e9dcc0', parch1: '#d4c19a', parch2: '#b59f78', parch3: '#8c7654', parch4: '#5e4c38',
  wood0: '#c9925a', wood1: '#a36b3f', wood2: '#7a4a2c', wood3: '#55301f', wood4: '#3a2018',
  gold0: '#fff3c4', gold1: '#ffd98a', gold2: '#f2b134', gold3: '#c9861f', gold4: '#8f5a16',
  teal0: '#8fe0c8', teal1: '#3fa796', teal2: '#2a7a72', teal3: '#1d524f',
  red0: '#f29b8a', red1: '#e06a4f', red2: '#b8433a', red3: '#7d2a35',
  blue0: '#9cc7e8', blue1: '#5a8fc7', blue2: '#3a5f9e', blue3: '#27407a',
  white: '#fbf7ee', ink: '#1b1a2e',
};

export const cv = document.getElementById('game');
export const ctx = cv.getContext('2d');
// V: logisk storlek, skala, säkra marginaler (notch/hemindikator) och innehållskolumnen (högst 264 bred)
export const V = { W: 216, H: 400, S: 5, top: 0, bot: 0, cx: 0, cw: 216 };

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
  // iOS rapporterar ibland 0 i appen: en hög smal skärm har alltid notch/ö och hemindikator
  const native = !!window.Capacitor?.isNativePlatform?.();
  if (native && top === 0 && ih / iw > 2) { top = 50; bot = 30; }
  const q = new URLSearchParams(location.search);
  if (q.has('notch')) { top = 59; bot = 34; }
  V.top = Math.ceil(top * dpr / S); V.bot = Math.ceil(bot * dpr / S);
  V.cw = Math.min(V.W, 264); V.cx = Math.floor((V.W - V.cw) / 2);
  V.px = (cssX) => cssX * dpr / S;
}

// ---------- bilder ----------
const A = { scenes: {}, portraits: {}, minis: {}, emotes: null, items: {}, trophies: {}, icons: {}, ranks: [], fx: {}, ui: {}, ready: false };
export const assets = A;
const cache = new Map();
function load(src) {
  if (cache.has(src)) return cache.get(src);
  const p = new Promise((res) => { const i = new Image(); i.onload = () => { imgs.set(src, i); res(i); }; i.onerror = () => res(null); i.src = 'assets/' + src; });
  cache.set(src, p);
  return p;
}
const imgs = new Map();
export const img = (src) => (src && imgs.get(src)) || null;
async function json(src) { try { const r = await fetch(src, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch { return null; } }

export async function loadAssets(onProgress) {
  const ms = await Promise.all(['a1', 'a2', 'b', 'c1', 'c2'].map((k) => json(`assets/manifest-${k}.json`)));
  const files = new Set();
  const fileOf = (v) => (typeof v === 'string' ? v : v?.file);
  for (const m of ms) {
    if (!m) continue;
    for (const [k, v] of Object.entries(m.scenes || {})) A.scenes[k] = v;
    for (const k of ['office', 'title', 'map']) if (m[k]) A.scenes[k] = m[k];
    Object.assign(A.portraits, m.portraits || {});
    Object.assign(A.minis, m.minis || {});
    if (m.emotes) A.emotes = m.emotes;
    for (const [k, v] of Object.entries(m.items || {})) A.items[k] = fileOf(v);
    for (const [k, v] of Object.entries(m.trophies || {})) A.trophies[k] = fileOf(v);
    for (const [k, v] of Object.entries(m.icons || {})) A.icons[k] = fileOf(v);
    if (m.ranks) A.ranks = m.ranks.map(fileOf);
    Object.assign(A.fx, m.fx || {});
    for (const [k, v] of Object.entries(m.ui || {})) A.ui[k] = fileOf(v);
  }
  for (const s of Object.values(A.scenes)) { files.add(s.file); for (const a of s.anims || []) files.add(a.file); }
  for (const g of [A.portraits, A.minis, A.fx]) for (const v of Object.values(g)) files.add(v.file);
  if (A.emotes) files.add(A.emotes.file);
  for (const g of [A.items, A.trophies, A.icons, A.ui]) for (const v of Object.values(g)) files.add(v);
  for (const v of A.ranks) files.add(v);
  const list = [...files].filter(Boolean);
  let n = 0;
  await Promise.all(list.map((f) => load(f).then(() => { n++; onProgress?.(n / list.length); })));
  A.ready = true;
}

// ---------- små hjälpare ----------
export function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
export function frame(c, im, fw, fh, i, x, y, flip = false) {
  if (!im) return;
  const n = Math.max(1, Math.floor(im.width / fw));
  const sx = (((i | 0) % n) + n) % n * fw;
  if (flip) { c.save(); c.translate(Math.round(x) + fw, Math.round(y)); c.scale(-1, 1); c.drawImage(im, sx, 0, fw, fh, 0, 0, fw, fh); c.restore(); } else c.drawImage(im, sx, 0, fw, fh, Math.round(x), Math.round(y), fw, fh);
}
const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const HUES = ['#3fa796', '#e06a4f', '#5a8fc7', '#f2b134', '#a384c4', '#5c9c4a', '#b8433a', '#64798a'];

// sömlösa bottnar: Fables textur om den finns, annars en enkel rastrerad yta
const pats = new Map();
export function pattern(c, name) {
  const key = name + (img(A.ui[name]) ? '+' : '-');
  if (pats.has(key)) return pats.get(key);
  let src = img(A.ui[name]);
  if (!src) {
    src = document.createElement('canvas'); src.width = src.height = 16;
    const k = src.getContext('2d');
    const [a, b] = ({ parchment: [PAL.parch0, PAL.parch1], cork: [PAL.wood1, PAL.wood2], wood: [PAL.wood3, PAL.wood4], night: [PAL.night1, PAL.night2] })[name] || [PAL.night1, PAL.night2];
    k.fillStyle = a; k.fillRect(0, 0, 16, 16); k.fillStyle = b;
    for (let i = 0; i < 16; i++) { const h = hashStr(name + i); k.fillRect(h % 16, (h >> 4) % 16, 1 + ((h >> 8) % 3), 1); }
  }
  const p = c.createPattern(src, 'repeat');
  pats.set(key, p);
  return p;
}
export function fillPat(c, name, x, y, w, h) {
  c.save(); c.translate(Math.round(x), Math.round(y)); c.fillStyle = pattern(c, name); c.fillRect(0, 0, Math.round(w), Math.round(h)); c.restore();
}
// ruta med kant: 'parch' (pergament), 'dark' (nattblå), 'wood', 'cork'
export function panel(c, x, y, w, h, kind = 'parch') {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const K = {
    parch: { pat: 'parchment', edge: PAL.parch4, hi: PAL.white, lo: PAL.parch2 },
    dark: { fill: PAL.night2, edge: PAL.night0, hi: PAL.night3, lo: PAL.night1 },
    wood: { pat: 'wood', edge: PAL.night0, hi: PAL.wood2, lo: PAL.wood4 },
    cork: { pat: 'cork', edge: PAL.wood4, hi: PAL.wood0, lo: PAL.wood3 },
  }[kind];
  rect(c, x + 1, y + h, w, 2, 'rgba(10,9,20,0.45)');
  rect(c, x + 1, y, w - 2, h, K.edge); rect(c, x, y + 1, w, h - 2, K.edge);
  if (K.pat) fillPat(c, K.pat, x + 1, y + 1, w - 2, h - 2); else rect(c, x + 1, y + 1, w - 2, h - 2, K.fill);
  rect(c, x + 2, y + 1, w - 4, 1, K.hi); rect(c, x + 1, y + 2, 1, h - 4, K.hi);
  rect(c, x + 2, y + h - 2, w - 4, 1, K.lo); rect(c, x + w - 2, y + 2, 1, h - 4, K.lo);
}

// ikon 16×16 (reserv: en liten ruta med första bokstaven)
export function icon(c, name, x, y) {
  const im = img(A.icons[name]);
  if (im) { c.drawImage(im, Math.round(x), Math.round(y)); return; }
  rect(c, x + 2, y + 2, 12, 12, PAL.night3); text(c, name[0].toUpperCase(), x + 8, y + 4, { align: 'c', color: PAL.gold1 });
}
export function item(c, name, x, y) {
  const im = img(A.items[name]) || img(A.trophies[name]);
  if (im) { c.drawImage(im, Math.round(x), Math.round(y)); return; }
  const s = name.startsWith('trophy') ? 16 : 24;
  rect(c, x + 3, y + 5, s - 6, s - 7, PAL.night0); rect(c, x + 4, y + 6, s - 8, s - 9, HUES[hashStr(name) % HUES.length]);
  text(c, name.slice(0, 3), x + s / 2, y + s / 2 - 2, { align: 'c', color: PAL.night0 });
}
// porträtt 48×48; expr: neutral|blink|talk|nervous|shock|happy
export function portrait(c, who, expr, x, y, flip = false) {
  const p = A.portraits[who], im = p && img(p.file);
  if (im) { const i = Math.max(0, (p.frames || []).indexOf(expr)); frame(c, im, p.fw || 48, p.fh || 48, i, x, y, flip); return; }
  const col = HUES[hashStr(who) % HUES.length];
  rect(c, x + 8, y + 26, 32, 22, col); rect(c, x + 14, y + 6, 20, 22, '#dba77c');
  rect(c, x + 18, y + 14, 3, expr === 'blink' ? 1 : 3, PAL.ink); rect(c, x + 27, y + 14, 3, expr === 'blink' ? 1 : 3, PAL.ink);
  rect(c, x + 20, y + 22, 8, expr === 'talk' || expr === 'shock' ? 3 : 1, PAL.red3);
  if (expr === 'nervous') rect(c, x + 36, y + 8, 2, 4, PAL.blue0);
  text(c, who.slice(0, 3), x + 24, y + 34, { align: 'c', color: PAL.night0 });
}
export function mini(c, who, t, x, y) {
  const p = A.minis[who], im = p && img(p.file);
  if (im) { frame(c, im, p.fw, p.fh, Math.floor(t * 2), x - (p.fw >> 1), y - p.fh); return; }
  const col = HUES[hashStr(who) % HUES.length], b = Math.floor(t * 2) % 2;
  rect(c, x - 5, y - 16 - b, 10, 16, col); rect(c, x - 4, y - 25 - b, 8, 9, '#dba77c');
}
export function emote(c, name, x, y) {
  const e = A.emotes, im = e && img(e.file);
  if (!im) return;
  const i = (e.names || []).indexOf(name);
  if (i >= 0) frame(c, im, e.fw, e.fh, i, x, y);
}

// rastrerat ljussken (ingen mjuk gradient): cachas per radie och färg
const glows = new Map();
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function glow(c, x, y, r, color = '#f2b134', strength = 1) {
  r = Math.max(2, Math.round(r));
  const key = r + color;
  let g = glows.get(key);
  if (!g) {
    g = document.createElement('canvas'); g.width = g.height = r * 2;
    const k = g.getContext('2d'); k.fillStyle = color;
    for (let py = 0; py < r * 2; py++) for (let px = 0; px < r * 2; px++) {
      const d = Math.hypot(px - r + 0.5, py - r + 0.5) / r;
      if (d >= 1) continue;
      const v = (1 - d) * (1 - d) * 1.25;
      if (v * 16 > BAYER[(px & 3) + (py & 3) * 4] + 0.5) k.fillRect(px, py, 1, 1);
    }
    glows.set(key, g);
  }
  c.save(); c.globalAlpha = 0.2 * strength; c.globalCompositeOperation = 'lighter';
  c.drawImage(g, Math.round(x - r), Math.round(y - r)); c.restore();
}
// drivande dimma: två rastrerade band som glider åt var sitt håll
let fogTex = null;
function makeFog() {
  const w = 256, h = 48, g = document.createElement('canvas'); g.width = w; g.height = h;
  const k = g.getContext('2d'); k.fillStyle = '#b4c0c4';
  const blobs = [];
  for (let i = 0; i < 14; i++) { const hh = hashStr('fog' + i); blobs.push([hh % w, 8 + (hh >> 8) % (h - 16), 18 + (hh >> 14) % 30, 5 + (hh >> 20) % 9]); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0;
    for (const [bx, by, rx, ry] of blobs) { let dx = Math.abs(x - bx); dx = Math.min(dx, w - dx); const d = (dx / rx) ** 2 + ((y - by) / ry) ** 2; if (d < 1) v = Math.max(v, 1 - d); }
    if (v * 16 > BAYER[(x & 3) + (y & 3) * 4] + 1) k.fillRect(x, y, 1, 1);
  }
  return g;
}
export function fog(c, x, y, w, h, t, alpha = 0.22) {
  if (!fogTex) fogTex = makeFog();
  c.save(); c.beginPath(); c.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); c.clip();
  c.globalAlpha = alpha;
  const bands = [[0.15, 5, 0], [0.55, -8, 97], [0.8, 3.5, 180]];
  for (const [fy, sp, off] of bands) {
    const ox = ((t * sp + off) % 256 + 256) % 256, yy = Math.round(y + h * fy - 24);
    for (let xx = Math.round(x) - ox; xx < x + w; xx += 256) c.drawImage(fogTex, Math.round(xx), yy);
  }
  c.restore();
}

// en hel scen: bakgrund + animationer + flimrande ljus (+ dimma utomhus). Ritas med övre vänstra hörnet i (x,y),
// beskuren till bredden w (scenen är 264 bred och centreras).
export function scene(c, id, x, y, w, t) {
  const s = A.scenes[id], im = s && img(s.file);
  const sw = s?.w || 264, sh = s?.h || 136, ox = Math.round(x + (w - sw) / 2);
  c.save(); c.beginPath(); c.rect(Math.round(x), Math.round(y), Math.round(w), sh); c.clip();
  if (im) c.drawImage(im, ox, Math.round(y));
  else {
    const out = ['street', 'square', 'garden', 'quay', 'title', 'map'].includes(id);
    rect(c, ox, y, sw, sh, out ? PAL.night2 : PAL.wood3); rect(c, ox, y + sh * 0.7, sw, sh * 0.3, out ? PAL.fog0 : PAL.wood2);
    rect(c, ox + 40, y + 20, 36, 30, out ? PAL.gold3 : PAL.night1);
    text(c, id, ox + sw / 2, y + 8, { align: 'c', color: PAL.fog2 });
  }
  for (const a of s?.anims || []) frame(c, img(a.file), a.fw, a.fh, Math.floor(t * (a.fps || 6)), ox + a.x, y + a.y);
  for (const [i, l] of (s?.lights || []).entries()) {
    const fl = 1 + 0.12 * Math.sin(t * 7 + i * 2.1) + 0.06 * Math.sin(t * 13.3 + i);
    glow(c, ox + l.x, y + l.y, l.r * fl, l.c || '#f2b134');
  }
  if (id !== 'map' && (s?.outdoor || (!s && ['street', 'square', 'garden', 'quay', 'title'].includes(id)))) fog(c, x, y + sh * 0.25, w, sh * 0.75, t);
  c.restore();
  return { ox, s };
}
// guldglimt över en ledtråd
export function glint(c, x, y, t) {
  const g = A.fx.glint, im = g && img(g.file), f = Math.floor(t * 8) % 8;
  if (f > 3) return;
  if (im) { frame(c, im, g.fw, g.fh, f, x - (g.fw >> 1), y - (g.fh >> 1)); return; }
  const r = [1, 2, 3, 2][f];
  rect(c, x - r, y, r * 2 + 1, 1, PAL.gold0); rect(c, x, y - r, 1, r * 2 + 1, PAL.gold0);
}
