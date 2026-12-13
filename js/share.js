// Delningsbilden för dagens fall: inga avslöjanden (varken skyldig eller ledtrådar), bara resultatet.
// I appen delas bilden med iOS delningsruta (Filesystem + Share); på webben med navigator.share eller som nedladdning.
import { PAL, rect, img, assets, fillPat, glow } from './gfx.js';
import { text } from './font.js';
import { L } from './i18n.js';
import { drawSeal } from './play.js';
import { streakNow } from './state.js';
import { APP_STORE_ID } from './config.js';

export function shareText(cs, r) {
  const st = '★'.repeat(r.stars || 0) + '☆'.repeat(3 - (r.stars || 0));
  return L(['Puttering Pines – daily case {0}\n{1}\nSolved with {2} clues, {3} hints.\nCan you beat that?', 'Puttering Pines – dagens fall {0}\n{1}\nLöst med {2} ledtrådar, {3} tips.\nKlarar du det?'], cs.n, st, r.clues ?? 0, r.hints ?? 0) + `\nhttps://apps.apple.com/app/id${APP_STORE_ID}`;
}
export function shareCanvas(cs, r) {
  const W = 216, H = 216, k = document.createElement('canvas'); k.width = W; k.height = H;
  const c = k.getContext('2d'); c.imageSmoothingEnabled = false;
  const bg = img(assets.scenes.title?.file);
  if (bg) c.drawImage(bg, 24, 60, 216, 216, 0, 0, W, H); else fillPat(c, 'night', 0, 0, W, H);
  rect(c, 0, 0, W, H, 'rgba(18,17,31,0.62)');
  const logo = img(assets.ui.logo);
  if (logo) c.drawImage(logo, Math.round(W / 2 - logo.width / 2), 8); else text(c, 'PUTTERING PINES', W / 2, 20, { align: 'c', scale: 2, color: PAL.gold2, outline: PAL.night0 });
  text(c, L(['Daily case {0}', 'Dagens fall {0}'], cs.n), W / 2, 74, { align: 'c', color: PAL.parch0, outline: PAL.night0 });
  glow(c, W / 2, 110, 30, '#f2b134', 1.5);
  drawSeal(c, W / 2 - 16, 92, r.perfect);
  for (let i = 0; i < 3; i++) text(c, i < r.stars ? '★' : '☆', W / 2 - 30 + i * 22, 132, { color: i < r.stars ? PAL.gold2 : PAL.fog1, scale: 2, outline: PAL.night0 });
  text(c, L(['Solved with {0} clues, {1} hints', 'Löst med {0} ledtrådar, {1} tips'], r.clues ?? 0, r.hints ?? 0), W / 2, 158, { align: 'c', color: PAL.white, outline: PAL.night0 });
  const sn = streakNow();
  if (sn > 1) text(c, L(['{0} days in a row', '{0} dagar i rad'], sn), W / 2, 172, { align: 'c', color: PAL.gold1, outline: PAL.night0 });
  text(c, L(['Can you beat that?', 'Klarar du det?']), W / 2, 192, { align: 'c', color: PAL.teal0, outline: PAL.night0 });
  const big = document.createElement('canvas'); big.width = W * 5; big.height = H * 5;
  const b = big.getContext('2d'); b.imageSmoothingEnabled = false; b.drawImage(k, 0, 0, W * 5, H * 5);
  return big;
}
export async function shareResult(cs, r) {
  const cv = shareCanvas(cs, r), msg = shareText(cs, r);
  try { window.stats8?.h('dela'); } catch { /* ok */ }
  const P = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins : null;
  try {
    if (P?.Filesystem && P?.Share) {
      const data = cv.toDataURL('image/png').split(',')[1];
      const f = await P.Filesystem.writeFile({ path: 'pines-case.png', data, directory: 'CACHE' });
      await P.Share.share({ text: msg, files: [f.uri] });
      return true;
    }
    const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
    const file = new File([blob], 'pines-case.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ text: msg, files: [file] }); return true; }
    if (navigator.share) { await navigator.share({ text: msg }); return true; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pines-case.png'; a.click();
    return true;
  } catch { return false; }
}
export async function shareInvite(link, code) {
  const msg = L(['Solve today\'s case with me in Puttering Pines! My detective code: {0}', 'Lös dagens fall med mig i Puttering Pines! Min detektivkod: {0}'], code);
  const P = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins : null;
  try { if (P?.Share) await P.Share.share({ text: msg, url: link }); else if (navigator.share) await navigator.share({ text: msg, url: link }); else await navigator.clipboard?.writeText(msg + ' ' + link); return true; } catch { return false; }
}
