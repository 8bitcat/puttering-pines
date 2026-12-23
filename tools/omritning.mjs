// Före- och efterbilder till omritningen: node tools/omritning.mjs <fore|efter> [filter]
// Alla skärmar och scener i 390×844 → tools/out/omritning/<scen>-<fore|efter>.png. Fyra sidor parallellt (~30 s).
import { chromium } from 'playwright';
import fs from 'fs';
import { startServer } from './serve.mjs';
const oppna = async () => { try { return await chromium.connect(fs.readFileSync('tools/out/ws.txt', 'utf8'), { timeout: 3000 }); } catch { return chromium.launch(); } };
const suf = process.argv[2] || 'efter', filt = process.argv[3] ? new RegExp(process.argv[3]) : null, D = +(process.env.DPR || 3);
const DIR = process.env.UT || 'tools/out/omritning'; fs.mkdirSync(DIR, { recursive: true });
const PORT = 9100 + Math.floor(Math.random() * 500), srv = await startServer(PORT), br = await oppna();
const liga = { vecka: '2026-W51', grupp: 1, slut: Date.now() + 4 * 864e5, plats: 3, rader: [{ kod: '1', namn: 'Lucky Hare', poang: 12, dagar: 3 }, { kod: '2', namn: 'Mossy Fox', poang: 10, dagar: 3 }, { kod: '123456', namn: 'Brave Wren', poang: 8, dagar: 2, jag: true }, { kod: '4', namn: 'Gentle Deer', poang: 4, dagar: 1 }] };
const vanner = { kod: '123456', vanner: [{ kod: '222333', namn: 'Mossy Fox', rang: 2, streak: 4, idag: { slag: 2, par: 3, poang: 4, spok: '', t: Date.now() }, inne: true }, { kod: '444555', namn: 'Quiet Owl', rang: 0, streak: 0, idag: null, inne: false }] };
const rich = `(() => { const { S, HOLES, persist, G } = window.__pp; for (const h of HOLES) S.holes[h.id] = { best: h.par, stars: 1 + h.n % 3, shots: '' }; for (const a of ['meadow','brook','mine','ruins','marsh','peak']) S.repaired[a] = true; S.cones = 640; S.seen.guide = 1; S.seen.byIntro = 1; G.guide = 0; persist(); })()`;
const S = [];
const hal = (id, namn = 'hal-' + id) => S.push([namn, `(() => { const q = window.__pp; q.G.modal = null; q.G.queue.length = 0; q.G.guide = 0; q.playHole(q.HOLES.find((h) => h.id === '${id}')); })()`, 1500]);
for (const id of ['m1', 'm4', 'm5', 'm8', 'b1', 'b4', 'b7', 'g1', 'g5', 'g8', 'r1', 'r5', 'r9', 'd1', 'd5', 'd8', 't1', 't4', 't9']) hal(id);
const hem = `(() => { const G = window.__pp.G; if (G.screen === 'play') G.leave(); G.modal = null; G.queue.length = 0; G.guide = 0; G.go('home'); })()`;
S.push(['start', hem, 900]);
S.push(['start-by', `${rich}; ${hem}; (() => { const { S } = window.__pp; S.by = Object.fromEntries(['lykta','bank','rabatt','ved','ring','brunn','svamphus','land','stubbhus','ekollon','torn'].map((k) => [k, 1])); })()`, 900]);
S.push(['karta', `${hem}; window.__pp.G.go('map')`, 700], ['karta-oppen', `${rich}; ${hem}; window.__pp.G.go('map')`, 700], ['karta-oppen-2', `${rich}; ${hem}; window.__pp.G.go('map')`, 500, 420]);
for (const m of ['gift', 'shop', 'bod', 'clubs', 'friends', 'cup', 'settings', 'more', 'daily', 'archive', 'party', 'by', 'egen', 'egenKod', 'notis']) S.push(['ruta-' + m, `${hem}; (() => { const G = window.__pp.G; G.modal = '${m}'; G.mdata = {}; })()`, ['friends', 'cup', 'more'].includes(m) ? 1300 : 500]);
S.push(['ruta-hal', `${hem}; (() => { const G = window.__pp.G; G.modal = 'area'; G.mdata = 'meadow'; })()`, 500]);
S.push(['ruta-beloning', `${hem}; (() => { const G = window.__pp.G; G.modal = 'reward'; G.mdata = { ball: 'guld', title: 'Golden Ball', body: 'A new ball for a week of play!' }; })()`, 500]);
S.push(['ruta-resultat', `(() => { const q = window.__pp; q.G.modal = null; q.playHole(q.HOLES[0]); q.G.modal = 'result'; q.G.mdata = { title: ['Birdie!', 'Birdie!'], strokes: 1, par: 2, stars: 3, cones: 15, note: 'New personal best!', t0: q.G.t, hole: q.HOLES[0], next: q.HOLES[1] }; })()`, 1900]);
S.push(['ruta-paus', `(() => { const q = window.__pp; q.G.modal = null; q.playHole(q.HOLES[0]); q.G.modal = 'pause'; q.G.mdata = {}; })()`, 600]);
S.push(['dagens', `(() => { const q = window.__pp; q.G.modal = null; q.G.queue.length = 0; q.G.guide = 0; q.playDaily(); })()`, 1500]);
const jobb = S.filter(([n]) => !filt || filt.test(n)), errs = new Set(); let i = 0, klara = 0;
async function arbetare() {
  const pg = await br.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: D });
  pg.on('console', (m) => { if (m.type() === 'error') errs.add(m.text()); }); pg.on('pageerror', (e) => errs.add('PAGEERROR ' + e.stack));
  await pg.route('**/stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
  await pg.route('**/putteringpines.8bitcat.io/**', (r) => { const u = r.request().url(); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(u.includes('/liga') ? liga : u.includes('/reg') ? { kod: '123456' } : vanner) }); });
  while (i < jobb.length) {
    const [namn, js, vanta, dra] = jobb[i++];
    await pg.goto(`http://127.0.0.1:${PORT}/?lang=${process.env.SPRAK || 'en'}&notch=1&testnotis=1&dag=${process.env.DAG || '2026-12-14'}`);
    await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
    try { await pg.evaluate(js); await pg.waitForTimeout(vanta); if (dra) { await pg.mouse.move(195, 700); await pg.mouse.down(); await pg.mouse.move(195, 700 - dra, { steps: 8 }); await pg.waitForTimeout(150); await pg.mouse.up(); await pg.waitForTimeout(500); } await pg.screenshot({ path: `${DIR}/${namn}-${suf}.png` }); klara++; } catch (e) { errs.add(namn + ': ' + e.message); }
  }
}
const t0 = Date.now();
await Promise.all(Array.from({ length: 4 }, arbetare));
console.log(`${klara}/${jobb.length} bilder på ${Math.round((Date.now() - t0) / 1000)} s`, errs.size ? '\nFEL:\n' + [...errs].join('\n') : '· inga konsolfel');
process.exit(0);   // Playwright stänger sin egen webbläsare; en delad står kvar
