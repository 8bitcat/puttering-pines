// Prov: tre utmaningar per hål (s3). Varje hål får tre utmaningar, och boten klarar «slag» och «studs»/«ren» där det går.
// Ett hål spelas på riktigt med botens slag: resultatrutan visar bockarna, kottarna läggs till och S.ch sparas.
//   node tools/prov-utmaning.mjs [bildmapp]
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { startServer } from './serve.mjs';
import { solve } from './bot.mjs';
import { HOLES } from '../js/holes.js';
const UT = process.argv[2];
if (UT) fs.mkdirSync(UT, { recursive: true });
const PORT = 20000 + Math.floor(Math.random() * 20000), srv = await startServer(PORT), br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errs = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.route('**/stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
await pg.route('**/putteringpines.8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"kod":"123456","vanner":[]}' }));
await pg.addInitScript(() => {
  if (!localStorage.getItem('pines.save')) localStorage.setItem('pines.save', JSON.stringify({ v: 1, cones: 40, sessions: 3, days: ['2026-12-17', '2026-12-18'], seen: { guide: 1 }, holes: { m1: { best: 2, stars: 3 }, m2: { best: 2, stars: 3 }, m3: { best: 3, stars: 2 } } }));
});
await pg.goto(`http://127.0.0.1:${PORT}/?lang=sv`);
await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
let fel = 0;
const ok = (v, m) => { console.log((v ? '✓ ' : '✗ ') + m); if (!v) fel++; };
const bild = async (n) => { if (UT) await pg.screenshot({ path: path.join(UT, n) }); };

// alla hål har tre utmaningar med text
const alla = await pg.evaluate(async () => { const g = await import('/js/golf.js'), u = await import('/js/utmaning.js'); return window.__pp.HOLES.map((h) => ({ id: h.id, l: u.challenges(g.compile(h)).map((c) => c.txt) })); });
const HOLES_N = (await import("../js/holes.js")).HOLES.length;
ok(alla.length === HOLES_N && alla.every((h) => h.l.length === 3 && h.l.every((t) => t && t.length < 34)), `${HOLES_N} hål × 3 utmaningar, korta texter (${alla.find((h) => h.id === 'm3').l.join(' · ')})`);

// m3 med botens slag (par − 1)
const h = HOLES.find((x) => x.id === 'm3'), sol = solve(h).shots;
await pg.evaluate(() => { const q = window.__pp; q.G.modal = null; q.G.queue.length = 0; q.playHole(q.HOLES.find((x) => x.id === 'm3')); });
await pg.waitForTimeout(1800);
await bild('utmaning-fore.png');
ok(await pg.evaluate(() => window.__pp._play().chal?.length === 3), 'hålet har tre utmaningar när det startar');
const kottar0 = await pg.evaluate(() => window.__pp.S.cones);
for (const [a, p] of sol) { await pg.waitForFunction(() => !window.__pp._play()?.ball.moving, null, { timeout: 30000 }); await pg.evaluate(([a2, p2]) => window.__pp._shoot(a2, p2), [a, p]); }
await pg.waitForFunction(() => window.__pp.G.modal === 'result', null, { timeout: 20000 });
await pg.waitForTimeout(2200);
await bild('utmaning-resultat.png');
const d = await pg.evaluate(() => ({ chal: window.__pp.G.mdata.chal, chCones: window.__pp.G.mdata.chCones, ch: window.__pp.S.ch?.m3, cones: window.__pp.S.cones }));
ok(d.chal?.[0]?.ok, `«${d.chal?.[0]?.txt}» klarad med ${sol.length} slag`);
ok(d.chCones === d.chal.filter((c) => c.fresh).length * 5 && d.chCones >= 5, `${d.chCones} kottar för ${d.chal.filter((c) => c.fresh).length} nya utmaningar`);
ok(d.cones > kottar0 + d.chCones - 1, 'kottarna är tillagda');
ok((d.ch & 1) === 1, `sparat i S.ch (mask ${d.ch})`);
// samma runda igen ger inga nya kottar för samma utmaningar
const igen = await pg.evaluate(async (m) => { const u = await import('/js/utmaning.js'); return u.record('m3', m.map((c) => ({ ...c }))).fresh; }, d.chal);
ok(igen === 0, 'en klar utmaning ger kottar bara en gång');
// hålkortet på kartan visar prickarna
await pg.evaluate(() => { const q = window.__pp; q.G.close(); q.G.leave(); q.G.go('map'); q.G.modal = 'area'; q.G.mdata = 'meadow'; });
await pg.waitForTimeout(800);
await bild('utmaning-kort.png');
ok(!errs.length, 'inga sidfel' + (errs.length ? ': ' + errs.join(' | ') : ''));
await br.close(); srv.close?.();
console.log(fel ? `${fel} FEL` : 'ALLA GRÖNA');
process.exit(fel ? 1 : 0);
