// Gränssnittets grund: tryck, rullning och knappar. Allt ritas om varje bildruta; varje knapp anmäler sin yta
// med hit(), och ett tryck går till den yta som anmäldes sist (överst). block() spärrar allt under en ruta.
import { V, PAL, rect, panel, icon, fillPat, mixc, nail, rrect } from './gfx.js';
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
  if (max > 0) { const bh = Math.max(8, Math.round(h * h / contentH)); const sy = y + Math.round((h - bh) * s.off / max); rect(c, x + w - 3, y, 3, h, 'rgba(36,20,11,0.25)'); rect(c, x + w - 3, sy, 3, bh, PAL.pn4); rect(c, x + w - 2, sy + 1, 1, bh - 2, PAL.pn0); }
  return Math.round(s.off);
}
export function endScroll(c) { clipStack.pop(); c.restore(); }
export function resetScroll(id) { scrolls.delete(id); }

// knapp i spelets stil: fasade skyltar med mörk kontur, ljus överkant och tjock underkant (trycks ner när man håller).
// kind: gold (mässing, huvudval), green (mossgrön), wood (mörk furu), cream (pergament), dark (avstängd).
// o: { kind, icon, disabled, dot, scale, quiet, onDisabled }
const KINDS = {
  gold: { o: PAL.pn4, hi: PAL.br0, face: PAL.br1, low: mixc(PAL.br1, PAL.br2, 0.55), lip: PAL.br3, ink: PAL.ink2, sh: null, spec: '#fffbe6' },
  green: { o: '#0e1d0b', hi: PAL.gr4, face: PAL.gr1, low: mixc(PAL.gr1, PAL.gr0, 0.6), lip: '#22411b', ink: PAL.white, sh: '#14280f' },
  wood: { o: PAL.pn4, hi: PAL.pn0, face: PAL.pn1, low: mixc(PAL.pn1, PAL.pn2, 0.6), lip: PAL.pn3, ink: PAL.pa0, sh: PAL.pn4 },
  cream: { o: PAL.pn3, hi: PAL.white, face: PAL.pa1, low: PAL.pa2, lip: PAL.pa4, ink: PAL.ink2, sh: null },
  dark: { o: PAL.for0, hi: PAL.for4, face: PAL.for3, low: mixc(PAL.for3, PAL.for2, 0.6), lip: PAL.for1, ink: PAL.cr3, sh: PAL.for0 },
};
// ritar skylten; → ytan där etiketten ska sitta { x, y, w, h }
function plaque(c, x, y, w, h, K, down) {
  const top = y + (down ? 1 : 0), lip = h >= 14 ? (down ? 1 : 2) : 1;
  if (!down) { rect(c, x + 1, y + h, w - 2, 1, 'rgba(6,8,4,0.45)'); }
  rect(c, x + 1, top, w - 2, y + h - top, K.o); rect(c, x, top + 1, w, y + h - top - 2, K.o);
  const fx = x + 1, fy = top + 1, fw = w - 2, fh = y + h - 1 - fy;   // insidan
  rect(c, fx, fy, fw, fh, down ? K.low : K.face);
  // nedre delen lite mörkare, med rastrerad övergång
  const band = Math.max(2, Math.round((fh - lip) * 0.36)), by = fy + fh - lip - band;
  if (!down) {
    rect(c, fx, by + 1, fw, band - 1, K.low);
    c.fillStyle = K.low; for (let i = fx + (by & 1); i < fx + fw; i += 2) c.fillRect(i, by, 1, 1);
  }
  rect(c, fx, fy + fh - lip, fw, lip, K.lip);
  // ljus överkant och vänsterkant, rundade inre hörn
  rect(c, fx + 1, fy, fw - 2, 1, down ? K.face : K.hi); rect(c, fx, fy + 1, 1, fh - lip - 2, down ? K.face : mixc(K.face, K.hi, 0.5));
  rect(c, fx + fw - 1, fy + 1, 1, fh - lip - 1, mixc(K.face, K.lip, 0.35));
  if (K.spec && !down && fw > 12) { rect(c, fx + 2, fy + 1, 2, 1, K.spec); rect(c, fx + 1, fy + 2, 1, 1, K.spec); }
  return { x: fx, y: fy, w: fw, h: fh - lip };
}
function dot(c, x, y) {
  const p = Math.floor(now() * 3) % 2;
  rrect(c, x, y, 7, 7, PAL.pn4); rect(c, x + 1, y + 1, 5, 5, p ? PAL.rd1 : PAL.rd2);
  rect(c, x + 1, y + 2, 1, 2, PAL.rd0); rect(c, x + 2, y + 1, 2, 1, p ? PAL.white : PAL.rd0);
}
export function button(c, x, y, w, h, label, fn, o = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const K = KINDS[o.disabled ? 'dark' : o.kind || 'gold'] || KINDS.gold;
  // tryckytan är minst 26×26 bildpunkter (44 pt på en iPhone) även när skylten ritas mindre
  const eh = Math.max(h, 26), ew = Math.max(w, 26), hx = x - Math.floor((ew - w) / 2), hy = y - Math.floor((eh - h) / 2);
  const down = hit(hx, hy, ew, eh, o.disabled ? o.onDisabled || null : fn, { quiet: o.quiet || (o.disabled && !o.onDisabled) }) && !o.disabled;
  const f = plaque(c, x, y, w, h, K, down);
  let scale = o.scale || 1, ic = o.icon;
  label = String(label ?? '');
  // får inte etiketten plats: först utan ikon, sedan i mindre storlek
  if (ic && textW(label, scale) + 18 > w - 6) ic = null;
  if (scale > 1 && textW(label, scale) > w - 6) scale = 1;
  const iw = ic ? (label ? 18 : 14) : 0, tw = textW(label, scale) + iw;
  const tx = x + Math.round((w - tw) / 2), ty = f.y + Math.round((f.h - 7 * scale) / 2);
  if (ic) icon(c, ic, tx - 1 + (label ? 1 : 0), f.y + Math.round((f.h - 14) / 2) - 1);
  const col = o.disabled ? PAL.cr4 : K.ink;
  text(c, label, tx + iw, ty, { color: col, scale, shadow: o.disabled ? null : K.sh });
  if (o.dot) dot(c, x + w - 5, y - 3);
}
// fyrkantig ikonknapp (träskylt); o.on = grön, o.size, o.dot, o.badge
export function iconButton(c, x, y, name, fn, o = {}) {
  x = Math.round(x); y = Math.round(y);
  const s = o.size || 22, e = Math.max(s + 4, 26), d = Math.floor((e - s) / 2), down = hit(x - d, y - d, e, e, fn);
  const f = plaque(c, x, y, s, s, o.on ? KINDS.green : KINDS.wood, down);
  if (s >= 22 && !down) for (const [nx, ny] of [[f.x + 1, f.y + 2], [f.x + f.w - 2, f.y + 2]]) { rect(c, nx, ny, 1, 1, PAL.br1); }
  icon(c, name, f.x + Math.round((f.w - 16) / 2), f.y + Math.round((f.h - 16) / 2));
  if (o.dot) dot(c, x + s - 5, y - 3);
  if (o.badge != null) {
    const b = String(o.badge), tw = textW(b), bx = x + s - tw - 3, by = y + s - 8;
    rrect(c, bx - 1, by - 1, tw + 5, 11, PAL.pn4); rect(c, bx, by, tw + 3, 9, PAL.pn2);
    text(c, b, bx + 2, by + 1, { color: PAL.br1 });
  }
}
// liten trälapp med kryss (stäng)
function closeTag(c, x, y, fn) {
  const s = 18, down = hit(x - 4, y - 4, s + 8, s + 8, fn);   // tryckytan 26 (44 pt), bilden 18
  rect(c, x + 8, y - 3, 2, 4, PAL.pn4); rect(c, x + 8, y - 3, 1, 3, PAL.sa2);   // snöret
  const f = plaque(c, x, y, s, s, KINDS.wood, down);
  icon(c, 'close', f.x + Math.round((f.w - 16) / 2), f.y + Math.round((f.h - 16) / 2));
}
// mässingsvinkel i ett hörn (10 px armar, 3 px bred, med en nit): sx, sy = riktning in mot rutan
function bracket(c, x, y, sx, sy) {
  const L = 10, P = (dx, dy, col) => rect(c, sx > 0 ? x + dx : x - dx, sy > 0 ? y + dy : y - dy, 1, 1, col);
  for (let i = 0; i <= L; i++) for (let j = 0; j <= 4; j++) {
    const onA = i <= L && j <= 4, inner = j >= 1 && j <= 3 && i >= 1 && i <= L - 1;
    if (!onA) continue;
    // arm längs x (rad j) och arm längs y (kolumn j)
    for (const [dx, dy] of [[i, j], [j, i]]) {
      if (!inner) { P(dx, dy, PAL.pn4); continue; }
      const col = j === 1 ? PAL.br0 : j === 2 ? PAL.br1 : PAL.br2;
      P(dx, dy, col);
    }
  }
  P(L, 1, PAL.br2); P(L, 2, PAL.br3); P(L, 3, PAL.br3); P(1, L, PAL.br2); P(2, L, PAL.br3); P(3, L, PAL.br3);
  P(2, 2, PAL.br3); P(3, 3, PAL.br0); P(2, 3, PAL.br2); P(3, 2, PAL.br2);   // niten
}
// mörk slöja + centrerad ruta för en meny: pergament i träram med mässingshörn, och en hängande träskylt som rubrik.
// → { x, y, w, h } för innehållet
export function modal(c, w, h, title, onClose, kind = 'birch') {
  rect(c, 0, -20, V.W, V.H + 40, PAL.veil);   // lite större än skärmen: rutan kan glida in (screens.js drawModal)
  block();
  hit(0, 0, V.W, V.H, onClose || null, { quiet: true });
  w = Math.min(w, V.cw - 8); h = Math.min(h, V.H - V.top - V.bot - 24);
  const x = Math.round((V.W - w) / 2), y = Math.round(V.top + 10 + (V.H - V.top - V.bot - 10 - h) / 2);
  hit(x, y, w, h, null, { quiet: true });
  if (kind === 'birch') {
    rect(c, x + 2, y + h, w - 2, 2, 'rgba(0,0,0,0.5)'); rect(c, x + w, y + 3, 2, h - 2, 'rgba(0,0,0,0.35)');
    rrect(c, x, y, w, h, PAL.pn4);
    rect(c, x + 1, y + 1, w - 2, h - 2, PAL.pn1);
    rect(c, x + 2, y + 1, w - 4, 1, PAL.pn0); rect(c, x + 1, y + 2, 1, h - 4, PAL.pn0);
    rect(c, x + 2, y + h - 2, w - 4, 1, PAL.pn3); rect(c, x + w - 2, y + 2, 1, h - 4, PAL.pn3);
    rect(c, x + 3, y + 3, w - 6, h - 6, PAL.pn4);
    fillPat(c, 'birch', x + 4, y + 4, w - 8, h - 8);
    // åldrad kant: lite mörkare innerst mot ramen
    rect(c, x + 4, y + 4, w - 8, 1, PAL.pa3); rect(c, x + 4, y + 5, 1, h - 9, PAL.pa2); rect(c, x + w - 5, y + 5, 1, h - 9, PAL.pa2); rect(c, x + 5, y + h - 5, w - 10, 1, PAL.pa2);
    c.fillStyle = PAL.pa2;
    for (let i = x + 5; i < x + w - 5; i += 2) { c.fillRect(i + ((y >> 0) & 1), y + 5, 1, 1); c.fillRect(i + 1, y + h - 6, 1, 1); }
    for (let j = y + 6; j < y + h - 6; j += 2) { c.fillRect(x + 5, j, 1, 1); c.fillRect(x + w - 6, j + 1, 1, 1); }
    bracket(c, x, y, 1, 1); bracket(c, x + w - 1, y, -1, 1); bracket(c, x, y + h - 1, 1, -1); bracket(c, x + w - 1, y + h - 1, -1, -1);
  } else panel(c, x, y, w, h, kind);
  if (title) {
    const tw = textW(title) + 26, tx = Math.round(V.W / 2 - tw / 2), ty = y - 9, th = 17;
    // rep upp till kanten
    for (const rx of [tx + 7, tx + tw - 8]) { rect(c, rx, ty - 5, 2, 6, PAL.pn4); rect(c, rx, ty - 5, 1, 5, PAL.sa1); }
    rect(c, tx + 2, ty + th, tw - 2, 2, 'rgba(0,0,0,0.45)');
    rrect(c, tx, ty, tw, th, PAL.pn4);
    fillPat(c, 'plank', tx + 1, ty + 1, tw - 2, th - 2);
    rect(c, tx + 2, ty + 1, tw - 4, 1, PAL.pn0); rect(c, tx + 1, ty + 2, 1, th - 4, mixc(PAL.pn1, PAL.pn0, 0.6));
    rect(c, tx + 2, ty + th - 2, tw - 4, 1, PAL.pn3); rect(c, tx + tw - 2, ty + 2, 1, th - 4, PAL.pn3);
    nail(c, tx + 4, ty + 7); nail(c, tx + tw - 6, ty + 7);
    text(c, title, V.W / 2, ty + 5, { align: 'c', color: PAL.br0, shadow: PAL.pn4 });
  }
  if (onClose) closeTag(c, x + w - 16, y - 8, onClose);
  return { x: x + 6, y: y + 12, w: w - 12, h: h - 18 };
}
