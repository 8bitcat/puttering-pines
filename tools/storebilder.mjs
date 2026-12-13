// Skärmbilder till App Store ur riktigt spel (aldrig startskärmen, APPLE-FEL B 2.3.3), stående, utan rubriker.
//   node tools/storebilder.mjs [en|sv] [iphone69|iphone65|ipad]
//   → app/store/skarmbilder/<en|sv>/iphone69-N.png (1320×2868), iphone65-N.png (1242×2688), ipad-N.png (2064×2752)
//   node tools/storebilder.mjs iap  → app/store/iap/granskning.jpg (butiken, 1242×2208)
// Laddas upp med: node app/tools/asc-app.mjs bilder [--om]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 9100 + Math.floor(Math.random() * 300);
const IAP = process.argv[2] === 'iap';
const SPRAK = IAP ? ['en'] : process.argv[2] ? [process.argv[2]] : ['en', 'sv'];
const ENHET = { iphone69: { vp: [440, 956], dpr: 3 }, iphone65: { vp: [414, 896], dpr: 3 }, ipad: { vp: [1032, 1376], dpr: 2 }, iap: { vp: [414, 736], dpr: 3 } };
const ENHETER = IAP ? ['iap'] : process.argv[3] ? [process.argv[3]] : ['iphone69', 'iphone65', 'ipad'];
const srv = await startServer(PORT);
const br = await chromium.launch();
for (const lang of SPRAK) for (const enh of ENHETER) {
  const E = ENHET[enh];
  const pg = await br.newPage({ viewport: { width: E.vp[0], height: E.vp[1] }, deviceScaleFactor: E.dpr });
  await pg.route('**/stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
  await pg.route('**/putteringpines.8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"kod":"482915","vanner":[]}' }));
  await pg.goto(`http://127.0.0.1:${PORT}/?lang=${lang}&dag=2026-12-14${enh.startsWith('iphone') || IAP ? '&notch=1' : ''}`);
  await pg.waitForFunction(() => window.__qm?.ready, null, { timeout: 20000 });
  const ev = (f, a) => pg.evaluate(f, a);
  const tap = async (lx, ly) => { const p = await ev(([x, y]) => { const v = window.__qm.V, r = document.getElementById('game').getBoundingClientRect(); return [x * r.width / v.W, y * r.height / v.H]; }, [lx, ly]); await pg.mouse.click(p[0], p[1]); await pg.waitForTimeout(120); };
  const skip = async () => { for (let i = 0; i < 60; i++) { if (!(await ev(() => window.__qm.talking()))) return; await tap(100, 300); } };
  const mapp = IAP ? path.join(ROOT, 'app', 'store', 'iap') : path.join(ROOT, 'app', 'store', 'skarmbilder', lang);
  fs.mkdirSync(mapp, { recursive: true });
  let n = 0;
  const bild = async () => { await pg.waitForTimeout(500); await pg.screenshot({ path: path.join(mapp, `${enh}-${++n}.png`) }); };
  const V = await ev(() => ({ ...window.__qm.V }));
  const tabY = V.H - V.bot - 15, tw = V.cw / 4, tab = (i) => tap(V.cx + tw * (i + 0.5), tabY);
  if (IAP) {
    await skip(); await ev(() => { const q = window.__qm; q.S.seen.firstCase = 1; q.S.cur = null; q.G.go('home'); q.G.modal = 'shop'; q.G.mdata = {}; });
    await pg.waitForTimeout(600); await pg.screenshot({ path: path.join(mapp, 'granskning.jpg'), type: 'jpeg', quality: 92 });
    console.log('✓ app/store/iap/granskning.jpg'); await pg.close(); continue;
  }
  // en spelare en bit in: några lösta fall, rang Spanare, en svit
  await ev(() => { const q = window.__qm; Object.assign(q.S, { rp: 140, lupps: 4 }); for (const id of ['l1', 'l2', 'l3']) q.S.solved[id] = { stars: 3, perfect: id !== 'l2', hints: 0, miss: 0, clues: 5 }; q.S.seen.firstCase = 1; q.S.streak = { n: 4, best: 4, last: '2026-12-13' }; });
  // 1. scenen i fall 4 (bageriet) med tre ledtrådar hittade
  await ev(() => { const q = window.__qm; q.S.cur = null; q.openCase(q.CASES.lantern[3]); });
  await skip();
  await ev(() => { const q = window.__qm, cs = q.currentCase(); q.S.cur.found = Object.keys(cs.clues).slice(0, 3); q.S.cur.seen = cs.objects.filter((o) => q.S.cur.found.includes(o.clue)).map((o) => o.at); });
  await bild();
  // 2. förhör: en misstänkt svarar på en ledtråd
  await ev(() => { const q = window.__qm, cs = q.currentCase(); q.S.cur.found = Object.keys(cs.clues); });
  await tab(1);
  const hs = await ev(() => window.__qm.hits || []);
  await ev(() => { window.__prov = true; }); await pg.waitForTimeout(100);
  let h2 = await ev(() => window.__qm.hits || []);
  const cl = h2.filter((h) => h.w === 28 && h.h === 28).sort((a, b) => a.x - b.x);
  if (cl[0]) { await tap(cl[0].x + 14, cl[0].y + 14); await tap(100, 300); await tap(100, 300); await pg.waitForTimeout(1600); }
  await bild(); await skip();
  // 3. tavlan med trådar
  await ev(() => { const q = window.__qm, cs = q.currentCase(), L = {}; for (const k of Object.keys(cs.clues).slice(0, 4)) for (const s of cs.suspects) { const f = q.fits(cs, k, s.who); if (f != null && (f === 0 || s.who === cs.culprit)) (L[k] ||= {})[s.who] = f; } q.S.cur.links = L; });
  await tab(2); await bild();
  // 4. anklagelsen
  await tab(3);
  h2 = await ev(() => window.__qm.hits || []);
  const sc = h2.filter((h) => h.h === 74).sort((a, b) => a.x - b.x);
  const ci = await ev(() => { const cs = window.__qm.currentCase(); return cs.suspects.findIndex((s) => s.who === cs.culprit); });
  if (sc[ci]) await tap(sc[ci].x + 20, sc[ci].y + 30);
  await bild();
  // 5. fallet löst
  await ev(async () => { const m = await import('./js/play.js'); m._play.finish(); });
  await pg.waitForTimeout(1600); await bild();
  // 6. stadskartan
  await ev(() => { const q = window.__qm; q.G.modal = null; q.G.go('map'); });
  await bild();
  console.log(`✓ ${lang} ${enh}: ${n} bilder`);
  await pg.close();
}
await br.close(); srv.close();
