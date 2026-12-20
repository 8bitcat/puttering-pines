// Prov: Spela tillsammans (s2). Knappen på startskärmen, valrutan, tre spelare spelar nio hål (boten slår),
// tavlan efter varje hål, slutresultatet, och att sparfilen inte ändras (inga kottar, stjärnor eller hål).
//   node tools/prov-sallskap.mjs [bilder-mapp] [sv|en]
import { chromium } from 'playwright';
import fs from 'node:fs';
import { startServer } from './serve.mjs';
import { solve } from './bot.mjs';
import { HOLES } from '../js/holes.js';
const OUT = process.argv[2] || null, LANG = process.argv[3] || 'sv'; if (OUT) fs.mkdirSync(OUT, { recursive: true });
let fel = 0; const ok = (b, t) => { console.log((b ? '✓ ' : '✗ ') + t); if (!b) fel++; };
const PORT = 9900 + Math.floor(Math.random() * 90);
const srv = await startServer(PORT);
const br = await chromium.launch();
const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
await ctx.addInitScript(() => { window.__prov = true; if (!localStorage.getItem('pines.save')) localStorage.setItem('pines.save', JSON.stringify({ v: 1, cones: 40, seen: { guide: 1 }, holes: { m1: { stars: 2, best: 2 } }, days: ['2026-12-18', '2026-12-19'] })); });
const pg = await ctx.newPage();
const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await pg.route('**/*8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
await pg.goto(`http://127.0.0.1:${PORT}/?lang=${LANG}&notch=1`);
await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
await pg.evaluate(() => { const G = window.__pp.G; while (G.modal) G.close(); });
await pg.waitForTimeout(600);
const bild = async (n) => { if (OUT) await pg.screenshot({ path: `${OUT}/${n}.png` }); };
await bild('1-start');
const a = await pg.evaluate(() => window.__pp.G.anchor?.party);
ok(a && a.w >= 100 && a.h >= 22, 'knappen «Spela tillsammans» finns på startskärmen');
// knappen hamnar inte under ikonraden eller utanför skärmen
const ov = await pg.evaluate(() => { const A = window.__pp.G.anchor, V = window.__pp.V; return { party: A.party, gift: A.gift, H: V.H, bot: V.bot }; });
ok(ov.party.y + ov.party.h < ov.gift.y && ov.gift.y + 40 < ov.H - ov.bot + 4, 'knappen ligger ovanför ikonraden, och ikonraden syns');
const fore = await pg.evaluate(() => JSON.stringify({ c: window.__pp.S.cones, h: window.__pp.S.holes }));
// tryck på knappen (mitt i ankaret)
await pg.mouse.click((a.x + a.w / 2) * (390 / await pg.evaluate(() => window.__pp.V.W)), (a.y + a.h / 2) * (390 / await pg.evaluate(() => window.__pp.V.W)));
await pg.waitForTimeout(400);
ok(await pg.evaluate(() => window.__pp.G.modal) === 'party', 'trycket öppnar valrutan');
await bild('2-val');
await pg.evaluate(async () => { const s = await import('/js/sallskap.js'); s._partyVal.n = 3; });
await pg.waitForTimeout(300);
await bild('3-val-tre');
await pg.evaluate(async () => { const s = await import('/js/sallskap.js'); window.__pp.G.close(); s.startParty(3, 'meadow'); });
await pg.waitForTimeout(400);
ok(await pg.evaluate(() => window.__pp.G.modal) === 'partyTurn', 'spelare 1 får lämna-över-rutan');
await bild('4-tur');
const sol = {};
for (const h of HOLES.filter((x) => x.area === 'meadow')) sol[h.id] = solve(h).shots;
let varv = 0, tavlor = 0, varvTot = 0;
while (varv < 40 && varvTot++ < 600) {
  const m = await pg.evaluate(() => window.__pp.G.modal);
  if (m === 'partyBoard') {
    tavlor++;
    const slut = await pg.evaluate(() => window.__pp.G.mdata?.slut);
    if (tavlor === 1) await bild('6-tavla');
    if (slut) { await pg.waitForTimeout(500); await bild('7-slut'); break; }
    await pg.evaluate(() => { window.__pp.G.close(); window.__pp.G.show('partyTurn'); });
    continue;
  }
  if (m !== 'partyTurn') { await pg.waitForTimeout(300); continue; }
  varv++;
  const st = await pg.evaluate(async () => { const s = await import('/js/sallskap.js'); const p = s._party(); window.__pp.G.close(); s._playTurn(); return { id: p.holes[p.hi].id, pi: p.pi }; });
  await pg.waitForTimeout(1700);
  if (varv === 2) await bild('5-spelare2');
  // spelare 1: botens slag, spelare 2: ett slag extra först (kort putt), spelare 3: botens
  // spelare 2 slår först ett slag bort från hålet och siktar sedan rakt mot hålet tills bollen är i
  // (efter 8 slag bär mossfolket in den); de andra slår botens slag
  const vila = () => pg.waitForFunction(() => { const P = window.__pp._play(); return !P || !P.ball.moving; }, null, { timeout: 30000 });
  const klar = () => pg.evaluate(() => { const P = window.__pp._play(); return !P || P.done || P.ball.sunk; });
  if (st.pi === 1) {
    await pg.evaluate(() => { const P = window.__pp._play(), C = P.C; window.__pp._shoot(Math.atan2(P.ball.y - C.cup.y, P.ball.x - C.cup.x), 0.12); }); await vila();
    for (let k = 0; k < 10 && !(await klar()); k++) {
      await pg.evaluate(() => { const P = window.__pp._play(), C = P.C, b = P.ball, d = Math.hypot(C.cup.x - b.x, C.cup.y - b.y); window.__pp._shoot(Math.atan2(C.cup.y - b.y, C.cup.x - b.x), Math.min(1, Math.sqrt(2 * 120 * d) / 330 + 0.03)); });
      await vila(); await pg.waitForTimeout(100);
    }
  } else {
    for (const [ang, p] of sol[st.id]) { await pg.evaluate(([a2, p2]) => window.__pp._shoot(a2, p2), [ang, p]); await vila(); await pg.waitForTimeout(100); }
  }
  await pg.waitForFunction(() => window.__pp.G.modal === 'partyTurn' || window.__pp.G.modal === 'partyBoard', null, { timeout: 15000 }).catch(() => {});
}
ok(varv === 27, `3 spelare × 9 hål = ${varv} turer`);
ok(tavlor === 9, `poängtavlan visades efter varje hål (${tavlor})`);
const res = await pg.evaluate(async () => { const s = await import('/js/sallskap.js'); const p = s._party(); return p && p.score.map((r) => r.reduce((a, b) => a + b, 0)); });
ok(res && res[1] > res[0], `spelare 2 slog fler slag (${res})`);
const efter = await pg.evaluate(() => JSON.stringify({ c: window.__pp.S.cones, h: window.__pp.S.holes }));
ok(efter === fore, 'sparfilen är orörd (kottar och hål)');
ok(errs.length === 0, 'inga konsolfel' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await br.close(); srv.close();
console.log(fel ? `${fel} FEL` : 'ALLA GRÖNA');
process.exitCode = fel ? 1 : 0;
