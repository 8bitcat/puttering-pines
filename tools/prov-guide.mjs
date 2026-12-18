// Prov: guiden på startskärmen går vidare först när spelaren trycker på den utpekade knappen (grundregel 1c),
// trycket gör det knappen gör, andra knappar är spärrade, och guiden fortsätter där den var efter en omstart.
//   node tools/prov-guide.mjs [bilder-mapp]
import { chromium } from 'playwright';
import fs from 'node:fs';
import { startServer } from './serve.mjs';
import { solve } from './bot.mjs';
import { HOLES } from '../js/holes.js';

const OUT = process.argv[2] || null;
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const PORT = 9700 + Math.floor(Math.random() * 200);
const srv = await startServer(PORT);
const br = await chromium.launch();
const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const pg = await ctx.newPage();
const errs = [];
pg.on('pageerror', (e) => errs.push(e.message));
pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::/.test(m.text())) errs.push(m.text()); });
await pg.route('**/*8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
await pg.addInitScript(() => { window.__prov = true; });
let fel = 0;
const ok = (v, msg) => { console.log((v ? '✓ ' : '✗ ') + msg); if (!v) fel++; };
const ev = (f, a) => pg.evaluate(f, a);
const st = () => ev(() => ({ screen: window.__pp.G.screen, guide: window.__pp.G.guide, modal: window.__pp.G.modal || null, step: window.__pp.S.seen.guideStep, seen: window.__pp.S.seen.guide }));
async function tapAnchor(k) {
  const p = await ev((k) => { const a = window.__pp.G.anchor[k], v = window.__pp.V, r = document.getElementById('game').getBoundingClientRect(); return [r.left + (a.x + a.w / 2) * r.width / v.W, r.top + (a.y + a.h / 2) * r.height / v.H]; }, k);
  await pg.mouse.click(p[0], p[1]); await pg.waitForTimeout(300);
}
async function playOut() {   // spela klart hålet med botens slag
  const id = await ev(() => window.__pp._play().hole.id);
  const h = HOLES.find((x) => x.id === id) || await ev(() => window.__pp._play().hole);
  for (const [a, p] of solve(h).shots) { await ev(([a, p]) => window.__pp._shoot(a, p), [a, p]); await pg.waitForFunction(() => { const P = window.__pp._play(); return !P || P.done || !P.ball.moving; }, null, { timeout: 20000 }); await pg.waitForTimeout(150); }
  await pg.waitForFunction(() => window.__pp.G.modal, null, { timeout: 20000 });
}
const home = async () => { await ev(() => { const G = window.__pp.G; while (G.modal) G.close(); G.go('home'); }); await pg.waitForTimeout(300); };
const bild = async (n) => { if (OUT) await pg.screenshot({ path: `${OUT}/${n}.png` }); };

await pg.goto(`http://127.0.0.1:${PORT}/?lang=sv&notch=1`);
await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
ok((await st()).guide === 1, 'ny spelare börjar med guiden på första hålet');
await playOut();
ok((await st()).guide === 3, 'efter första slaget står guiden på steg 3');
await home();
await bild('steg3');
// fel knapp: Dagens hål ska inte göra något under steg 3
await tapAnchor('daily');
let s = await st();
ok(s.screen === 'home' && s.guide === 3, 'Dagens hål är spärrad under steg 3');
await tapAnchor('play');
s = await st();
ok(s.screen === 'play' && s.guide === 4 && s.step === 4, 'tryck på Spela startar hålet och guiden går till steg 4');
await playOut(); await home();
await bild('steg4');
// omstart mitt i guiden: fortsätter på steg 4 på startskärmen
await pg.reload(); await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 }); await pg.waitForTimeout(300);
await ev(() => { const G = window.__pp.G; while (G.modal) G.close(); });
s = await st();
ok(s.screen === 'home' && s.guide === 4, 'efter omstart fortsätter guiden på steg 4 (inte hål 1)');
await tapAnchor('map');
s = await st();
ok(s.screen === 'map' && s.guide === 5, 'tryck på kartan öppnar kartan och guiden går till steg 5');
await home();
await bild('steg5');
await tapAnchor('daily');
s = await st();
ok(s.screen === 'play' && s.guide === 6, 'tryck på Dagens hål startar dagens hål och guiden går till steg 6');
await playOut(); await home();
await bild('steg6');
await tapAnchor('gift');
s = await st();
ok(s.modal && s.guide === 0 && s.seen === 1, 'tryck på gåvan öppnar gåvan och guiden är klar');
await bild('klar');
// hoppa över: ny spelare som hoppar över på startskärmen
await ev(() => { localStorage.clear(); }); await pg.reload(); await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
await playOut(); await home();
await ev(() => window.__pp.G.guideSkip());
s = await st();
ok(s.guide === 0 && s.seen === 1, 'Hoppa över avslutar guiden');
ok(!errs.length, 'inga fel i konsolen' + (errs.length ? ': ' + errs.join(' | ') : ''));
await br.close(); srv.close?.();
console.log(fel ? `${fel} FEL` : 'ALLA GRÖNA');
process.exit(fel ? 1 : 0);
