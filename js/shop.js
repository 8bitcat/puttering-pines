// Köpen i App Store (StoreKit 2 via @capgo/native-purchases, samma tillägg som Santa Surfer och Kurvkungen).
// Produkterna skapas i App Store Connect med app/tools/asc-iap.mjs (id io.eightbitcat.putteringpines.<nyckel>).
// Engångsköpen går att återställa; kassapåsarna är förbrukningsköp och bokförs per transaktions-id, så att samma
// köp aldrig ger kassa två gånger. Webben har inga köp ("Finns i appen"). ?testkop=1 låtsas köpa (testerna).
import { known } from './font.js';
import { kop, persistKop, grantProduct, PRODUCTS } from './state.js';

const PFX = 'io.eightbitcat.putteringpines.';
const consumable = (k) => !PRODUCTS[k]?.once;
const TEST = (() => { try { return new URLSearchParams(location.search).has('testkop'); } catch { return false; } })();
const plug = () => { try { return window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.NativePurchases || null : null; } catch { return null; } };
export const canBuy = () => !!plug() || TEST;
const prices = {};
const st8 = (h) => { try { window.stats8?.h(h); } catch { /* ingen statistik */ } };
let kopPagar = false;                                    // ett köp via buy() pågår (statistiken räknar det där)
export const priceText = (k) => prices[k] || PRODUCTS[k].usd;
// ett nytt köp (ny: true) visas först när App Store känner till det, så att självuppdateringen kan nå äldre
// appversioner innan Apple har godkänt köpet (Lyktbollarna godkänns med 1.3)
export const synlig = (k) => !PRODUCTS[k]?.ny || !!prices[k] || TEST || !!kop.own[k];

function book(tx) {
  const id = String(tx?.productIdentifier || '');
  if (!id.startsWith(PFX)) return null;
  const k = id.slice(PFX.length);
  if (!PRODUCTS[k] || tx.revocationDate) return null;
  const tid = String(tx.transactionId || tx.id || '');
  if (tid && kop.tx.includes(tid)) return null;
  const ok = grantProduct(k);
  if (tid) { kop.tx.push(tid); if (kop.tx.length > 400) kop.tx.splice(0, kop.tx.length - 400); }
  persistKop();
  return ok ? k : null;
}

// → 'ok' | 'cancel' | 'pending' | 'error' | 'web' | 'owned'
export async function buy(k) {
  const p = PRODUCTS[k];
  if (!p) return 'error';
  if (p.once && kop.own[k]) return 'owned';
  const NP = plug();
  if (!NP) { if (TEST) { grantProduct(k); st8('kop'); st8('kop_' + k); return 'ok'; } return 'web'; }
  kopPagar = true;
  try {
    const tx = await NP.purchaseProduct({ productIdentifier: PFX + k, productType: 'inapp', quantity: 1, isConsumable: consumable(k) });
    if (!book(tx) && !tx?.transactionId) grantProduct(k);
    st8('kop'); st8('kop_' + k);   // vilken produkt
    return 'ok';
  } catch (e) {
    const m = String(e?.message || e || '');
    return /pending|deferred/i.test(m) ? 'pending' : /cancel/i.test(m) ? 'cancel' : 'error';
  } finally { kopPagar = false; }
}
// → antal engångsköp som kom tillbaka, eller 'web' / 'error'
export async function restore(quiet = false) {
  const NP = plug();
  if (!NP) return TEST ? 0 : 'web';
  try {
    if (!quiet) await NP.restorePurchases();
    const r = await NP.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true });
    let n = 0;
    for (const tx of r?.purchases || []) if (!consumable(String(tx.productIdentifier || '').slice(PFX.length)) && book(tx)) n++;
    return n;
  } catch { return 'error'; }
}
// vid start: priser i rätt valuta och köp som blir klara senare (t.ex. när en förälder godkänner)
export function startShop(onBought) {
  const NP = plug();
  if (!NP) return;
  try { NP.addListener?.('transactionUpdated', (tx) => { const k = book(tx); if (k) { if (!kopPagar) { st8('kop'); st8('kop_' + k); } onBought?.(k); } }); } catch { /* ok */ }
  NP.getProducts({ productIdentifiers: Object.keys(PRODUCTS).map((k) => PFX + k), productType: 'inapp' })
    .then((r) => { for (const pr of r?.products || []) { const k = String(pr.identifier || pr.productIdentifier || '').slice(PFX.length); if (PRODUCTS[k] && pr.priceString) { const ps = String(pr.priceString).replace(/[\u00a0\u202f\u2009]/g, ' '); prices[k] = known(ps) ? ps : (pr.price != null && pr.currencyCode ? `${pr.price} ${pr.currencyCode}` : ps.replace(/[^0-9.,' ]/g, '').trim() || PRODUCTS[k].usd); } } onBought?.(null); })
    .catch(() => {});
  setTimeout(() => { restore(true).then((n) => { if (n > 0) onBought?.(null); }).catch(() => {}); }, 3000);
}
