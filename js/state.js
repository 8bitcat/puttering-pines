// Sparläget (pines.save) och köpen (pines.kop, för sig så att inget i spelet kan ta bort ett köp).
import { rankOf, RANKS, VISIBLE, NICK_A, NICK_B } from './data.js';

const KEY = 'pines.save', KOP_KEY = 'pines.kop';
const fresh = () => ({ v: 1, rp: 0, lupps: 3, solved: {}, daily: {}, streak: { n: 0, last: '', best: 0, freeze: '' }, gift: { i: 0, last: '' }, known: {}, cur: null, days: [], nick: '', seen: {}, licWeek: '', happy: 0, t0: Date.now() });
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
export function markDay() { const t = today(); if (!S.days.includes(t)) { S.days.push(t); if (S.days.length > 400) S.days.shift(); persist(); } }

// ---------- rang ----------
export const rank = () => rankOf(S.rp);
export function nextRank() { const i = rank(); return i + 1 < RANKS.length ? { need: RANKS[i + 1].at - S.rp, at: RANKS[i + 1].at, from: RANKS[i].at, i: i + 1 } : null; }
export function addRP(n) { const before = rank(); S.rp += n; persist(); return rank() > before ? rank() : 0; }

// ---------- det man vet om stadsborna ----------
export const knows = (who, trait) => VISIBLE.includes(trait) || !!S.known[who]?.[trait];
export function learn(who, trait) { if (!trait || knows(who, trait)) return false; (S.known[who] ||= {})[trait] = 1; persist(); return true; }

// ---------- sviten (dagar i rad med dagens fall löst). Förlåtande: ett frysskydd i veckan räddar en missad dag ----------
export function streakNow() {
  const t = today(), s = S.streak;
  if (!s.last) return 0;
  if (s.last === t || s.last === addDays(t, -1)) return s.n;
  if (s.last === addDays(t, -2) && s.freeze !== weekOf(t)) return s.n;   // frysskyddet kan rädda den
  return 0;
}
export const streakAtRisk = () => { const t = today(), s = S.streak; return s.n > 0 && s.last !== t && streakNow() > 0; };
// → { n, froze, milestone } när dagens fall är löst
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
export const GIFTS = [{ rp: 5 }, { lupps: 1 }, { rp: 8 }, { lupps: 1 }, { lupps: 2 }, { rp: 12 }, { lupps: 3, rp: 10 }];
export const giftReady = () => S.gift.last !== today();
export function takeGift() {
  if (!giftReady()) return null;
  const g = GIFTS[S.gift.i % 7], bonus = Math.min(1, streakNow() * 0.1);
  const got = { lupps: g.lupps || 0, rp: g.rp ? Math.round(g.rp * (1 + bonus)) : 0, day: (S.gift.i % 7) + 1 };
  S.lupps += got.lupps; S.gift.i++; S.gift.last = today();
  got.rankUp = got.rp ? addRP(got.rp) : 0;
  persist();
  return got;
}

// ---------- smeknamn ----------
export function nick() { if (!S.nick) rollNick(); return S.nick; }
export function rollNick() { S.nick = NICK_A[Math.floor(Math.random() * NICK_A.length)] + ' ' + NICK_B[Math.floor(Math.random() * NICK_B.length)]; persist(); return S.nick; }

// ---------- köpen ----------
// usd = reservpriset som visas tills StoreKit har svarat (StoreKit visar spelarens egen valuta)
export const PRODUCTS = {
  license: { once: true, usd: '$6.99', icon: 'quill' },
  harbor: { once: true, usd: '$2.99', icon: 'folder' },
  lupps8: { usd: '$1.99', lupps: 8, icon: 'lupp' },
};
export const ORDER = ['license', 'harbor', 'lupps8'];
function readKop() { try { const k = JSON.parse(localStorage.getItem(KOP_KEY) || '{}'); return { own: k.own || {}, tx: k.tx || [] }; } catch { return { own: {}, tx: [] }; } }
export const kop = readKop();
export function persistKop() { try { localStorage.setItem(KOP_KEY, JSON.stringify(kop)); } catch { /* ok */ } }
let unlockAll = false;
try { unlockAll = !window.Capacitor?.isNativePlatform?.() && new URLSearchParams(location.search).has('allt'); } catch { /* ok */ }
export const owns = (k) => unlockAll || !!kop.own[k] || (k === 'harbor' && !!kop.own.license);
export function grantProduct(k) {
  const p = PRODUCTS[k];
  if (!p) return false;
  if (p.once && kop.own[k]) return false;
  if (p.once) kop.own[k] = true;
  if (p.lupps) { S.lupps += p.lupps; persist(); }
  if (k === 'license') weeklyLupps();
  persistKop();
  return true;
}
export function revokeProduct(k) { if (kop.own[k]) { delete kop.own[k]; persistKop(); } }
// Detektivlicensen: tre luppar i veckan. → antal som gavs nu
export function weeklyLupps() {
  if (!kop.own.license) return 0;
  const w = weekOf(today());
  if (S.licWeek === w) return 0;
  S.licWeek = w; S.lupps += 3; persist();
  return 3;
}
