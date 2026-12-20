// Prov: kompisarnas spökbollar på parkens hål (s5). Servern låtsas (page.route):
//  1. en kompis med bättre rekord på m3 springer som spökboll i stället för «Ditt bästa» (först ur cachen, sedan från servern)
//  2. en kompis som är sämre än mitt bästa tar inte över
//  3. ett nytt eget rekord skickas till servern med hålets namn på båda språken
//  4. utan kompisar frågar spelet inte servern om rekord
//   node tools/prov-spok.mjs [bildmapp]
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { startServer } from './serve.mjs';
import { solve } from './bot.mjs';
import { HOLES } from '../js/holes.js';
import { packShot } from '../js/golf.js';
const UT = process.argv[2];
if (UT) fs.mkdirSync(UT, { recursive: true });
const PORT = 20000 + Math.floor(Math.random() * 20000), srv = await startServer(PORT), br = await chromium.launch();
let fel = 0;
const ok = (v, m) => { console.log((v ? '✓ ' : '✗ ') + m); if (!v) fel++; };

const h = HOLES.find((x) => x.id === 'm3'), sol = solve(h).shots;
const SPOK = sol.map(([a, p]) => packShot(a, p).join(',')).join(';');

async function sida({ vanner, rekordSlag, mittBasta }) {
  const pg = await br.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [], anrop = [];
  pg.on('pageerror', (e) => errs.push(e.message));
  await pg.route('**/stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
  await pg.route('**/putteringpines.8bitcat.io/**', (r) => {
    const u = new URL(r.request().url());
    anrop.push({ vag: u.pathname, q: u.search, body: r.request().postDataJSON?.() ?? null });
    let body = { ok: true, kod: '123456', vanner };
    if (u.pathname === '/rekord') body = { ok: true, rader: rekordSlag ? [{ kod: '654321', namn: 'Amber Fox', slag: rekordSlag, spok: SPOK }] : [] };
    if (u.pathname === '/hal') body = { ok: true, rekord: true };
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await pg.addInitScript(([v, b]) => {
    localStorage.setItem('pines.save', JSON.stringify({ v: 1, cones: 40, sessions: 3, days: ['2026-12-17', '2026-12-18'], seen: { guide: 1 }, holes: { m1: { best: 2, stars: 3 }, m2: { best: 2, stars: 3 }, m3: { best: b, stars: 1, shots: '0,330' } } }));
    localStorage.setItem('pines.kod', '123456');
    localStorage.setItem('pines.vanner', JSON.stringify({ kod: '123456', vanner: v, t: Date.now() }));
  }, [vanner, mittBasta]);
  await pg.goto(`http://127.0.0.1:${PORT}/?lang=sv`);
  await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
  return { pg, errs, anrop };
}
const spela = (pg) => pg.evaluate(() => { const q = window.__pp; q.G.modal = null; q.G.queue.length = 0; q.playHole(q.HOLES.find((x) => x.id === 'm3')); });
const spoke = (pg) => pg.evaluate(() => window.__pp._play()?.ghost?.name ?? null);
const KOMPIS = [{ kod: '654321', namn: 'Amber Fox' }];

// 1. kompisen (2 slag) är bättre än mitt bästa (5)
{
  const { pg, errs, anrop } = await sida({ vanner: KOMPIS, rekordSlag: 2, mittBasta: 5 });
  await spela(pg);
  await pg.waitForFunction(() => window.__pp._play()?.ghost?.name === 'Amber Fox', null, { timeout: 6000 }).catch(() => {});
  ok(anrop.some((a) => a.vag === '/rekord' && a.q.includes('hal=m3')), 'spelet frågar servern om kompisarnas rekord på m3');
  ok(await spoke(pg) === 'Amber Fox', `kompisens spökboll byts in före första slaget («${await spoke(pg)}»)`);
  ok(await pg.evaluate(() => JSON.parse(localStorage.getItem('pines.rekord') || '{}').m3?.slag === 2), 'rekordet sparas i cachen');
  await pg.waitForTimeout(1600);
  if (UT) await pg.screenshot({ path: path.join(UT, 'spok-kompis.png') });
  // spela hålet: 2 slag slår mitt 5 → rapporteras
  for (const [a, p] of sol) { await pg.waitForFunction(() => !window.__pp._play()?.ball.moving, null, { timeout: 30000 }); await pg.evaluate(([a2, p2]) => window.__pp._shoot(a2, p2), [a, p]); }
  await pg.waitForFunction(() => window.__pp.G.modal === 'result', null, { timeout: 20000 });
  await pg.waitForTimeout(1500);
  if (UT) await pg.screenshot({ path: path.join(UT, 'spok-resultat.png') });
  const hal = anrop.find((a) => a.vag === '/hal')?.body;
  ok(hal && hal.hal === 'm3' && hal.slag === sol.length && hal.spok && hal.hn?.[1] === 'Stenstegen' && hal.id, `nytt rekord skickas till servern (${JSON.stringify(hal && { hal: hal.hal, slag: hal.slag, hn: hal.hn })})`);
  const rt = await pg.evaluate(() => window.__pp.G.mdata?.ghost);
  ok(rt?.name === 'Amber Fox' && rt.strokes === 2, `resultatet jämför med kompisen (${JSON.stringify(rt)})`);
  // andra gången: spökbollen finns direkt ur cachen
  await pg.evaluate(() => { window.__pp.G.close(); });
  await spela(pg);
  ok(await spoke(pg) === 'Amber Fox', 'nästa gång: kompisens spökboll direkt ur cachen');
  // samma runda igen (inte bättre) skickas inte
  const n0 = anrop.filter((a) => a.vag === '/hal').length;
  for (const [a, p] of sol) { await pg.waitForFunction(() => !window.__pp._play()?.ball.moving, null, { timeout: 30000 }); await pg.evaluate(([a2, p2]) => window.__pp._shoot(a2, p2), [a, p]); }
  await pg.waitForFunction(() => window.__pp.G.modal === 'result', null, { timeout: 20000 });
  await pg.waitForTimeout(500);
  ok(anrop.filter((a) => a.vag === '/hal').length === n0, 'lika bra som förut: inget nytt anrop');
  ok(!errs.length, 'inga sidfel' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await pg.close();
}
// 2. kompisen (4) är sämre än mitt bästa (2): mitt eget spöke står kvar
{
  const { pg, errs } = await sida({ vanner: KOMPIS, rekordSlag: 4, mittBasta: 2 });
  await spela(pg);
  await pg.waitForTimeout(1200);
  ok(await spoke(pg) === 'Ditt bästa', `sämre kompis tar inte över («${await spoke(pg)}»)`);
  ok(!errs.length, 'inga sidfel');
  await pg.close();
}
// 3. inga kompisar: ingen fråga om rekord
{
  const { pg, errs, anrop } = await sida({ vanner: [], rekordSlag: 1, mittBasta: 5 });
  await spela(pg);
  await pg.waitForTimeout(1200);
  ok(!anrop.some((a) => a.vag === '/rekord') && await spoke(pg) === 'Ditt bästa', 'utan kompisar: inget anrop, mitt eget spöke');
  ok(!errs.length, 'inga sidfel');
  await pg.close();
}
await br.close(); srv.close?.();
console.log(fel ? `${fel} FEL` : 'ALLA GRÖNA');
process.exit(fel ? 1 : 0);
