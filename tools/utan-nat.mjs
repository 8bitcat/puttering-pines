// Prov utan nät (Apple 2.1a): alla anrop utanför den egna servern bryts. Spelet ska ändå starta och gå att spela.
import { chromium } from 'playwright';
import { startServer } from './serve.mjs';
const PORT = 9600 + Math.floor(Math.random() * 300);
const srv = await startServer(PORT);
const br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 });
const errs = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.route((u) => !u.href.startsWith(`http://127.0.0.1:${PORT}/`), (r) => r.abort('internetdisconnected'));
const t0 = Date.now();
await pg.goto(`http://127.0.0.1:${PORT}/?lang=en`);
await pg.waitForFunction(() => window.__qm?.ready, null, { timeout: 15000 });
const ms = Date.now() - t0;
for (const m of ['friends', 'shop', 'more', 'daily']) { await pg.evaluate((k) => { const G = window.__qm.G; G.modal = k; G.mdata = {}; }, m); await pg.waitForTimeout(1200); }
await pg.evaluate(() => { const q = window.__qm; q.G.modal = null; q.openCase(q.CASES.lantern[0]); });
await pg.waitForTimeout(800);
const ok = await pg.evaluate(() => !!window.__qm.currentCase());
await pg.screenshot({ path: 'shots/utan-nat.png' });
console.log(`start utan nät: ${ms} ms · fall öppet: ${ok} · sidfel: ${errs.length ? errs.join(' | ') : 'inga'}`);
await br.close(); srv.close?.();
process.exit(ok && !errs.length ? 0 : 1);
