// Starttest utan nät (APPLE-FEL B 2.1(a)): node tools/offline.mjs [avbryt|hang]
// Allt utom den lokala servern avbryts (avbryt) eller får aldrig svar (hang). Spelet ska ändå bli klart, och första
// hålet ska gå att spela och sänka med botens slag. Skärmbild: shots/offline-<läge>.png
import { chromium } from 'playwright';
import { startServer } from './serve.mjs';
import { solve } from './bot.mjs';
import { HOLES } from '../js/holes.js';
const MODE = process.argv[2] || 'avbryt';
const PORT = 8981 + Math.floor(Math.random() * 500);
const srv = await startServer(PORT);
const br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 });
const errs = [];
pg.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
await pg.route('**/*', (r) => {
  if (r.request().url().startsWith(`http://127.0.0.1:${PORT}/`)) return r.continue();
  if (MODE === 'avbryt') return r.abort('internetdisconnected');
  // hang: inget svar alls
});
const t0 = Date.now();
await pg.goto(`http://127.0.0.1:${PORT}/?lang=en&notch=1`);
let ok = true;
try { await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 10000 }); }
catch { ok = false; }
console.log(`${MODE}: ready=${ok} efter ${Date.now() - t0} ms`);
if (ok) {
  const sol = solve(HOLES[0]);
  for (const [a, p] of sol.shots) {
    await pg.evaluate(([a, p]) => window.__pp._shoot(a, p), [a, p]);
    await pg.waitForFunction(() => { const P = window.__pp._play?.(); return !P || P.done || !P.ball.moving; }, null, { timeout: 20000 }).catch(() => {});
    await pg.waitForTimeout(300);
  }
  await pg.waitForTimeout(1500);
  const sankt = await pg.evaluate(() => JSON.stringify(window.__pp.S.holes?.[window.__pp.HOLES[0].id] ?? window.__pp.S.best?.[window.__pp.HOLES[0].id] ?? null));
  console.log(`${MODE}: hål 1 efter ${sol.shots.length} slag: ${sankt}`);
}
await pg.screenshot({ path: `shots/offline-${MODE}.png` });
console.log(errs.length ? errs.join('\n') : 'inga sidfel');
await br.close(); srv.close(); process.exit(ok ? 0 : 1);
