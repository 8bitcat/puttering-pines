// Delningsbilden för dagens hål: bara resultatet (slag, par, stjärnor, sviten), inga slag som visar vägen.
// I appen delas bilden med iOS delningsruta (Filesystem + Share) om de finns, annars texten + App Store-länken via flerspel8.dela.
import { PAL, rect, fillPat, glow, draw, drawScaled, SPR, panel } from './gfx.js';
import { text } from './font.js';
import { L } from './i18n.js';
import { streakNow } from './state.js';
import { APP_STORE_ID } from './config.js';
import { say1 } from './app.js';
import { drawShareBackdrop, drawShareFolk } from './vista.js';
import { scoreName } from './golf.js';

const nameOf = (r) => L(scoreName(r.strokes, r.par));
// Allt som delas bär spelets RIKTIGA App Store-länk (aldrig vår webbplats): flerspel8.dela bygger den av APP_STORE_ID.
export const APP_LINK = `https://apps.apple.com/app/id${APP_STORE_ID}`;
// utan delningsruta kopierar flerspel8 texten + länken: säg det, annars händer inget synligt
const dela = async (text) => {
  const r = await window.flerspel8?.dela({ id: APP_STORE_ID, text, titel: 'Pine Putt' });
  if (r === 'kopierad') say1(L(['Link copied. Paste it in a message to a friend.', 'Länken är kopierad. Klistra in den i ett meddelande till en vän.']), 'good');
  return r;
};
// ett hål i parken (inte dagens): hålets namn i stället för numret
const parkName = (r) => L(r.hole?.name || ['a hole', 'ett hål']);
export function shareText(r) {
  const st = '★'.repeat(r.stars || 0) + '☆'.repeat(3 - (r.stars || 0));
  if (!r.daily) return L([r.strokes === 1 ? 'Pine Putt – {0}\n{1} {2} ({3} stroke, par {4})\nCan you beat that?' : 'Pine Putt – {0}\n{1} {2} ({3} strokes, par {4})\nCan you beat that?', 'Pine Putt – {0}\n{1} {2} ({3} slag, par {4})\nKlarar du det?'], parkName(r), st, nameOf(r), r.strokes, r.par);
  return L([r.strokes === 1 ? 'Pine Putt – today\'s hole No. {0}\n{1} {2} ({3} stroke, par {4})\nCan you beat that?' : 'Pine Putt – today\'s hole No. {0}\n{1} {2} ({3} strokes, par {4})\nCan you beat that?', 'Pine Putt – dagens hål nr {0}\n{1} {2} ({3} slag, par {4})\nKlarar du det?'], r.hole?.n ?? '', st, nameOf(r), r.strokes, r.par);
}
export function shareCanvas(r) {
  const W = 216, H = 216, k = document.createElement('canvas'); k.width = W; k.height = H;
  const c = k.getContext('2d'); c.imageSmoothingEnabled = false;
  drawShareBackdrop(c, W, H);   // vista.js: kvällshimmel, berg och granskog
  panel(c, 18, 10, W - 36, 34, 'plank');
  text(c, 'PINE PUTT', W / 2, 21, { align: 'c', color: PAL.au1, outline: PAL.wd4 });
  panel(c, 30, 52, W - 60, 104, 'birch');
  text(c, r.daily ? L(['Today\'s hole No. {0}', 'Dagens hål nr {0}'], r.hole?.n ?? '') : parkName(r), W / 2, 60, { align: 'c', color: PAL.wd3 });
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
  const msg = shareText(r);
  try { window.stats8?.h('dela'); } catch { /* ok */ }
  const P = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins : null;
  try {
    // i appen: bilden på hålet + texten + App Store-länken i iOS delningsruta
    if (P?.Filesystem && P?.Share) {
      const data = shareCanvas(r).toDataURL('image/png').split(',')[1];
      const f = await P.Filesystem.writeFile({ path: 'pines-hole.png', data, directory: 'CACHE' });
      await P.Share.share({ title: 'Pine Putt', text: msg, url: APP_LINK, files: [f.uri], dialogTitle: 'Pine Putt' });
      return true;
    }
  } catch (e) { if (/cancel|abort/i.test(String(e?.message || e?.name || e))) return false; }
  // annars (och om bilden inte gick): texten + länken via flerspel8 (delningsruta eller kopierad länk)
  try { return (await dela(msg)) !== 'avbruten'; } catch { return false; }
}
// en färdig text (egna hål, s8): delningsrutan eller kopierad text
export async function shareMsg(msg) { try { return (await dela(msg)) !== 'avbruten'; } catch { return false; } }
// «Bjud in en vän»: koden i texten, App Store-länken som länk (vännen skriver in koden under Kompisar)
export async function shareInvite(code) {
  const msg = L(['Race my ghost ball on today\'s hole in Pine Putt! My ranger code: {0}', 'Tävla mot min spökboll på dagens hål i Pine Putt! Min banvaktskod: {0}'], code);
  try { return (await dela(msg)) !== 'avbruten'; } catch { return false; }
}
