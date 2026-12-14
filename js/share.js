// Delningsbilden för dagens hål: bara resultatet (slag, par, stjärnor, sviten), inga slag som visar vägen.
// I appen delas bilden med iOS delningsruta (Filesystem + Share); på webben med navigator.share eller som nedladdning.
import { PAL, rect, fillPat, glow, draw, drawScaled, SPR, panel } from './gfx.js';
import { text } from './font.js';
import { L } from './i18n.js';
import { streakNow } from './state.js';
import { APP_STORE_ID } from './config.js';
import { drawShareBackdrop, drawShareFolk } from './vista.js';
import { scoreName } from './golf.js';

const nameOf = (r) => L(scoreName(r.strokes, r.par));
export function shareText(r) {
  const st = '★'.repeat(r.stars || 0) + '☆'.repeat(3 - (r.stars || 0));
  return L([r.strokes === 1 ? 'Puttering Pines – today\'s hole No. {0}\n{1} {2} ({3} stroke, par {4})\nCan you beat that?' : 'Puttering Pines – today\'s hole No. {0}\n{1} {2} ({3} strokes, par {4})\nCan you beat that?', 'Puttering Pines – dagens hål nr {0}\n{1} {2} ({3} slag, par {4})\nKlarar du det?'], r.hole?.n ?? '', st, nameOf(r), r.strokes, r.par) + `\nhttps://apps.apple.com/app/id${APP_STORE_ID}`;
}
export function shareCanvas(r) {
  const W = 216, H = 216, k = document.createElement('canvas'); k.width = W; k.height = H;
  const c = k.getContext('2d'); c.imageSmoothingEnabled = false;
  drawShareBackdrop(c, W, H);   // vista.js: kvällshimmel, berg och granskog
  panel(c, 18, 10, W - 36, 34, 'plank');
  text(c, 'PUTTERING PINES', W / 2, 21, { align: 'c', color: PAL.au1, outline: PAL.wd4 });
  panel(c, 30, 52, W - 60, 104, 'birch');
  text(c, L(['Today\'s hole No. {0}', 'Dagens hål nr {0}'], r.hole?.n ?? ''), W / 2, 60, { align: 'c', color: PAL.wd3 });
  glow(c, W / 2, 86, 22, '#f2d34b', 1.3);
  drawScaled(c, SPR.flagga(), W / 2 - 16, 70, 2);
  text(c, nameOf(r), W / 2, 106, { align: 'c', scale: 2, color: PAL.gr0, outline: PAL.cr0 });
  for (let i = 0; i < 3; i++) text(c, i < r.stars ? '★' : '☆', W / 2 - 30 + i * 22, 124, { color: i < r.stars ? PAL.au1 : PAL.cr3, scale: 2, outline: PAL.wd3 });
  text(c, L([r.strokes === 1 ? '{0} stroke · par {1}' : '{0} strokes · par {1}', '{0} slag · par {1}'], r.strokes, r.par), W / 2, 144, { align: 'c', color: PAL.for1 });
  const sn = streakNow();
  if (sn > 1) text(c, L(['{0} days in a row', '{0} dagar i rad'], sn), W / 2, 180, { align: 'c', color: PAL.au0, outline: PAL.for0 });
  drawShareFolk(c, W, H);   // två jublande mossgubbar i hörnen
  text(c, L(['Can you beat that?', 'Klarar du det?']), W / 2, 198, { align: 'c', color: PAL.cr0, outline: PAL.for0 });
  const big = document.createElement('canvas'); big.width = W * 5; big.height = H * 5;
  const b = big.getContext('2d'); b.imageSmoothingEnabled = false; b.drawImage(k, 0, 0, W * 5, H * 5);
  return big;
}
export async function shareResult(r) {
  const cv = shareCanvas(r), msg = shareText(r);
  try { window.stats8?.h('dela'); } catch { /* ok */ }
  const P = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins : null;
  try {
    if (P?.Filesystem && P?.Share) {
      const data = cv.toDataURL('image/png').split(',')[1];
      const f = await P.Filesystem.writeFile({ path: 'pines-hole.png', data, directory: 'CACHE' });
      await P.Share.share({ text: msg, files: [f.uri] });
      return true;
    }
    const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
    const file = new File([blob], 'pines-hole.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ text: msg, files: [file] }); return true; }
    if (navigator.share) { await navigator.share({ text: msg }); return true; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pines-hole.png'; a.click();
    return true;
  } catch { return false; }
}
export async function shareInvite(link, code) {
  const msg = L(['Race my ghost ball on today\'s hole in Puttering Pines! My ranger code: {0}', 'Tävla mot min spökboll på dagens hål i Puttering Pines! Min banvaktskod: {0}'], code);
  const P = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins : null;
  try { if (P?.Share) await P.Share.share({ text: msg, url: link }); else if (navigator.share) await navigator.share({ text: msg, url: link }); else await navigator.clipboard?.writeText(msg + ' ' + link); return true; } catch { return false; }
}
