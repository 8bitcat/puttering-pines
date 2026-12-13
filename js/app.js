// Det gemensamma navet: vilken skärm som visas, vilken ruta som ligger överst, repliker och små meddelanden.
// main.js fyller på med skärmarna; modulerna pratar med varandra genom G i stället för att importera varandra.
import { V, PAL, rect, panel, portrait } from './gfx.js';
import { text, para, wrap, textW, LINE } from './font.js';
import { hit, block } from './ui.js';
import { CAST } from './data.js';
import { L } from './i18n.js';
import { play, blip } from './sound.js';

export const G = {
  t: 0, screen: 'home', data: null, modal: null, mdata: null, queue: [],
  go(screen, data = null) { G.screen = screen; G.data = data; G.modal = null; G.onScreen?.(screen); },
  // rutor som ska visas efter varandra (rang upp, belöning, erbjudande): nästa visas när den förra stängs
  show(modal, data = null) { if (G.modal) G.queue.push([modal, data]); else { G.modal = modal; G.mdata = data; play('oppna'); } },
  close() { G.modal = null; G.mdata = null; const n = G.queue.shift(); if (n) { G.modal = n[0]; G.mdata = n[1]; play('oppna'); } else play('stang', 0.6); },
  st8(h) { try { window.stats8?.h(h); } catch { /* ingen statistik */ } },
};

// ---------- små meddelanden överst ----------
let toast = null;
export function say1(msg, kind = 'info') { toast = { msg, kind, t: G.t }; }
export function drawToast(c) {
  if (!toast) return;
  const age = G.t - toast.t;
  if (age > 2.6) { toast = null; return; }
  const lines = wrap(toast.msg, V.cw - 40), w = Math.max(...lines.map((l) => textW(l))) + 16, h = lines.length * LINE + 9;
  const y = V.top + 30 + Math.round(Math.max(0, 1 - age * 8) * -20), x = Math.round(V.W / 2 - w / 2);
  panel(c, x, y, w, h, toast.kind === 'bad' ? 'dark' : 'parch');
  lines.forEach((l, i) => text(c, l, V.W / 2, y + 5 + i * LINE, { align: 'c', color: toast.kind === 'bad' ? PAL.red0 : PAL.night1 }));
}

// ---------- repliker ----------
// rader: [vem, text eller [en, sv], uttryck?]. Texten skrivs fram; ett tryck visar hela, nästa tryck går vidare.
let dlg = null;
export function talk(lines, onDone) { dlg = { lines, i: 0, t0: G.t, onDone }; }
export const talking = () => !!dlg;
export const nameOf = (who) => L(Array.isArray(CAST[who].name) ? CAST[who].name : [CAST[who].name, CAST[who].name]);
export function drawTalk(c) {
  if (!dlg) return;
  const [who, raw, expr] = dlg.lines[dlg.i], str = L(raw);
  const n = Math.floor((G.t - dlg.t0) * 46), done = n >= str.length;
  if (!done && str[n] && str[n] !== ' ' && Math.floor(n / 2) !== dlg.lastBlip) { dlg.lastBlip = Math.floor(n / 2); blip(CAST[who]?.voice); }
  block();
  const next = () => {
    if (!done) { dlg.t0 = -99; return; }
    if (dlg.i + 1 < dlg.lines.length) { dlg.i++; dlg.t0 = G.t; play('sida', 0.5); } else { const f = dlg.onDone; dlg = null; f?.(); }
  };
  hit(0, 0, V.W, V.H, next, { quiet: true });
  const w = V.cw - 8, h = 92, x = V.cx + 4, y = Math.min(V.H - V.bot - h - 6, G.talkTop || 9999), me = who === 'you';
  rect(c, 0, y - 40, V.W, V.H - y + 40, 'rgba(12,11,24,0.35)');
  panel(c, x, y, w, h, 'parch');
  // porträtt i ram (spelaren till höger, alla andra till vänster)
  const px = me ? x + w - 56 : x + 6, py = y - 22;
  rect(c, px - 1, py - 1, 52, 52, PAL.night0); rect(c, px, py, 50, 50, PAL.gold3); rect(c, px + 1, py + 1, 48, 48, PAL.night2);
  const blink = (G.t * 0.7 + who.length) % 3.2 < 0.12;
  const face = !done && Math.floor(G.t * 9) % 2 ? 'talk' : blink ? 'blink' : expr || 'neutral';
  portrait(c, who, face, px + 1, py + 1, me);
  // namnskylt
  const nm = nameOf(who), nw = textW(nm) + 10, nx = me ? px - nw - 4 : px + 56;
  rect(c, nx, y - 7, nw, 14, PAL.night0); rect(c, nx + 1, y - 6, nw - 2, 12, PAL.teal2); rect(c, nx + 1, y - 6, nw - 2, 1, PAL.teal1);
  text(c, nm, nx + 5, y - 4, { color: PAL.white });
  para(c, str, x + 8, y + 32, w - 16, { color: PAL.night1, n: done ? null : n });
  if (done && Math.floor(G.t * 2.5) % 2) text(c, '»', x + w - 12, y + h - 13, { color: PAL.red2 });
}
