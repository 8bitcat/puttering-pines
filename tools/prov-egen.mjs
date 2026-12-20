// Prov: bygg ett eget hål (s8). Kartan har kortet «Bygg ett eget hål», rutnätet målas med verktygen, «Pröva» spelar
// hålet, delning går först när hålet är sänkt, servern (låtsad) ger en kod, och en väns kod öppnar vännens hål.
// Egna hål ger inga kottar och rör inte parkens rekord.
//   node tools/prov-egen.mjs [bildmapp]
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { startServer } from './serve.mjs';
import { solve } from './bot.mjs';
const UT = process.argv[2];
if (UT) fs.mkdirSync(UT, { recursive: true });
let fel = 0;
const ok = (v, m) => { console.log((v ? '✓ ' : '✗ ') + m); if (!v) fel++; };
const PORT = 20000 + Math.floor(Math.random() * 20000), srv = await startServer(PORT), br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errs = [], anrop = [];
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const VAN = Array.from({ length: 26 }, (_, y) => {
  if (y < 2 || y > 23) return '#'.repeat(24);
  const r = ('###' + '.'.repeat(18) + '###').split('');
  if (y === 5) r[12] = 'O';
  if (y === 21) r[12] = 'S';
  if (y === 13) for (let x = 3; x < 12; x++) r[x] = 'L';
  if (y === 17) r[7] = 'm';
  return r.join('');
});
await pg.route('**/stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
await pg.route('**/putteringpines.8bitcat.io/**', (r) => {
  const u = new URL(r.request().url()); anrop.push({ vag: u.pathname, q: u.search, body: r.request().postDataJSON?.() ?? null });
  let body = { kod: '123456', vanner: [] };
  if (u.pathname === '/bana' && r.request().method() === 'POST') body = { ok: true, kod: '424242' };
  if (u.pathname === '/bana/anmal') body = { ok: true };
  if (u.pathname === '/bana' && r.request().method() === 'GET') body = { ok: true, kod: '654321', karta: VAN, slag: 2, namn: 'Amber Fox' };
  return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
});
await pg.addInitScript(() => { if (!localStorage.getItem('pines.save')) localStorage.setItem('pines.save', JSON.stringify({ v: 1, cones: 77, sessions: 5, days: ['2026-12-18', '2026-12-19'], seen: { guide: 1, byIntro: 1 }, holes: { m1: { best: 2, stars: 3 } }, bagUntil: 1 })); localStorage.setItem('pines.kod', '123456'); });
await pg.goto(`http://127.0.0.1:${PORT}/?lang=sv`);
await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
const q = (f, a) => pg.evaluate(f, a);
const f = 390 / (await q(() => window.__pp.V.W));
const klick = async (k) => { const a = await q((k) => window.__pp.G.anchor?.[k], k); if (a) await pg.mouse.click((a.x + a.w / 2) * f, (a.y + a.h / 2) * f); await pg.waitForTimeout(120); return !!a; };
const bild = async (n) => { if (UT) await pg.screenshot({ path: path.join(UT, n) }); };
const fore = await q(() => JSON.stringify({ c: window.__pp.S.cones, h: window.__pp.S.holes }));

// kartan: kortet sist
await q(() => { const G = window.__pp.G; while (G.modal) G.close(); G.go('map'); });
await pg.mouse.move(195, 700); await pg.mouse.down(); for (let i = 0; i < 24; i++) { await pg.mouse.move(195, 700 - i * 30); await pg.waitForTimeout(16); } await pg.mouse.up();
await pg.waitForTimeout(1200);
await bild('egen-1-karta.png');
ok(await klick('egenBygg'), 'kartan har kortet «Bygg ett eget hål» med knappen Bygg');
ok(await q(() => window.__pp.G.modal === 'egen'), 'Bygg öppnar rutnätet');
// måla en rad räcken genom att dra
ok(await klick('verktyg_L'), 'verktyget Räcke väljs');
const nat = await q(() => window.__pp.G.anchor.egenNat);
await pg.mouse.move((nat.x + nat.s * 2.5) * f, (nat.y + nat.s * 11.5) * f); await pg.mouse.down();
for (let i = 3; i <= 12; i++) { await pg.mouse.move((nat.x + nat.s * (i + 0.5)) * f, (nat.y + nat.s * 11.5) * f); await pg.waitForTimeout(40); }
await pg.mouse.up(); await pg.waitForTimeout(100);
const rad = await q(() => window.__pp.S.egen.karta[2 + 11]);
ok((rad.match(/L/g) || []).length >= 9, `att dra över rutnätet målar räcken (${rad})`);
await klick('verktyg_m'); await pg.mouse.click((nat.x + nat.s * 14.5) * f, (nat.y + nat.s * 8.5) * f); await pg.waitForTimeout(120);
ok(await q(() => window.__pp.S.egen.karta[2 + 8][3 + 14] === 'm'), 'ett tryck lägger en svamp');
await pg.waitForTimeout(300);
await bild('egen-2-rutnat.png');
// dela före provet: nekas
await klick('egenDela');
ok(!anrop.some((a) => a.vag === '/bana'), 'Dela före provrundan skickar ingenting');
// pröva: spela med botens slag
await klick('egenProva');
await pg.waitForTimeout(900);
const P0 = await q(() => { const P = window.__pp._play(); return { id: P.hole.id, club: P.club, chal: P.chal }; });
ok(P0.id === 'egen' && P0.club === 'putter' && !P0.chal, 'Pröva startar hålet med Gamla puttern och utan utmaningar');
await bild('egen-3-prova.png');
const karta = await q(() => window.__pp.S.egen.karta);
const sol = solve({ id: 'egen', area: 'meadow', n: 1, par: 3, name: ['x', 'x'], map: karta }).shots;
for (const [a, p] of sol) { await pg.waitForFunction(() => !window.__pp._play()?.ball.moving, null, { timeout: 30000 }); await q(([a2, p2]) => window.__pp._shoot(a2, p2), [a, p]); }
await pg.waitForFunction(() => window.__pp.G.modal === 'egenKlar', null, { timeout: 20000 });
await pg.waitForTimeout(400);
await bild('egen-4-klar.png');
const prov = await q(() => ({ ok: window.__pp.G.mdata.ok, provad: !!window.__pp.S.egen.provad, slag: window.__pp.S.egen.slag }));
ok(prov.ok && prov.provad && prov.slag === sol.length, `provrundan sänkt på ${prov.slag} slag: hålet kan delas`);
// dela
await q(() => { const G = window.__pp.G; G.close(); G.leave(); G.show('egen'); });
await pg.waitForTimeout(300);
await klick('egenDela'); await pg.waitForTimeout(500);
const post = anrop.find((a) => a.vag === '/bana' && a.body);
ok(post && post.body.karta.length === 26 && post.body.slag === sol.length && (await q(() => window.__pp.S.egen.kod)) === '424242', 'Dela skickar kartan och slagen och får koden 424242');
await bild('egen-5-delat.png');
// en väns kod
await q(() => { const G = window.__pp.G; while (G.modal) G.close(); G.show('egenKod'); });
await pg.waitForTimeout(300);
for (const d of '654321') await klick('egenKod_' + d);
await bild('egen-6-kod.png');
await klick('egenKod_OK'); await pg.waitForTimeout(1200);
const P1 = await q(() => { const P = window.__pp._play(); return { id: P.hole.id, namn: P.hole.name[1], par: P.hole.par }; });
ok(anrop.some((a) => a.vag === '/bana' && a.q === '?kod=654321') && P1.namn === 'Amber Fox hål' && P1.par === 3, `koden 654321 öppnar ${P1.namn} (par ${P1.par})`);
await bild('egen-7-van.png');
const sol2 = solve({ id: 'egen', area: 'meadow', n: 1, par: 3, name: ['x', 'x'], map: VAN }).shots;
for (const [a, p] of sol2) { await pg.waitForFunction(() => !window.__pp._play()?.ball.moving, null, { timeout: 30000 }); await q(([a2, p2]) => window.__pp._shoot(a2, p2), [a, p]); }
await pg.waitForFunction(() => window.__pp.G.modal === 'egenKlar', null, { timeout: 20000 });
await pg.waitForTimeout(400);
await bild('egen-8-van-klar.png');
ok(await q(() => window.__pp.G.mdata.namn === 'Amber Fox'), 'resultatet jämför med vännen');
ok(await klick('egenAnmal'), 'knappen «Anmäl hålet» finns på vännens hål');
await pg.waitForTimeout(500);
ok(anrop.some((a) => a.vag === '/bana/anmal' && a.body?.kod === '654321') && !(await q(() => window.__pp.G.modal)), 'Anmäl skickar koden till servern och stänger rutan');
ok(await q((f0) => JSON.stringify({ c: window.__pp.S.cones, h: window.__pp.S.holes }) === f0, fore), 'egna hål ger inga kottar och rör inte parkens rekord');
ok(!errs.length, 'inga fel' + (errs.length ? ': ' + errs.join(' | ') : ''));
await br.close(); srv.close?.();
console.log(fel ? `${fel} FEL` : 'ALLA GRÖNA');
process.exit(fel ? 1 : 0);
