// Prov: Ruinen. Bilder av hålen r1–r9 (ett i 2×), en portal och ett studssteg i spelet, inga konsolfel.
//   node tools/prov-ruin.mjs [bilder-mapp]
import { chromium } from 'playwright';
import fs from 'node:fs';
import { startServer } from './serve.mjs';
import { compile, newBall, runShot } from '../js/golf.js';
import { HOLES } from '../js/holes.js';
const OUT = process.argv[2] || null; if (OUT) fs.mkdirSync(OUT, { recursive: true });
let fel = 0; const ok = (b, t) => { console.log((b ? '✓ ' : '✗ ') + t); if (!b) fel++; };
// fysiken utan webbläsare
{
  const C = compile(HOLES.find((h) => h.id === 'r1')), b = newBall(C), { ev } = runShot(C, b, -Math.PI / 2, 0.5);
  ok(ev.some((e) => e.t === 'portal'), 'r1: rakt upp går genom portalen');
  ok(b.y < 8 * 8, 'r1: bollen kommer ut i den övre delen (y ' + Math.round(b.y) + ')');
  const C2 = compile(HOLES.find((h) => h.id === 'r2')), b2 = newBall(C2), r2 = runShot(C2, b2, -Math.PI / 2, 0.45);
  ok(r2.ev.some((e) => e.t === 'step'), 'r2: ett mjukt slag uppför trappan studsar upp');
  ok(b2.y < 7 * 8, 'r2: bollen hamnar på den övre nivån (y ' + Math.round(b2.y) + ')');
  const b3 = newBall(C2), r3 = runShot(C2, b3, -Math.PI / 2, 0.45); ok(JSON.stringify([b3.x, b3.y]) === JSON.stringify([b2.x, b2.y]), 'samma slag ger samma läge (spökbollen)');
}
const PORT = 9700 + Math.floor(Math.random() * 200);
const srv = await startServer(PORT);
const br = await chromium.launch();
const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
await ctx.addInitScript(() => { window.__prov = true; localStorage.setItem('pines.save', JSON.stringify({ v: 1, cones: 400, seen: { guide: 1 }, holes: {}, repaired: { meadow: true, brook: true, mine: true } })); });
const pg = await ctx.newPage();
const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await pg.route('**/*8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
await pg.goto(`http://127.0.0.1:${PORT}/?lang=sv&notch=1`);
await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
await pg.evaluate(() => { const G = window.__pp.G; while (G.modal) G.close(); });
// kartan: Ruinen kan lagas (gruvan är lagad men inte klar → «klara gruvan först»)
const st = await pg.evaluate(async () => { const m = await import('./js/state.js'); return m.areaState('ruins'); });
ok(st === 'locked' || st === 'repair', 'Ruinen är inte längre «kommer snart» (' + st + ')');
await pg.evaluate(() => window.__pp.G.go('map')); await pg.waitForTimeout(900);
if (OUT) await pg.screenshot({ path: `${OUT}/karta.png` });
for (const h of HOLES.filter((x) => x.area === 'ruins')) {
  await pg.evaluate((id) => { const q = window.__pp; q.playHole(q.HOLES.find((x) => x.id === id)); }, h.id);
  await pg.waitForTimeout(2000);
  if (OUT) await pg.screenshot({ path: `${OUT}/${h.id}.png` });
}
// en portal i spelet: r1 rakt upp
await pg.evaluate(() => { const q = window.__pp; q.playHole(q.HOLES.find((x) => x.id === 'r1')); });
await pg.waitForTimeout(1500);
await pg.evaluate(() => window.__pp._shoot(-Math.PI / 2, 0.5));
await pg.waitForTimeout(500);
if (OUT) await pg.screenshot({ path: `${OUT}/portal.png` });
await pg.waitForTimeout(2500);
ok(errs.length === 0, 'inga konsolfel' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await br.close(); srv.close();
console.log(fel ? `${fel} FEL` : 'ALLA GRÖNA');
process.exitCode = fel ? 1 : 0;
