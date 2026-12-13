// Skärmbilder med Playwright: node tools/shot.mjs [sv|en] [bredd höjd dpr]
// Går igenom start (ny spelare → fall 1), scen, förhör, tavla, anklagelse, resultat, start, karta, kontor och rutorna.
import { chromium } from 'playwright';
import { startServer } from './serve.mjs';
const lang = process.argv[2] || 'sv', W = +(process.argv[3] || 393), H = +(process.argv[4] || 852), D = +(process.argv[5] || 3);
const PORT = 8981 + Math.floor(Math.random() * 500);
const srv = await startServer(PORT);
const br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: D });
const errs = [];
pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
pg.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
await pg.route('**/stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
await pg.route('**/putteringpines.8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"kod":"123456","vanner":[{"kod":"222333","namn":"Brass Owl","rang":1,"streak":4,"idag":{"stjarnor":3,"tips":0,"ledtradar":5},"inne":true},{"kod":"444555","namn":"Inky Fox","rang":0,"streak":0,"idag":null,"inne":false}]}' }));
await pg.goto(`http://127.0.0.1:${PORT}/?lang=${lang}&notch=1&dag=2026-12-14`);
await pg.waitForFunction(() => window.__qm?.ready, null, { timeout: 20000 });
const n = { i: 0 };
const shot = async (name) => { await pg.waitForTimeout(350); await pg.screenshot({ path: `shots/${lang}-${String(++n.i).padStart(2, '0')}-${name}.png` }); };
const tap = async (lx, ly) => { const p = await pg.evaluate(([x, y]) => { const v = window.__qm.V, r = document.getElementById('game').getBoundingClientRect(); return [x * r.width / v.W, y * r.height / v.H]; }, [lx, ly]); await pg.mouse.click(p[0], p[1]); await pg.waitForTimeout(120); };
const ev = (f, a) => pg.evaluate(f, a);
const skipTalk = async () => { for (let i = 0; i < 30; i++) { await tap(100, 200); } };
await shot('intro');
await skipTalk();
await shot('scen');
// hitta alla ledtrådar genom att låtsas undersöka (via sparläget) och visa scenen
await ev(() => { const q = window.__qm, cs = q.currentCase(); q.S.cur.found = Object.keys(cs.clues).slice(0, 3); q.S.cur.seen = cs.objects.slice(0, 3).map((o) => o.at); });
await shot('scen-3');
const V = await ev(() => ({ ...window.__qm.V }));
const tabY = V.H - V.bot - 15, tw = V.cw / 4;
await ev(() => { const q = window.__qm, cs = q.currentCase(); q.S.cur.found = Object.keys(cs.clues); });
await tap(V.cx + tw * 1.5, tabY); await shot('forhor');
await tap(V.cx + tw * 2.5, tabY); await shot('tavla');
await ev(() => { const q = window.__qm, cs = q.currentCase(); q.S.cur.links = { prints: { bertil: 0, corvin: 1 }, hook: { ada: 0 }, mint: { corvin: 1 } }; q.S.known.bertil = { boots: 1 }; });
await shot('tavla-tradar');
await tap(V.cx + tw * 3.5, tabY); await shot('anklaga');
await ev(async () => { const m = await import('./js/play.js'); m._play.finish(); });
await pg.waitForTimeout(1500); await shot('resultat');
await ev(() => { window.__qm.G.go('home'); });
await shot('start');
for (const m of ['gift', 'shop', 'friends', 'settings', 'more', 'folk', 'archive', 'notis', 'lupp', 'daily']) { await ev((k) => { const G = window.__qm.G; G.modal = k; G.mdata = {}; }, m); await pg.waitForTimeout(m === 'friends' || m === 'more' ? 900 : 100); await shot('ruta-' + m); }
await ev(() => { const G = window.__qm.G; G.modal = 'district'; G.mdata = 'lantern'; }); await shot('ruta-district');
await ev(() => { const G = window.__qm.G; G.modal = 'rankup'; G.mdata = 1; }); await shot('ruta-rang');
await ev(() => { const G = window.__qm.G; G.modal = null; G.go('map'); }); await shot('karta');
await ev(() => { window.__qm.G.go('office'); }); await shot('kontor');
await ev(() => { window.__qm.G.go('home'); window.__qm.resumeOrDaily(); }); await pg.waitForTimeout(300); await skipTalk(); await shot('dagsfall');
console.log(errs.length ? 'FEL I KONSOLEN:\n' + [...new Set(errs)].join('\n') : 'inga konsolfel', `· ${n.i} bilder i shots/`);
await br.close(); srv.close();
