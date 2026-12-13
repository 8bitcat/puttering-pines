// Gränssnittets grund: tryck, rullning och knappar. Allt ritas om varje bildruta; varje knapp anmäler sin yta
// med hit(), och ett tryck går till den yta som anmäldes sist (överst). block() spärrar allt under en ruta.
import { V, PAL, rect, panel, icon } from './gfx.js';
import { text, textW } from './font.js';
import { play } from './sound.js';

const P = { x: -1, y: -1, down: false, sx: 0, sy: 0, moved: false, tap: null, scrollId: null, t0: 0 };
let hits = [], barrier = 0;
const scrolls = new Map();
const now = () => performance.now() / 1000;

export function initInput(cv) {
  const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * (V.W / r.width), y: (e.clientY - r.top) * (V.H / r.height) }; };
  cv.addEventListener('pointerdown', (e) => { const p = pos(e); Object.assign(P, { x: p.x, y: p.y, sx: p.x, sy: p.y, down: true, moved: false, scrollId: null, t0: performance.now() });
    for (const [id, s] of scrolls) if (s.live && p.x >= s.x && p.x < s.x + s.w && p.y >= s.y && p.y < s.y + s.h) { P.scrollId = id; s.v = 0; }
    try { cv.setPointerCapture(e.pointerId); } catch { /* ok */ } e.preventDefault(); });
  cv.addEventListener('pointermove', (e) => { if (!P.down) return; const p = pos(e), dy = p.y - P.y; P.x = p.x; P.y = p.y;
    if (Math.abs(p.x - P.sx) + Math.abs(p.y - P.sy) > 5) P.moved = true;
    const s = P.scrollId && scrolls.get(P.scrollId);
    if (s && P.moved) { s.off -= dy; s.v = -dy; } });
  const up = () => { if (!P.down) return; P.down = false; if (!P.moved) P.tap = { x: P.x, y: P.y }; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { P.down = false; P.cancel = true; });
}
export const pointer = P;
export function begin() { hits = []; barrier = 0; for (const s of scrolls.values()) s.live = false; }
// anmäl en tryckyta. → true om fingret hålls nere på den just nu (för nedtryckt utseende)
export function hit(x, y, w, h, fn, o = {}) {
  hits.push({ x, y, w, h, fn, clip: clipStack[clipStack.length - 1] || null, quiet: o.quiet });
  return P.down && !P.moved && inside(P.x, P.y, x, y, w, h);
}
const inside = (px, py, x, y, w, h) => px >= x && px < x + w && py >= y && py < y + h;
// ligger punkten på någon anmäld knapp (ovanför spärren)? Används så att ett siktdrag inte börjar på en knapp.
export const onHit = (px, py) => hits.slice(barrier).some((h) => h.fn && inside(px, py, h.x, h.y, h.w, h.h));
export const blocked = () => barrier > 0;
export function block() { barrier = hits.length; }
export function end() {
  const tp = P.tap; P.tap = null;
  if (window.__prov && window.__pp) window.__pp.hits = hits.slice(barrier).map((h) => ({ x: h.x, y: h.y, w: h.w, h: h.h }));
  if (!tp) return;
  for (let i = hits.length - 1; i >= barrier; i--) {
    const h = hits[i];
    if (!inside(tp.x, tp.y, h.x, h.y, h.w, h.h)) continue;
    if (h.clip && !inside(tp.x, tp.y, h.clip.x, h.clip.y, h.clip.w, h.clip.h)) continue;
    if (!h.quiet && h.fn) play('klick');
    h.fn?.(tp);
    return;
  }
}
// rullyta: → förskjutning i y. Anropa endScroll() efteråt.
const clipStack = [];
export function scroll(c, id, x, y, w, h, contentH) {
  let s = scrolls.get(id);
  if (!s) { s = { off: 0, v: 0 }; scrolls.set(id, s); }
  Object.assign(s, { x, y, w, h, live: true });
  const max = Math.max(0, contentH - h);
  if (!(P.down && P.scrollId === id)) { s.off += s.v; s.v *= 0.92; if (Math.abs(s.v) < 0.1) s.v = 0; }
  s.off = Math.max(0, Math.min(max, s.off));
  c.save(); c.beginPath(); c.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); c.clip();
  clipStack.push({ x, y, w, h });
  if (max > 0) { const bh = Math.max(8, Math.round(h * h / contentH)); rect(c, x + w - 2, y + Math.round((h - bh) * s.off / max), 2, bh, 'rgba(100,49,23,0.6)'); }
  return Math.round(s.off);
}
export function endScroll(c) { clipStack.pop(); c.restore(); }
export function resetScroll(id) { scrolls.delete(id); }

// knapp i spelets stil: solgul (gold), mossgrön (green), trä (wood), näver (cream) eller mörk. o: { kind, icon, disabled, dot }
const KINDS = {
  gold: { top: PAL.au0, mid: PAL.au1, low: PAL.au2, edge: PAL.wd4, ink: PAL.for1 },
  green: { top: PAL.gr4, mid: PAL.gr2, low: PAL.gr0, edge: PAL.for0, ink: PAL.for0 },
  wood: { top: PAL.wd0, mid: PAL.wd1, low: PAL.wd2, edge: PAL.wd4, ink: PAL.cr0 },
  cream: { top: PAL.white, mid: PAL.cr1, low: PAL.cr2, edge: PAL.wd3, ink: PAL.for1 },
  dark: { top: PAL.for4, mid: PAL.for3, low: PAL.for2, edge: PAL.for0, ink: PAL.cr2 },
};
function dot(c, x, y) { const p = Math.floor(now() * 3) % 2; rect(c, x, y, 6, 6, PAL.for0); rect(c, x + 1, y + 1, 4, 4, p ? PAL.rd0 : PAL.rd1); }
export function button(c, x, y, w, h, label, fn, o = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const K = KINDS[o.disabled ? 'dark' : o.kind || 'gold'] || KINDS.gold;
  const down = hit(x, y, w, h, o.disabled ? o.onDisabled || null : fn, { quiet: o.quiet || (o.disabled && !o.onDisabled) }) && !o.disabled;
  const dy = down ? 1 : 0;
  rect(c, x + 1, y + h - 1, w - 2, 2, PAL.shadow);
  rect(c, x + 1, y + dy, w - 2, h - 1, K.edge); rect(c, x, y + 1 + dy, w, h - 3, K.edge);
  rect(c, x + 1, y + 1 + dy, w - 2, h - 3, K.mid);
  rect(c, x + 2, y + 1 + dy, w - 4, 1, K.top); rect(c, x + 1, y + 2 + dy, 1, h - 6, K.top);
  rect(c, x + 1, y + h - 4 + dy, w - 2, 2, K.low);
  const tw = textW(label, o.scale || 1) + (o.icon ? 18 : 0), tx = x + Math.round((w - tw) / 2), ty = y + Math.round((h - 9 * (o.scale || 1)) / 2) + dy;
  if (o.icon) icon(c, o.icon, tx, y + Math.round((h - 17) / 2) + dy);
  text(c, label, tx + (o.icon ? 18 : 0), ty, { color: o.disabled ? PAL.cr4 : K.ink, scale: o.scale || 1 });
  if (o.dot) dot(c, x + w - 6, y - 2);
}
// rund ikonknapp (trälock)
export function iconButton(c, x, y, name, fn, o = {}) {
  x = Math.round(x); y = Math.round(y);
  const s = o.size || 22, down = hit(x - 2, y - 2, s + 4, s + 4, fn), dy = down ? 1 : 0;
  rect(c, x + 1, y + s - 1, s - 2, 2, PAL.shadow);
  rect(c, x + 1, y + dy, s - 2, s - 1, PAL.wd4); rect(c, x, y + 1 + dy, s, s - 3, PAL.wd4);
  rect(c, x + 1, y + 1 + dy, s - 2, s - 3, o.on ? PAL.gr1 : PAL.wd2);
  rect(c, x + 2, y + 1 + dy, s - 4, 1, o.on ? PAL.gr3 : PAL.wd0); rect(c, x + 1, y + s - 4 + dy, s - 2, 1, o.on ? PAL.gr0 : PAL.wd3);
  icon(c, name, x + ((s - 16) >> 1), y + ((s - 17) >> 1) + dy);
  if (o.dot) dot(c, x + s - 6, y - 2);
  if (o.badge != null) { const tw = textW(String(o.badge)); rect(c, x + s - tw - 3, y + s - 9, tw + 3, 9, PAL.for0); text(c, String(o.badge), x + s - tw - 1, y + s - 8, { color: PAL.au1 }); }
}
// mörk slöja + centrerad ruta för en meny, med en hängande träskylt som rubrik. → { x, y, w, h } för innehållet
export function modal(c, w, h, title, onClose, kind = 'birch') {
  rect(c, 0, 0, V.W, V.H, 'rgba(8,16,10,0.72)');
  block();
  hit(0, 0, V.W, V.H, onClose || null, { quiet: true });
  w = Math.min(w, V.cw - 8); h = Math.min(h, V.H - V.top - V.bot - 24);
  const x = Math.round((V.W - w) / 2), y = Math.round(V.top + 10 + (V.H - V.top - V.bot - 10 - h) / 2);
  hit(x, y, w, h, null, { quiet: true });
  panel(c, x, y, w, h, kind);
  if (title) {
    const tw = textW(title) + 20, tx = Math.round(V.W / 2 - tw / 2), ty = y - 9;
    rect(c, tx + 6, ty - 5, 1, 6, PAL.wd4); rect(c, tx + tw - 7, ty - 5, 1, 6, PAL.wd4);
    panel(c, tx, ty, tw, 16, 'plank');
    text(c, title, V.W / 2, ty + 4, { align: 'c', color: PAL.cr0, shadow: PAL.wd4 });
  }
  if (onClose) iconButton(c, x + w - 16, y - 8, 'close', onClose, { size: 18 });
  return { x: x + 6, y: y + 12, w: w - 12, h: h - 18 };
}
