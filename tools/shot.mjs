// Skärmbilder med Playwright: node tools/shot.mjs [sv|en] [bredd höjd dpr]
// Ny spelare → första hålet med guiden, sikta, sänka (botens slag), resultat, startskärmen med guiden, kartan,
// alla rutor, dagens hål med en väns spökboll. Servern och statistiken fångas (inget skickas på riktigt).
import { chromium } from 'playwright';
import { startServer } from './serve.mjs';
import { solve } from './bot.mjs';
import { HOLES } from '../js/holes.js';
const lang = process.argv[2] || 'sv', W = +(process.argv[3] || 393), H = +(process.argv[4] || 852), D = +(process.argv[5] || 3);
const DAG = '2026-12-14';
const PORT = 8981 + Math.floor(Math.random() * 500);
const srv = await startServer(PORT);
const br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: D });
const errs = [];
pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
pg.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
await pg.route('**/stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
// vännens spökboll på dagens hål: botens lösning
const { dailyHole } = await import('../js/daily.js');
const dh = dailyHole(DAG), dsol = solve(dh);
const spok = dsol.shots.map(([a, p]) => [Math.round(a * 1000), Math.round(p * 1000)].join(',')).join(';');
const vanner = { kod: '123456', vanner: [{ kod: '222333', namn: 'Mossy Fox', rang: 2, streak: 4, idag: { slag: dsol.strokes, par: dh.par, poang: 4, spok, t: Date.now() }, inne: true }, { kod: '444555', namn: 'Quiet Owl', rang: 0, streak: 0, idag: null, inne: false }] };
const liga = { vecka: '2026-W51', grupp: 1, slut: Date.now() + 4 * 864e5, plats: 3, rader: [{ kod: '1', namn: 'Lucky Hare', poang: 12, dagar: 3 }, { kod: '2', namn: 'Mossy Fox', poang: 10, dagar: 3 }, { kod: '123456', namn: 'Brave Wren', poang: 8, dagar: 2, jag: true }, { kod: '4', namn: 'Gentle Deer', poang: 4, dagar: 1 }] };
await pg.route('**/putteringpines.8bitcat.io/**', (r) => {
  const u = r.request().url();
  const body = u.includes('/liga') ? liga : u.includes('/reg') ? { kod: '123456' } : u.includes('/dag') ? { ok: true } : vanner;
  r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
});
await pg.goto(`http://127.0.0.1:${PORT}/?lang=${lang}&notch=1&testnotis=1&dag=${DAG}`);
await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
const n = { i: 0 };
const shot = async (name, wait = 350) => { await pg.waitForTimeout(wait); await pg.screenshot({ path: `${process.env.SHOTS_DIR || "shots"}/${lang}-${String(++n.i).padStart(2, '0')}-${name}.png` }); };
const ev = (f, a) => pg.evaluate(f, a);
const toPx = (lx, ly) => ev(([x, y]) => { const v = window.__pp.V, r = document.getElementById('game').getBoundingClientRect(); return [x * r.width / v.W, y * r.height / v.H]; }, [lx, ly]);
const tap = async (lx, ly) => { const p = await toPx(lx, ly); await pg.mouse.click(p[0], p[1]); await pg.waitForTimeout(150); };
const V = await ev(() => ({ ...window.__pp.V }));
// spelar ett hål med botens slag
async function playSolved(hole) {
  const sol = solve(hole);
  for (const [a, p] of sol.shots) {
    await ev(([a2, p2]) => window.__pp._shoot(a2, p2), [a, p]);
    await pg.waitForFunction(() => { const P = window.__pp._play(); return !P || !P.ball.moving || P.done; }, null, { timeout: 30000 });
    await pg.waitForTimeout(200);
  }
  return sol;
}
await shot('forsta-hal', 1800);
// siktet: håll fingret nere och dra bakåt
const c0 = await toPx(V.W / 2, V.H / 2), c1 = await toPx(V.W / 2 + 18, V.H / 2 + 52);
await pg.mouse.move(c0[0], c0[1]); await pg.mouse.down(); await pg.mouse.move(c1[0], c1[1], { steps: 6 });
await shot('sikta', 200);
await pg.mouse.move(c0[0], c0[1], { steps: 3 }); await pg.mouse.up();   // tillbaka till start = inget slag
await pg.waitForTimeout(300);
const s1 = await playSolved(HOLES[0]);
await shot('sankt', 400);
await pg.waitForFunction(() => window.__pp.G.modal, null, { timeout: 8000 });
await shot('resultat', 1200);
// notisrutan ligger i kön efter resultatet
await ev(() => { const G = window.__pp.G; G.close(); }); await shot('notis');
await ev(() => { const G = window.__pp.G; G.close(); G.leave(); });
await shot('start-guide-3');
await ev(() => window.__pp.G.guideNext(4)); await shot('start-guide-4');
await ev(() => window.__pp.G.guideNext(5)); await shot('start-guide-5');
await ev(() => window.__pp.G.guideNext(6)); await shot('start-guide-6');
await ev(() => window.__pp.G.guideNext(7)); await shot('start');
// ett hål längre in: hål 5 på Mossängen
await ev(() => { const q = window.__pp; q.playHole(q.HOLES.find((h) => h.id === 'm5')); }); await shot('hal-m5', 1800);
await ev(() => { const q = window.__pp; q.G.leave(); q.S.cones = 140; q.persist(); });
await ev(() => window.__pp.G.go('map')); await shot('karta');
for (const m of ['gift', 'shop', 'bod', 'clubs', 'friends', 'cup', 'settings', 'more', 'pause', 'daily', 'archive']) {
  await ev((k) => { const G = window.__pp.G; G.modal = k; G.mdata = k === 'shop' ? { mark: 'vaska' } : {}; }, m);
  await shot('ruta-' + m, m === 'friends' || m === 'cup' || m === 'more' ? 1200 : 250);
}
await ev(() => { const G = window.__pp.G; G.modal = 'area'; G.mdata = 'meadow'; }); await shot('ruta-del');
await ev(() => { const G = window.__pp.G; G.modal = 'reward'; G.mdata = { ball: 'guld', title: 'Guldboll', body: 'En ny boll för en veckas spel!' }; }); await shot('ruta-belonning');
await ev(() => { const G = window.__pp.G; G.modal = null; G.queue.length = 0; G.go('home'); });
// dagens hål mot vännens spökboll
await ev((s) => { const q = window.__pp; q.playDaily({ name: 'Mossy Fox', shots: s.split(';').map((x) => x.split(',').map(Number)) }); }, spok);
await shot('dagens', 1800);
await playSolved(dh);
await pg.waitForFunction(() => window.__pp.G.modal === 'result', null, { timeout: 8000 });
await shot('dagens-resultat', 1200);
console.log(`hål 1: ${s1.strokes} slag · dagens hål ${dh.n} par ${dh.par}, boten ${dsol.strokes}`);
console.log(errs.length ? 'FEL I KONSOLEN:\n' + [...new Set(errs)].join('\n') : 'inga konsolfel', `· ${n.i} bilder i ${process.env.SHOTS_DIR || "shots"}/`);
await br.close(); srv.close();
