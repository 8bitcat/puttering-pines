// Det gemensamma navet: vilken skärm som visas, vilken ruta som ligger överst och små meddelanden.
// Modulerna pratar med varandra genom G i stället för att importera varandra.
import { V, PAL, panel } from './gfx.js';
import { text, wrap, textW, LINE } from './font.js';
import { play } from './sound.js';

export const G = {
  t: 0, screen: 'home', data: null, modal: null, mdata: null, queue: [],
  go(screen, data = null) { G.screen = screen; G.data = data; G.modal = null; G.onScreen?.(screen); },
  // rutor som ska visas efter varandra (belöning, erbjudande): nästa visas när den förra stängs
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
  const y = V.top + 34 + Math.round(Math.max(0, 1 - age * 8) * -20), x = Math.round(V.W / 2 - w / 2);
  panel(c, x, y, w, h, toast.kind === 'bad' ? 'plank' : 'birch');
  lines.forEach((l, i) => text(c, l, V.W / 2, y + 5 + i * LINE, { align: 'c', color: toast.kind === 'bad' ? PAL.cr0 : PAL.for1 }));
}
