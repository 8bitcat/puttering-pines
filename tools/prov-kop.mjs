// Prov: låtsasköp (?testkop=1) i butiken och att mätningen (?stats8=1) skickar butik_oppnad, butik_fran_*,
// erbjudande_visat, kop och kop_<produkt>. Väskan visas efter en birdie (inte vid start).
//   node tools/prov-kop.mjs
import { chromium } from 'playwright';
import { startServer } from './serve.mjs';
const PORT = 20000 + Math.floor(Math.random() * 20000), srv = await startServer(PORT), br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 390, height: 844 } });
const sant = [], errs = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.route('**/stats.8bitcat.io/**', (r) => { sant.push(r.request().postData() || ''); r.fulfill({ status: 204, body: '' }); });
await pg.route('**/putteringpines.8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"kod":"123456","vanner":[]}' }));
await pg.addInitScript(() => {
  Object.defineProperty(navigator, 'webdriver', { get: () => false });
  if (!localStorage.getItem('pines.save')) localStorage.setItem('pines.save', JSON.stringify({ v: 1, cones: 40, sessions: 3, days: ['2026-12-17', '2026-12-18', '2026-12-19'], seen: { guide: 1 }, holes: { m1: { best: 2, stars: 3 } } }));
});
await pg.goto(`http://127.0.0.1:${PORT}/?lang=en&testkop=1&stats8=1`);
await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
await pg.waitForTimeout(400);
let fel = 0;
const ok = (v, m) => { console.log((v ? '✓ ' : '✗ ') + m); if (!v) fel++; };
ok(!(await pg.evaluate(() => window.__pp.G.modal === 'shop')), 'butiken öppnas inte vid start');
// en birdie på hål 2 → resultatet och sedan väskan
await pg.evaluate(() => window.__pp.G.onHoleDone({ hole: window.__pp.HOLES[1], strokes: 1, par: window.__pp.HOLES[1].par, shots: '0,500', picked: false, ghost: null }));
await pg.evaluate(() => { const G = window.__pp.G; for (let i = 0; i < 4 && G.modal && G.modal !== 'shop'; i++) G.close(); });
ok(await pg.evaluate(() => window.__pp.G.modal === 'shop' && window.__pp.G.mdata?.mark === 'vaska'), 'väskan visas efter en hole in one');
await pg.waitForTimeout(300);
// köp väskan med låtsasköpet
const r = await pg.evaluate(async () => { const m = await import('/js/shop.js'); return m.buy('vaska'); });
ok(r === 'ok', 'låtsasköpet av väskan går igenom');
await pg.evaluate(() => window.stats8?.flush?.());
await pg.waitForTimeout(800);
await pg.reload(); await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 }); await pg.waitForTimeout(1500);
const allt = sant.join(' ');
for (const h of ['butik_oppnad', 'butik_fran_bra_runda', 'erbjudande_visat', 'kop_vaska']) ok(allt.includes(h), `händelsen ${h} skickas`);
ok(!errs.length, 'inga sidfel' + (errs.length ? ': ' + errs.join(' | ') : ''));
await br.close(); srv.close?.();
console.log(fel ? `${fel} FEL` : 'ALLA GRÖNA');
process.exit(fel ? 1 : 0);
