// Språk: engelska och svenska. All text i spelet är par [engelska, svenska]; L() väljer. {0}, {1} byts mot argument.
const KEY = 'pines.sprak';
function pick() {
  try { const q = new URLSearchParams(location.search).get('lang'); if (q === 'sv' || q === 'en') return q; } catch { /* ok */ }
  try { const s = localStorage.getItem(KEY); if (s === 'sv' || s === 'en') return s; } catch { /* ok */ }
  const n = (typeof navigator !== 'undefined' && navigator.language) || 'en';
  return /^sv/i.test(n) ? 'sv' : 'en';
}
export let LANG = typeof window !== 'undefined' ? pick() : 'en';
export function setLang(l) { LANG = l === 'sv' ? 'sv' : 'en'; try { localStorage.setItem(KEY, LANG); } catch { /* ok */ } }
export function L(p, ...a) {
  let s = Array.isArray(p) ? (LANG === 'sv' ? p[1] : p[0]) : String(p ?? '');
  a.forEach((v, i) => { s = s.split(`{${i}}`).join(String(v)); });
  return s;
}
