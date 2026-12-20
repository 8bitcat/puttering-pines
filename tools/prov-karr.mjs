// Prov: Dimkärret och Grantoppen (s7). Fysik utan webbläsare: vassen bromsar, vinden knuffar och bollen stannar ändå,
// samma slag ger samma rullning. I spelet: kartan visar delarna, lagningen ger bollen, hålen ritas med dimma och vind
// utan fel, och «Undvik vassen» finns på vasshålen.
//   node tools/prov-karr.mjs [bildmapp]
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { startServer } from './serve.mjs';
import { HOLES } from '../js/holes.js';
import { compile, newBall, runShot } from '../js/golf.js';
const UT = process.argv[2];
if (UT) fs.mkdirSync(UT, { recursive: true });
let fel = 0;
const ok = (v, m) => { console.log((v ? '✓ ' : '✗ ') + m); if (!v) fel++; };

// ---- fysiken
const bana = (rad, extra = {}) => ({ id: 'x1', area: 'meadow', n: 1, par: 3, name: ['x', 'x'], ...extra, map: ['########################', ...Array(14).fill(rad), '#....S...............O.#', '########################'] });
const rulla = (h, a, p) => { const C = compile(h), b = newBall(C); runShot(C, b, a, p); return { b, C }; };
const vRad = '#....S..kkkkkkkkkkkk.O.#';
const hk = { id: 'x2', area: 'marsh', n: 1, par: 3, name: ['x', 'x'], map: ['########################', ...Array(14).fill('#......................#'), vRad, '########################'] };
const vg = rulla(bana('#......................#'), 0, 0.4).b, vk = rulla(hk, 0, 0.4).b;
ok(vk.x < vg.x - 20 && !vk.moving, `vassen bromsar: ${Math.round(vg.x - 44)} px på gräs, ${Math.round(vk.x - 44)} px genom vass`);
const vind = bana('#......................#', { wind: { a: 0, s: 40 } });
const rak = rulla(bana('#......................#'), -Math.PI / 2, 0.45).b, blast = rulla(vind, -Math.PI / 2, 0.45).b;
ok(blast.x > rak.x + 6 && !blast.moving, `vinden (åt höger, 40) knuffar ett slag rakt uppåt ${Math.round(blast.x - rak.x)} px åt höger, och bollen stannar`);
const v2 = rulla(vind, -Math.PI / 2, 0.45).b;
ok(v2.x === blast.x && v2.y === blast.y, 'samma slag i vinden ger exakt samma läge (spökbollen och boten stämmer)');
const nya = HOLES.filter((h) => h.area === 'marsh' || h.area === 'peak');
ok(nya.length === 18 && nya.filter((h) => h.area === 'peak').every((h) => h.wind) && nya.filter((h) => h.area === 'marsh').some((h) => h.fog), `18 nya hål (${nya.map((h) => h.id).join(' ')}), vind på alla 9 topphål, dimma i kärret`);

// ---- i spelet
const PORT = 20000 + Math.floor(Math.random() * 20000), srv = await startServer(PORT), br = await chromium.launch();
const alla = Object.fromEntries(HOLES.filter((h) => ['meadow', 'brook', 'mine', 'ruins'].includes(h.area)).map((h) => [h.id, { best: h.par, stars: 2 }]));
const pg = await br.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errs = [];
pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await pg.route('**/stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
await pg.route('**/putteringpines.8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"kod":"123456","vanner":[]}' }));
await pg.addInitScript((s) => { if (!localStorage.getItem('pines.save')) localStorage.setItem('pines.save', s); }, JSON.stringify({ v: 1, cones: 500, sessions: 5, days: ['2026-12-18', '2026-12-19'], seen: { guide: 1, byIntro: 1 }, repaired: { meadow: true, brook: true, mine: true, ruins: true }, holes: alla, bagUntil: 1 }));
await pg.goto(`http://127.0.0.1:${PORT}/?lang=sv`);
await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
const q = (f, a) => pg.evaluate(f, a);
await q(() => { const G = window.__pp.G; while (G.modal) G.close(); G.go('map'); });
await pg.waitForTimeout(800);
const st = await q(async () => { const s = await import('/js/state.js'); return { marsh: s.areaState('marsh'), peak: s.areaState('peak'), goal: s.nextGoal() }; });
ok(st.marsh === 'repair' && st.peak === 'locked' && st.goal.kind === 'repair' && st.goal.area === 'marsh' && st.goal.cost === 420, `kartan: Dimkärret går att laga (420), Grantoppen låst (${JSON.stringify(st.goal)})`);
const lag = await q(async () => { const s = await import('/js/state.js'); const gift = s.repairArea('marsh'); return { gift, owned: window.__pp.S.owned.dimma, cones: window.__pp.S.cones, open: s.areaOpen('marsh') }; });
ok(lag.gift?.ball === 'dimma' && lag.owned && lag.cones === 80 && lag.open, 'lagningen: 500 → 80 kottar, Dimkärret öppet och Dimbollen i väskan');
// hålen: varje nytt hål öppnas och ritas utan fel
for (const id of ['d1', 'd5', 'd9', 't1', 't7', 't9']) {
  await q((id) => { const a = window.__pp; a.G.modal = null; a.G.queue.length = 0; a.playHole(a.HOLES.find((x) => x.id === id)); }, id);
  await pg.waitForTimeout(1700);
  if (UT) await pg.screenshot({ path: path.join(UT, `spel-${id}.png`) });
  const p = await q(() => { const P = window.__pp._play(); return { id: P.hole.id, wind: !!P.C.wind, fog: !!P.C.fog, chal: P.chal?.map((c) => c.txt) }; });
  ok(p.id === id && (id[0] === 't' ? p.wind : true), `${id} öppnas${p.wind ? ' med vind' : ''}${p.fog ? ' med dimma' : ''}: ${p.chal?.join(' · ')}`);
}
const d1 = await q(async () => { const u = await import('/js/utmaning.js'), g2 = await import('/js/golf.js'); return u.challenges(g2.compile(window.__pp.HOLES.find((x) => x.id === 'd2'))).map((c) => c.k); });
ok(d1.includes('reed'), 'vasshålen har utmaningen «Undvik vassen»');
ok(!errs.length, 'inga fel' + (errs.length ? ': ' + errs.join(' | ') : ''));
await br.close(); srv.close?.();
console.log(fel ? `${fel} FEL` : 'ALLA GRÖNA');
process.exit(fel ? 1 : 0);
