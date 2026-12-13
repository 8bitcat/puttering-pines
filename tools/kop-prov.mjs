// Prov: låtsasköp (?testkop=1) låser upp Hamnen och ger luppar, och statistiken (?stats8=1) skickar händelser till /p.
import { chromium } from 'playwright';
import { startServer } from './serve.mjs';
const PORT = 9700 + Math.floor(Math.random() * 200), srv = await startServer(PORT), br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 393, height: 852 } });
const sant = [], errs = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.route('**/stats.8bitcat.io/**', (r) => { sant.push(r.request().postData() || r.request().url()); r.fulfill({ status: 204, body: '' }); });
await pg.route('**/putteringpines.8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"kod":"123456","vanner":[]}' }));
await pg.addInitScript(() => { Object.defineProperty(navigator, 'webdriver', { get: () => false }); });
await pg.goto(`http://127.0.0.1:${PORT}/?lang=en&testkop=1&stats8=1`);
await pg.waitForFunction(() => window.__qm?.ready, null, { timeout: 20000 });
const r = await pg.evaluate(async () => {
  const q = window.__qm, st = await import('./js/state.js'), shop = await import('./js/shop.js');
  const out = { fore: { harbor: st.owns('harbor'), license: st.owns('license'), lupps: q.S.lupps } };
  out.kopHarbor = await shop.buy('harbor'); out.kopLupps = await shop.buy('lupps8'); out.igen = await shop.buy('harbor');
  out.efter = { harbor: st.owns('harbor'), license: st.owns('license'), lupps: q.S.lupps };
  out.kopLicens = await shop.buy('license');
  out.slut = { harbor: st.owns('harbor'), license: st.owns('license'), lupps: q.S.lupps };
  window.stats8?.h('intro_klar');
  return out;
});
await pg.waitForTimeout(3500);
console.log(JSON.stringify(r));
console.log('statistikanrop:', sant.length, sant.slice(0, 3).map((s) => String(s).slice(0, 160)));
console.log(errs.length ? 'FEL: ' + errs.join(' | ') : 'inga sidfel');
await br.close(); srv.close();
