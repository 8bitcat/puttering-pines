// Prov: Lyktbollarna (p6). Butiken har raden «Lyktbollarna», bodens låsta lyktbollar leder till butiken, låtsasköpet
// (?testkop=1) ger 4 bollar + spåret Lyktsken och väljer dem, och i gruvan lyser bollen (fler ljusa bildpunkter runt
// bollen än med den vita bollen). Bilder: butiken, boden, gruvan med och utan lykta.
//   node tools/prov-lykta.mjs [bildmapp] [sv|en]
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { startServer } from './serve.mjs';
import { solve } from './bot.mjs';
import { HOLES } from '../js/holes.js';
const UT = process.argv[2], LANG = process.argv[3] || 'sv';
if (UT) fs.mkdirSync(UT, { recursive: true });
let fel = 0;
const ok = (v, m) => { console.log((v ? '✓ ' : '✗ ') + m); if (!v) fel++; };
const PORT = 20000 + Math.floor(Math.random() * 20000), srv = await startServer(PORT), br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errs = [], sant = [];
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await pg.route('**/stats.8bitcat.io/**', (r) => { sant.push(r.request().postData() || ''); r.fulfill({ status: 204, body: '' }); });
await pg.route('**/putteringpines.8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"kod":"123456","vanner":[],"rader":[]}' }));
const holes = {}; for (const h of HOLES.filter((x) => x.area === 'meadow' || x.area === 'brook')) holes[h.id] = { best: h.par, stars: 2 };
await pg.addInitScript((holes) => {
  Object.defineProperty(navigator, 'webdriver', { get: () => false });
  if (!localStorage.getItem('pines.save')) localStorage.setItem('pines.save', JSON.stringify({ v: 1, cones: 90, sessions: 6, days: ['2026-12-17', '2026-12-18', '2026-12-19'], seen: { guide: 1, byIntro: 1 }, holes, repaired: { brook: 1, mine: 1 }, bagUntil: 1 }));
}, holes);
await pg.goto(`http://127.0.0.1:${PORT}/?lang=${LANG}&testkop=1&stats8=1`);
await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
const q = (f, a) => pg.evaluate(f, a);
const bild = async (n) => { if (UT) await pg.screenshot({ path: path.join(UT, `${LANG}-${n}`) }); };
const stang = () => q(() => { const G = window.__pp.G; G.queue && (G.queue.length = 0); while (G.modal) G.close(); });
await stang();
// ljusa bildpunkter i en ruta runt bollen (skärmens koordinater)
async function ljus() {
  return q(() => {
    const P = window.__pp._play(), cv = document.querySelector('canvas'), k = cv.getContext('2d');
    const r = cv.getBoundingClientRect(), f = cv.width / r.width, sc = r.width / window.__pp.V.W;
    const a = P.scr, X = a.x * sc * f, Y = a.y * sc * f;
    const R = Math.round(30 * f), d = k.getImageData(Math.round(X - R), Math.round(Y - R), 2 * R, 2 * R).data;
    let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
    return { s: Math.round(s / (d.length / 4)), har: !!a };
  });
}
// butiken
await q(() => { window.__pp.G.show('shop', {}); });
await pg.waitForTimeout(500);
await bild('lykta-1-butik.png');
ok(await q(() => window.__pp.G.modal === 'shop'), 'butiken öppnas');
// boden: lyktbollarna låsta, tryck leder till butiken med märket lykta
await stang(); await q(() => window.__pp.G.show('bod', { tab: 'balls' }));
await pg.waitForTimeout(300);
await pg.mouse.move(195, 600); await pg.mouse.down(); for (let i = 0; i < 20; i++) { await pg.mouse.move(195, 600 - i * 20); await pg.waitForTimeout(16); } await pg.mouse.up();
await pg.waitForTimeout(800);
await bild('lykta-2-bod.png');
ok(await q(() => !window.__pp.S.owned.lyktgul && window.__pp.S.ball !== 'lyktgul'), 'lyktbollarna ägs inte före köpet');
// gruvan med den vita bollen
const g1 = HOLES.find((h) => h.id === 'g1');
await stang(); await q(() => { const p = window.__pp; p.playHole(p.HOLES.find((h) => h.id === 'g1')); });
await pg.waitForTimeout(2500);
const fore = await ljus();
await bild('lykta-3-gruva-vit.png');
await q(() => window.__pp.G.leave?.());
// köp
await stang();
const r = await q(async () => { const m = await import('/js/shop.js'); return m.buy('lykta'); });
ok(r === 'ok', 'låtsasköpet av Lyktbollarna går igenom');
const st = await q(() => { const p = window.__pp; return { ball: p.S.ball, trail: p.S.trail, own: ['lyktgul', 'lysmask', 'manljus', 'rosen', 'lyktsken'].every((k) => JSON.parse(localStorage.getItem('pines.kop') || '{}').own?.lykta) }; });
ok(st.ball === 'lyktgul' && st.trail === 'lyktsken' && st.own, `köpet väljer Lyktbollen och Lyktsken (${st.ball}, ${st.trail})`);
await stang(); await q(() => window.__pp.G.show('bod', { tab: 'balls' }));
await pg.mouse.move(195, 600); await pg.mouse.down(); for (let i = 0; i < 20; i++) { await pg.mouse.move(195, 600 - i * 20); await pg.waitForTimeout(16); } await pg.mouse.up();
await pg.waitForTimeout(800);
await bild('lykta-4-bod-agd.png');
// gruvan med lyktbollen
await stang(); await q(() => { const p = window.__pp; p.playHole(p.HOLES.find((h) => h.id === 'g1')); });
await pg.waitForTimeout(2500);
const efter = await ljus();
await bild('lykta-5-gruva-lykta.png');
ok(efter.s > fore.s + 15, `bollen lyser i gruvan (ljushet runt bollen ${fore.s} → ${efter.s})`);
// ett slag så spåret syns
const sol = solve(g1).shots;
await q(([a, p]) => window.__pp._shoot(a, p), sol[0]);
await pg.waitForTimeout(700);
await bild('lykta-6-spar.png');
await pg.waitForFunction(() => !window.__pp._play()?.ball.moving, null, { timeout: 30000 });
await q(() => window.stats8?.flush?.()); await pg.waitForTimeout(800);
await pg.reload(); await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 }); await pg.waitForTimeout(1500);
ok(sant.join(' ').includes('kop_lykta'), 'händelsen kop_lykta skickas');
ok(await q(() => window.__pp.S.ball === 'lyktgul'), 'köpet finns kvar efter omstart');
ok(!errs.length, 'inga fel' + (errs.length ? ': ' + errs.join(' | ') : ''));
await br.close(); srv.close?.();
console.log(fel ? `${fel} FEL` : 'ALLA GRÖNA');
process.exit(fel ? 1 : 0);
