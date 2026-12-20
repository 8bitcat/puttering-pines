// Sparläget (pines.save) och köpen (pines.kop, för sig så att inget i spelet kan ta bort ett köp).
import { GIFTS, NICK_A, NICK_B, AREAS, AREA_ORDER, CLUBS, BALL_INFO, TRAIL_INFO } from './data.js';
import { HOLES } from './holes.js';
import { starsFor } from './golf.js';

const KEY = 'pines.save', KOP_KEY = 'pines.kop';
const fresh = () => ({
  v: 1, cones: 0, holes: {}, repaired: { meadow: true }, club: 'putter', ball: 'vit', trail: 'prickar',
  owned: { putter: 1, vit: 1, prickar: 1 }, daily: {}, streak: { n: 0, last: '', best: 0, freeze: '' }, gift: { i: 0, last: '' },
  days: [], sessions: 0, nick: '', seen: {}, happy: 0, bagUntil: 0, cupSeen: {}, t0: Date.now(),
});
function read() { try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return fresh(); } }
export const S = read();
export const isNew = !localStorage.getItem(KEY);
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* ingen lagring */ } }

const pad = (n) => String(n).padStart(2, '0');
export const dateStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
let fake = null;
try { const q = new URLSearchParams(location.search).get('dag'); if (/^\d{4}-\d\d-\d\d$/.test(q || '')) fake = q; } catch { /* ok */ }
export const today = () => fake || dateStr();
export const addDays = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return dateStr(d); };
export function weekOf(date) { const d = new Date(date + 'T12:00:00'); const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day + 3); const w1 = new Date(d.getFullYear(), 0, 4); return `${d.getFullYear()}-W${pad(1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7))}`; }
export function markDay() { const t = today(); if (!S.days.includes(t)) { S.days.push(t); if (S.days.length > 400) S.days.shift(); } S.sessions++; persist(); }

// ---------- köpen ----------
// usd = reservpriset som visas tills StoreKit har svarat (StoreKit visar spelarens egen valuta)
export const PRODUCTS = {
  sasong: { once: true, usd: '$6.99', icon: 'calendar' },
  vaska: { once: true, usd: '$4.99', icon: 'shop', cones: 300 },
  kottpase: { usd: '$1.99', cones: 150, icon: 'kotte' },
  lykta: { once: true, ny: true, usd: '$1.99', icon: 'ball' },   // Lyktbollarna (p6): 4 bollar och spåret Lyktsken som lyser i gruvan
};
export const ORDER = ['sasong', 'vaska', 'lykta', 'kottpase'];
function readKop() { try { const k = JSON.parse(localStorage.getItem(KOP_KEY) || '{}'); return { own: k.own || {}, tx: k.tx || [] }; } catch { return { own: {}, tx: [] }; } }
export const kop = readKop();
export function persistKop() { try { localStorage.setItem(KOP_KEY, JSON.stringify(kop)); } catch { /* ok */ } }
let unlockAll = false;
try { unlockAll = !window.Capacitor?.isNativePlatform?.() && new URLSearchParams(location.search).has('allt'); } catch { /* ok */ }
export const owns = (k) => unlockAll || !!kop.own[k];
export const season = () => owns('sasong');
export function grantProduct(k) {
  const p = PRODUCTS[k];
  if (!p) return false;
  if (p.once && kop.own[k]) return false;
  if (p.once) kop.own[k] = true;
  if (p.cones) { S.cones += p.cones; }
  if (k === 'vaska') { for (const x of ['rot', 'kotte', 'mossa', 'glod']) S.owned[x] = 1; S.club = 'rot'; }
  if (k === 'lykta') { S.ball = 'lyktgul'; S.trail = 'lyktsken'; }
  persist(); persistKop();
  return true;
}
export function revokeProduct(k) { if (kop.own[k]) { delete kop.own[k]; persistKop(); } }

// ---------- saker (klubbor, bollar, spår) ----------
export const hasItem = (k) => !!S.owned[k] || (season() && (BALL_INFO[k]?.season || TRAIL_INFO[k]?.season)) || ((BALL_INFO[k]?.kop || TRAIL_INFO[k]?.kop) && owns(BALL_INFO[k]?.kop || TRAIL_INFO[k]?.kop)) || unlockAll;
export function buyItem(k, cost) { if (hasItem(k) || S.cones < cost) return false; S.cones -= cost; S.owned[k] = 1; persist(); return true; }

// ---------- kottar ----------
export function addCones(n) { const got = season() ? n * 2 : n; S.cones += got; persist(); return got; }

// ---------- parken ----------
export const holesIn = (area) => HOLES.filter((h) => h.area === area).sort((a, b) => a.n - b.n);
export const holeRec = (id) => S.holes[id] || null;
export const starsIn = (area) => holesIn(area).reduce((s, h) => s + (S.holes[h.id]?.stars || 0), 0);
export const doneIn = (area) => holesIn(area).filter((h) => S.holes[h.id]).length;
export const totalStars = () => Object.values(S.holes).reduce((s, r) => s + (r.stars || 0), 0);
export const areaOpen = (a) => !!S.repaired[a] || unlockAll;
// kan delen lagas nu? (förra delen klar och inte «kommer snart»)
export function areaState(a) {
  const A = AREAS[a], i = AREA_ORDER.indexOf(a), prev = AREA_ORDER[i - 1];
  if (areaOpen(a)) return 'open';
  if (A.soon) return 'soon';
  if (prev && doneIn(prev) < holesIn(prev).length) return 'locked';
  return 'repair';
}
export function repairArea(a) {
  const A = AREAS[a];
  if (areaState(a) !== 'repair' || S.cones < A.cost) return null;
  S.cones -= A.cost; S.repaired[a] = true;
  const gift = A.gift || {};
  if (gift.club) { S.owned[gift.club] = 1; }
  if (gift.ball) { S.owned[gift.ball] = 1; }
  persist();
  return gift;
}
// nästa hål att spela: första ospelade i en öppen del, annars första utan tre stjärnor
export function nextHole() {
  for (const a of AREA_ORDER) { if (!areaOpen(a)) continue; const h = holesIn(a).find((x) => !S.holes[x.id]); if (h) return h; }
  return null;
}
export function nextGoal() {
  for (const a of AREA_ORDER) {
    const st = areaState(a);
    if (st === 'open') continue;
    if (st === 'soon') return { kind: 'soon', area: a };
    if (st === 'locked') { const prev = AREA_ORDER[AREA_ORDER.indexOf(a) - 1]; return { kind: 'finish', area: prev, left: holesIn(prev).length - doneIn(prev), next: a }; }
    return { kind: 'repair', area: a, need: Math.max(0, AREAS[a].cost - S.cones), cost: AREAS[a].cost };
  }
  return { kind: 'all' };
}
// ett hål är klart: → { first, stars, newStars, cones, best }
export function finishHole(h, strokes, shots) {
  const rec = S.holes[h.id], stars = starsFor(strokes, h.par);
  const newStars = Math.max(0, stars - (rec?.stars || 0));
  let cones = newStars * 5 + (rec ? 1 : 0);
  cones = addCones(cones);
  const best = !rec || strokes < rec.best;
  S.holes[h.id] = { best: Math.min(strokes, rec?.best ?? 99), stars: Math.max(stars, rec?.stars || 0), shots: best ? shots : rec.shots, n: (rec?.n || 0) + 1 };
  persist();
  return { first: !rec, stars, newStars, cones, best: best && !!rec };
}

// ---------- sviten (dagar i rad med dagens hål klart). Förlåtande: ett frysskydd i veckan räddar en missad dag ----------
export function streakNow() {
  const t = today(), s = S.streak;
  if (!s.last) return 0;
  if (s.last === t || s.last === addDays(t, -1)) return s.n;
  if (s.last === addDays(t, -2) && s.freeze !== weekOf(t)) return s.n;
  return 0;
}
export const streakAtRisk = () => { const t = today(), s = S.streak; return s.n > 0 && s.last !== t && streakNow() > 0; };
export function bumpStreak() {
  const t = today(), s = S.streak;
  if (s.last === t) return { n: s.n };
  let froze = false;
  if (s.last === addDays(t, -1)) s.n++;
  else if (s.last === addDays(t, -2) && s.freeze !== weekOf(t)) { s.n++; s.freeze = weekOf(t); froze = true; } else s.n = 1;
  s.last = t; s.best = Math.max(s.best, s.n); persist();
  return { n: s.n, froze, milestone: [3, 7, 14, 30, 50, 100].includes(s.n) ? s.n : 0 };
}
export const freezeLeft = () => S.streak.freeze !== weekOf(today());

// ---------- dagens belöning: sju kort, ett per dag man spelar. En missad dag tar inte bort något ----------
export const giftReady = () => S.gift.last !== today();
export function takeGift() {
  if (!giftReady()) return null;
  const i = S.gift.i % 7, g = GIFTS[i], bonus = Math.min(1, streakNow() * 0.1);
  const got = { day: i + 1, cones: 0, ball: null };
  if (g.ball && !S.owned[g.ball]) { S.owned[g.ball] = 1; got.ball = g.ball; } else got.cones = addCones(Math.round(g.cones * (1 + bonus)));
  S.gift.i++; S.gift.last = today();
  persist();
  return got;
}

// ---------- startpaketet (Banvaktens väska): från tredje sessionen, i 72 timmar ----------
export function bagOffer() {
  if (owns('vaska')) return false;
  if (!S.bagUntil && S.sessions >= 3) { S.bagUntil = Date.now() + 72 * 3600e3; persist(); }
  return S.bagUntil > Date.now();
}

// ---------- smeknamn ----------
export function nick() { if (!S.nick) rollNick(); return S.nick; }
export function rollNick() { S.nick = NICK_A[Math.floor(Math.random() * NICK_A.length)] + ' ' + NICK_B[Math.floor(Math.random() * NICK_B.length)]; persist(); return S.nick; }
// «rang» till kompislistan: antal stjärnor i parken
export const rank = () => Math.min(99, Math.floor(totalStars() / 10));
export { CLUBS };
