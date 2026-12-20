// Prov: Mossfolkets by (s6). Byn öppnas när gruvan är lagad, rutan visas en gång, ett bygge drar kottar och sparas,
// för få kottar bygger inget, panelens mål pekar på byn när alla delar är lagade och huvudknappen blir «Bygg i byn»
// när inget hål är kvar att spela. Skärmbilder på svenska och engelska.
//   node tools/prov-by.mjs [bildmapp]
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { startServer } from './serve.mjs';
import { HOLES } from '../js/holes.js';
const UT = process.argv[2];
if (UT) fs.mkdirSync(UT, { recursive: true });
const PORT = 20000 + Math.floor(Math.random() * 20000), srv = await startServer(PORT), br = await chromium.launch();
let fel = 0;
const ok = (v, m) => { console.log((v ? '✓ ' : '✗ ') + m); if (!v) fel++; };
const BAS = { v: 1, sessions: 5, days: ['2026-12-17', '2026-12-18', '2026-12-19'], seen: { guide: 1 }, bagUntil: 1 };
const alla = Object.fromEntries(HOLES.filter((h) => ['meadow', 'brook', 'mine', 'ruins'].includes(h.area)).map((h) => [h.id, { best: h.par, stars: 2 }]));

async function sida(save, lang = 'sv') {
  const pg = await br.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [], st8 = [];
  pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.route('**/stats.8bitcat.io/**', (r) => { try { const b = r.request().postData() || ''; st8.push(b); } catch { /* */ } return r.fulfill({ status: 204, body: '' }); });
  await pg.route('**/putteringpines.8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"kod":"123456","vanner":[]}' }));
  await pg.addInitScript((s) => localStorage.setItem('pines.save', s), JSON.stringify({ ...BAS, ...save }));
  await pg.goto(`http://127.0.0.1:${PORT}/?lang=${lang}`);
  await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
  await pg.waitForTimeout(900);
  return { pg, errs, st8 };
}
const bild = async (pg, n) => { if (UT) await pg.screenshot({ path: path.join(UT, n) }); };
const q = (pg, f, arg) => pg.evaluate(f, arg);
const klick = async (pg, k) => { const a = await q(pg, (k) => window.__pp.G.anchor?.[k], k), f = 390 / (await q(pg, () => window.__pp.V.W)); if (a) await pg.mouse.click((a.x + a.w / 2) * f, (a.y + a.h / 2) * f); return !!a; };

// 1. gruvan inte lagad: ingen by
{
  const { pg, errs } = await sida({ cones: 500, repaired: { meadow: true, brook: true } });
  ok(await q(pg, () => window.__pp.G.modal !== 'by' && !window.__pp.S.seen.byIntro), 'gruvan inte lagad: byn visas inte');
  ok(!errs.length, 'inga fel' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await pg.close();
}
// 2. gruvan lagad: rutan en gång, bygga, för få kottar
{
  const { pg, errs } = await sida({ cones: 100, repaired: { meadow: true, brook: true, mine: true }, holes: { m1: { best: 2, stars: 3 } } });
  // dagens gåva m.fl. kan ligga först: stäng dem, sedan ska byn komma
  for (let i = 0; i < 5 && (await q(pg, () => window.__pp.G.modal)) && (await q(pg, () => window.__pp.G.modal)) !== 'by'; i++) { await q(pg, () => window.__pp.G.close()); await pg.waitForTimeout(150); }
  await pg.waitForTimeout(200);
  ok(await q(pg, () => window.__pp.G.modal === 'by' && window.__pp.G.mdata?.intro && window.__pp.S.seen.byIntro === 1), 'gruvan lagad: «Mossfolkets by» öppnas av sig själv första gången');
  await bild(pg, 'by-intro.png');
  const by = await q(pg, async () => { const m = await import('/js/by.js'); const S = window.__pp.S; const r1 = m.build('lykta'); const c1 = S.cones; const r2 = m.build('torn'); const r3 = m.build('lykta'); return { r1, c1, r2, r3, by: S.by, sparat: JSON.parse(localStorage.getItem('pines.save')).by }; });
  ok(by.r1 && by.c1 === 70 && by.sparat?.lykta === 1, `Lykta byggd: 100 → ${by.c1} kottar, sparad`);
  ok(!by.r2 && !by.r3, 'för få kottar (Utkikstorn 360) och redan byggt: inget händer');
  // knappen i rutan
  await q(pg, () => { const G = window.__pp.G; G.modal = 'by'; G.mdata = {}; });
  await pg.waitForTimeout(400);
  const knapp = await q(pg, async () => { const m = await import('/js/by.js'); return m.byCanBuild(); });
  ok(knapp, 'Bänk (50) går att bygga med 70 kottar');
  // tryck på «Bygg» vid Bänk (ankaret i rutan)
  await pg.waitForTimeout(200);
  await bild(pg, 'by-ruta.png');
  ok(await klick(pg, 'by_bank'), 'knappen «Bygg» vid Bänk har ett ankare');
  await pg.waitForTimeout(200);
  const byggd = await q(pg, () => !!window.__pp.S.by?.bank);
  ok(byggd && (await q(pg, () => window.__pp.S.cones)) === 20, 'trycket på «Bygg» bygger Bänk (20 kottar kvar) och stänger rutan');
  await pg.waitForTimeout(300);
  await bild(pg, 'by-bank-hoppar.png');
  ok(await q(pg, () => !window.__pp.G.modal), 'rutan stängd så att bygget syns hoppa upp');
  // skylten vid stugan öppnar byn
  ok(await klick(pg, 'by'), 'skylten har ett ankare');
  await pg.waitForTimeout(300);
  ok(await q(pg, () => window.__pp.G.modal === 'by'), 'skylten vid stugan öppnar byn');
  ok(!errs.length, 'inga fel' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await pg.close();
}
// 3. alla delar lagade och alla hål spelade: målet och huvudknappen pekar på byn
{
  const { pg, errs } = await sida({ cones: 400, repaired: { meadow: true, brook: true, mine: true, ruins: true }, seen: { guide: 1, byIntro: 1 }, holes: alla, by: { lykta: 1, bank: 1 } });
  while (await q(pg, () => window.__pp.G.modal)) await q(pg, () => window.__pp.G.close());
  await pg.waitForTimeout(300);
  await bild(pg, 'by-hem-sv.png');
  const hud = await q(pg, async () => { const s = await import('/js/state.js'), m = await import('/js/by.js'); return { goal: s.nextGoal().kind, next: s.nextHole(), can: m.byCanBuild(), built: m.byBuilt() }; });
  ok(hud.goal !== 'repair' && !hud.next && hud.can && hud.built === 2, `alla delar lagade, inga hål kvar, 400 kottar (mål ${hud.goal}, 2/11 byggt)`);
  while (await q(pg, () => window.__pp.G.modal)) await q(pg, () => window.__pp.G.close());
  await pg.waitForTimeout(200);
  ok(await klick(pg, 'play'), 'huvudknappen finns');
  await pg.waitForTimeout(300);
  ok(await q(pg, () => window.__pp.G.modal === 'by'), 'huvudknappen «Bygg i byn» öppnar byn');
  ok(!errs.length, 'inga fel' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await pg.close();
}
// 4. engelska + allt byggt
{
  const allt = { lykta: 1, bank: 1, rabatt: 1, ved: 1, ring: 1, brunn: 1, svamphus: 1, land: 1, stubbhus: 1, ekollon: 1, torn: 1 };
  const { pg, errs } = await sida({ cones: 40, repaired: { meadow: true, brook: true, mine: true, ruins: true }, seen: { guide: 1, byIntro: 1 }, holes: alla, by: allt }, 'en');
  while (await q(pg, () => window.__pp.G.modal)) await q(pg, () => window.__pp.G.close());
  await pg.waitForTimeout(300);
  await bild(pg, 'by-hem-en-allt.png');
  await q(pg, () => { const G = window.__pp.G; G.modal = 'by'; G.mdata = {}; });
  await pg.waitForTimeout(400);
  await bild(pg, 'by-ruta-en.png');
  ok(await q(pg, async () => (await import('/js/by.js')).byBuilt() === 11), 'allt byggt: 11/11, inga fel på engelska');
  ok(!errs.length, 'inga fel' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await pg.close();
}
await br.close(); srv.close?.();
console.log(fel ? `${fel} FEL` : 'ALLA GRÖNA');
process.exit(fel ? 1 : 0);
