// Notiserna (grundreglerna: lokala påminnelser + push från vår egen server putteringpines.8bitcat.io).
// - Lokalt, schemalagt när appen går i bakgrunden: «det knackar på dörren» nästa dag vid den tid man brukar spela
//   (texterna roterar), en räddning för sviten på kvällen, och en sista efter 3 och 7 dagar. Högst 2 per dag,
//   aldrig 21–08, och ingenting efter 14 dagar utan appen.
// - Frågan ställs efter första lösta fallet: först spelets egen ruta (screens.js «notis»), sedan Apples.
// - Pushkoden går till servern via vanner.reg({ token }) – servern skickar «din kompis löste dagens fall».
import { L, LANG } from './i18n.js';
import { S, streakNow, today } from './state.js';
import { vanner } from './vanner.js';
import { nick, rank } from './state.js';

const KEY = 'pines.notis';
const plugins = () => { try { return window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins || {} : {}; } catch { return {}; } };
const TESTN = (() => { try { return new URLSearchParams(location.search).has('testnotis'); } catch { return false; } })();
const LN = () => plugins().LocalNotifications || (TESTN ? { checkPermissions: async () => ({ display: 'prompt' }), requestPermissions: async () => ({ display: 'granted' }) } : null);
const PN = () => plugins().PushNotifications || null;
const DAY = 864e5;
const IDS = { knock: 401, streak: 402, back3: 403, back7: 404 };
const st8 = (h) => { try { window.stats8?.h(h); } catch { /* ingen statistik */ } };
function read() { try { return { asked: false, token: '', hour: 18, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { asked: false, token: '', hour: 18 }; } }
const N = read();
const persistN = () => { try { localStorage.setItem(KEY, JSON.stringify(N)); } catch { /* ok */ } };

export const KNOCKS = [
  ['There\'s a knock at the door. Today\'s case is waiting at the Inkhorn.', 'Det knackar på dörren. Dagens fall väntar på Bläckhornet.'],
  ['Something has gone missing in Quillmoor. Again. You are needed.', 'Något har försvunnit i Quillmoor. Igen. Du behövs.'],
  ['Three suspects, five clues, one porter. A new case is in.', 'Tre misstänkta, fem ledtrådar, en portier. Ett nytt fall har kommit in.'],
  ['Blot the cat is sitting on a clue and will not move. New case today.', 'Katten Blot sitter på en ledtråd och vägrar flytta sig. Nytt fall i dag.'],
  ['The fog is in and so is a new case. Lantern lit?', 'Dimman har kommit, och ett nytt fall med den. Är lyktan tänd?'],
  ['Hattie says someone is asking for you at the desk. It sounds urgent.', 'Hattie säger att någon frågar efter dig i receptionen. Det låter brådskande.'],
  ['A new mystery, fresh as Dolly\'s morning loaves.', 'En ny gåta, färsk som Dollys morgonbröd.'],
  ['Somebody in Quillmoor is not telling the truth. Find out who.', 'Någon i Quillmoor talar inte sanning. Ta reda på vem.'],
  ['The town clock struck, and something vanished. Today\'s case is ready.', 'Stadsklockan slog, och något försvann. Dagens fall är klart.'],
  ['Constable Rook is asleep. Luckily, Quillmoor has you.', 'Konstapel Rook sover. Som tur är har Quillmoor dig.'],
  ['A small crime, a big fuss. Come and sort it out.', 'Ett litet brott, ett stort ståhej. Kom och red ut det.'],
  ['Your magnifying glass is gathering dust. A case has come in.', 'Ditt förstoringsglas samlar damm. Ett fall har kommit in.'],
];
function allowed(ms) { const d = new Date(ms); if (d.getHours() >= 21) { d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); } else if (d.getHours() < 8) d.setHours(9, 0, 0, 0); return d.getTime(); }
const at = (daysAhead, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + daysAhead); d.setHours(h, m, 0, 0); return d.getTime(); };

// alla notiser som borde ligga i kö just nu: [{ id, prio, t, body }]
export function plan(now = Date.now()) {
  const out = [], solved = !!S.daily[today()], sn = streakNow(), h = Math.min(20, Math.max(9, N.hour | 0));
  const dayNo = Math.floor(now / DAY);
  if (sn >= 2) out.push({ id: IDS.streak, prio: 0, t: at(solved ? 1 : 0, 20, 15), body: L(['Your streak of {0} days ends tonight. One quick case is enough.', 'Din svit på {0} dagar går ut i kväll. Ett snabbt fall räcker.'], sn) });
  out.push({ id: IDS.knock, prio: 1, t: at(1, h, 5), body: L(KNOCKS[(dayNo + 1) % KNOCKS.length]) });
  out.push({ id: IDS.back3, prio: 2, t: at(3, h, 5), body: L(KNOCKS[(dayNo + 3) % KNOCKS.length]) });
  out.push({ id: IDS.back7, prio: 2, t: at(7, h, 5), body: L(['The Inkhorn has kept your lantern lit. A week of cases is waiting.', 'Bläckhornet har hållit din lykta tänd. En vecka av fall väntar.']) });
  for (const n of out) { n.t = allowed(n.t); n.title = 'Puttering Pines'; }
  const perDay = new Map(), keep = [];
  for (const n of out.sort((a, b) => a.prio - b.prio)) { const d = new Date(n.t).toDateString(), k = perDay.get(d) || 0; if (k < 2) { perDay.set(d, k + 1); keep.push(n); } }
  return keep.filter((n) => n.t > now && n.t < now + 14 * DAY).sort((a, b) => a.t - b.t);
}
async function granted() { const ln = LN(); if (!ln) return false; try { return (await ln.checkPermissions())?.display === 'granted'; } catch { return false; } }
async function clearLocal() { const ln = LN(); if (!ln?.cancel) return; try { await ln.cancel({ notifications: Object.values(IDS).map((id) => ({ id })) }); } catch { /* ok */ } }
async function schedule() {
  const ln = LN(); if (!ln?.schedule || N.on === false || !(await granted())) return;
  try {
    await clearLocal();
    const list = plan();
    if (list.length) await ln.schedule({ notifications: list.map((n) => ({ id: n.id, title: n.title, body: n.body, extra: { djup: 'dagens' }, schedule: { at: new Date(n.t), allowWhileIdle: true } })) });
  } catch (e) { console.warn('notiser:', e?.message || e); }
}
// servern får veta att vi finns (och pushkoden om lov getts); anropas vid start och när appen kommer fram
export function tellServer() {
  try { vanner.reg({ namn: nick(), sprak: LANG, rang: rank(), streak: streakNow(), ...(N.token ? { token: N.on === false ? null : N.token } : {}) }); } catch { /* inget nät */ }
}
async function registerPush() {
  const pn = PN(); if (!pn) return;
  try { const p = await pn.checkPermissions(); if (p?.receive === 'prompt') await pn.requestPermissions(); if ((await pn.checkPermissions())?.receive === 'granted') await pn.register(); } catch { /* ok */ }
}
// Apples ruta, en gång (efter spelets egen ruta)
export async function askOnce() {
  const ln = LN(); if (N.asked) return;
  N.asked = true; persistN();
  if (!ln) return;
  try { if ((await ln.checkPermissions())?.display === 'prompt') { const r = await ln.requestPermissions(); st8(r?.display === 'granted' ? 'notis_ja' : 'notis_nej'); } } catch { /* ok */ }
  registerPush();
}
export const canAsk = () => !N.asked && !!LN();
export function declineAsk() { N.asked = true; N.on = false; persistN(); st8('notis_nej'); }
export const notisOn = () => N.asked && N.on !== false;
export function setNotis(on) {
  N.on = !!on; persistN();
  if (on && !N.asked) askOnce(); else if (on) registerPush();
  if (!on) clearLocal();
  tellServer();
}
export function startNotify(onOpen) {
  const ln = LN(), pn = PN();
  N.hour = new Date().getHours(); persistN();
  if (ln?.addListener) ln.addListener('localNotificationActionPerformed', () => { st8('notis_oppnad'); onOpen?.('dagens'); });
  if (pn?.addListener) {
    pn.addListener('registration', (tok) => { if (tok?.value) { N.token = tok.value; persistN(); tellServer(); } });
    pn.addListener('pushNotificationActionPerformed', (a) => { st8('notis_oppnad'); onOpen?.(a?.notification?.data?.djup || 'dagens'); });
    if (N.asked && N.on !== false) registerPush();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) schedule(); else { clearLocal(); tellServer(); } });
  clearLocal(); tellServer();
}
export const _notis = { N, plan };
