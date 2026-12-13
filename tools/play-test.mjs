// Spelar igenom fall med riktiga tryck (Playwright): scenen, tavlan, anklagelsen, resultatet.
//   node tools/play-test.mjs            alla handgjorda fall + 5 dagsfall
//   node tools/play-test.mjs l3 h2      bara de fallen
// Trycker på spelets egna tryckytor (window.__qm.hits) – hittar alltså saker som inte går att nå med fingret.
import { chromium } from 'playwright';
import { startServer } from './serve.mjs';
const bara = process.argv.slice(2);
const PORT = 9500 + Math.floor(Math.random() * 400);
const srv = await startServer(PORT);
const br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1 });
const errs = [];
pg.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
pg.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
await pg.route('**/stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
await pg.route('**/putteringpines.8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"kod":"123456","vanner":[]}' }));
await pg.addInitScript(() => { window.__prov = true; });
await pg.goto(`http://127.0.0.1:${PORT}/?lang=en&notch=1&allt=1`);
await pg.waitForFunction(() => window.__qm?.ready, null, { timeout: 20000 });
const ev = (f, a) => pg.evaluate(f, a);
const tap = async (lx, ly) => { const p = await ev(([x, y]) => { const v = window.__qm.V, r = document.getElementById('game').getBoundingClientRect(); return [x * r.width / v.W, y * r.height / v.H]; }, [lx, ly]); await pg.mouse.click(p[0], p[1]); await pg.waitForTimeout(70); };
const mid = (h) => [h.x + h.w / 2, h.y + h.h / 2];
const hits = async () => { await pg.waitForTimeout(60); return ev(() => window.__qm.hits || []); };
const skip = async () => { for (let i = 0; i < 80; i++) { if (!(await ev(() => window.__qm.talking()))) { await pg.waitForTimeout(60); if (!(await ev(() => window.__qm.talking()))) return; } await tap(100, 300); } throw new Error('dialogen tar aldrig slut'); };
const closeModals = async () => { for (let i = 0; i < 6; i++) { if (!(await ev(() => window.__qm.G.modal))) return; await ev(() => window.__qm.G.close()); await pg.waitForTimeout(80); } };

async function playCase(id, dag) {
  await closeModals();
  const info = await ev(([id, dag]) => {
    const q = window.__qm; q.S.cur = null;
    const cs = dag ? q.dailyCase(dag) : [...q.CASES.lantern, ...q.CASES.harbor].find((c) => c.id === id);
    if (!dag) delete q.S.solved[cs.id]; else delete q.S.daily[dag];
    q.openCase(cs);
    return { id: cs.id, clues: Object.keys(cs.clues), suspects: cs.suspects.map((s) => s.who), culprit: cs.culprit, fit: Object.fromEntries(Object.keys(cs.clues).map((k) => [k, cs.suspects.map((s) => q.fits(cs, k, s.who))])) };
  }, [id, dag]);
  await skip();
  const V = await ev(() => ({ ...window.__qm.V }));
  const tabY = V.H - V.bot - 15, tw = V.cw / 4, tab = (i) => tap(V.cx + tw * (i + 0.5), tabY);
  // 1. scenen: tryck på alla ytor i scenbilden tills alla ledtrådar är hittade
  await tab(0);
  let hs = (await hits()).filter((h) => h.y >= V.top + 24 && h.y + h.h <= V.top + 26 + 140 && h.w < 200);
  for (const h of hs) { await tap(...mid(h)); await skip(); }
  let st = await ev(() => ({ ...window.__qm.S.cur }));
  if (st.found.length !== info.clues.length) {
    // en yta kan ligga under en annan: prova hörnen också
    for (const h of hs) for (const [fx, fy] of [[0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]]) { await tap(h.x + h.w * fx, h.y + h.h * fy); await skip(); }
    st = await ev(() => ({ ...window.__qm.S.cur }));
  }
  if (st.found.length !== info.clues.length) throw new Error(`scenen: hittade ${st.found.length}/${info.clues.length} ledtrådar (saknar ${info.clues.filter((c) => !st.found.includes(c))})`);
  // 2. förhör: visa första ledtråden för var och en
  await tab(1);
  for (let i = 0; i < 3; i++) {
    hs = await hits();
    const cards = hs.filter((h) => h.h === 74).sort((a, b) => a.x - b.x);
    if (cards.length !== 3) throw new Error('förhör: hittar inte tre kort');
    await tap(...mid(cards[i]));
    const cl = (await hits()).filter((h) => h.w === 28 && h.h === 28).sort((a, b) => a.x - b.x);
    if (cl.length !== info.clues.length) throw new Error(`förhör: ${cl.length} ledtrådsknappar, väntade ${info.clues.length}`);
    await tap(...mid(cl[i % cl.length])); await skip();
  }
  // 3. tavlan: alla trådar som passar eller motsäger
  await tab(2);
  const found = (await ev(() => window.__qm.S.cur.found.slice()));
  for (const [ci, cid] of found.entries()) for (let si = 0; si < 3; si++) {
    if (info.fit[cid][si] == null) continue;
    await tab(0); await tab(2);   // byt flik: nollställer valet på tavlan
    hs = await hits();
    const cards = hs.filter((h) => h.w === 28 && h.h === 32).sort((a, b) => a.x - b.x), photos = hs.filter((h) => h.w === 54 && h.h === 66).sort((a, b) => a.x - b.x);
    if (cards.length !== found.length || photos.length !== 3) throw new Error(`tavlan: ${cards.length} kort, ${photos.length} foton`);
    await tap(...mid(cards[ci])); await tap(...mid(photos[si])); await skip();
    await closeModals();
  }
  const links = await ev(() => window.__qm.S.cur.links);
  for (const cid of found) for (let si = 0; si < 3; si++) { const f = info.fit[cid][si]; if (f != null && links[cid]?.[info.suspects[si]] !== f) throw new Error(`tavlan: tråden ${cid}→${info.suspects[si]} blev ${links[cid]?.[info.suspects[si]]}, väntade ${f}`); }
  // 4. anklaga: den skyldige + två ledtrådar som passar
  await tab(3);
  hs = await hits();
  const sc = hs.filter((h) => h.h === 74).sort((a, b) => a.x - b.x);
  const ci = info.suspects.indexOf(info.culprit);
  await tap(...mid(sc[ci]));
  const good = found.map((c, i) => [c, i]).filter(([c]) => info.fit[c][ci] === 1).slice(0, 2);
  if (good.length < 2) throw new Error('anklaga: färre än två ledtrådar passar');
  for (const [, i] of good) { const cl = (await hits()).filter((h) => h.w === 28 && h.h === 28).sort((a, b) => a.x - b.x); await tap(...mid(cl[i])); }
  hs = await hits();
  const btn = hs.filter((h) => h.w > 100 && h.h >= 20 && h.h <= 26 && h.y < tabY - 20).sort((a, b) => b.y - a.y)[0];
  if (!btn) throw new Error('anklaga: hittar inte knappen');
  await tap(...mid(btn)); await skip();
  await pg.waitForTimeout(400);
  const done = await ev(([id, dag]) => { const q = window.__qm; return dag ? q.S.daily[dag] : q.S.solved[id]; }, [info.id, dag]);
  if (!done) throw new Error('fallet blev inte löst efter anklagelsen');
  // 5. resultatet: Fortsätt
  await pg.waitForTimeout(1300);
  hs = await hits();
  const cont = hs.filter((h) => h.h === 22).sort((a, b) => b.x - a.x)[0];
  await tap(...mid(cont)); await pg.waitForTimeout(200); await skip(); await closeModals();
  const scr = await ev(() => window.__qm.G.screen);
  return `${done.stars}★ miss ${done.miss}${scr !== 'home' ? ' (skärm: ' + scr + ')' : ''}`;
}

const ids = await ev(() => [...window.__qm.CASES.lantern, ...window.__qm.CASES.harbor].map((c) => c.id));
const lista = bara.length ? bara : [...ids, 'dag:2026-12-14', 'dag:2026-12-15', 'dag:2026-12-20', 'dag:2027-01-03', 'dag:2027-03-09'];
let fel = 0;
for (const id of lista) {
  try { const r = await playCase(id.startsWith('dag:') ? null : id, id.startsWith('dag:') ? id.slice(4) : null); console.log(`✓ ${id}: ${r}`); }
  catch (e) { fel++; console.log(`✗ ${id}: ${e.message}`); await pg.screenshot({ path: `shots/fel-${id.replace(':', '-')}.png` }); }
}
if (errs.length) { fel++; console.log('FEL I KONSOLEN:\n' + [...new Set(errs)].join('\n')); }
console.log(fel ? `${fel} fel` : `alla ${lista.length} fall spelade utan fel`);
await br.close(); srv.close(); process.exit(fel ? 1 : 0);
