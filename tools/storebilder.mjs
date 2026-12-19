// Skärmbilder till App Store ur riktigt spel (aldrig startskärmen, APPLE-FEL B 2.3.3), stående, med en rubrikrad i spelets
// pixeltypsnitt ovanför (1.2, rapportens p2). `--ra` = utan rubriker.
//   node tools/storebilder.mjs [en|sv] [iphone69|iphone65|ipad]
//   → app/store/skarmbilder/<en|sv>/iphone69-N.png (1320×2868), iphone65-N.png (1242×2688), ipad-N.png (2064×2752)
//   node tools/storebilder.mjs iap  → app/store/iap/granskning.jpg (butiken, 1242×2208)
// Laddas upp med: node app/tools/asc-app.mjs bilder [--om]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';
import { solve } from './bot.mjs';
import { HOLES } from '../js/holes.js';
import { dailyHole } from '../js/daily.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 20000 + Math.floor(Math.random() * 20000);
const ARG = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const IAP = ARG[0] === 'iap';
const SPRAK = IAP ? ['en'] : ARG[0] ? [ARG[0]] : ['en', 'sv'];
const ENHET = { iphone69: { vp: [440, 956], dpr: 3 }, iphone65: { vp: [414, 896], dpr: 3 }, ipad: { vp: [1032, 1376], dpr: 2 }, iap: { vp: [414, 736], dpr: 3 } };
const ENHETER = IAP ? ['iap'] : ARG[1] ? [ARG[1]] : ['iphone69', 'iphone65', 'ipad'];
const DAG = '2026-12-14';
const RA = process.argv.includes('--ra');
// rubriken över bild N (samma ordning som bild() nedan)
const RUBRIK = {
  en: ['Cozy mini golf in the forest', 'Drag, aim and putt', '27 handmade holes', 'A new hole every day', 'Three stars under par', 'Help the moss folk fix the park', 'Climb the weekly cup'],
  sv: ['Mysig minigolf i skogen', 'Dra, sikta och slå', '27 handgjorda hål', 'Ett nytt hål varje dag', 'Tre stjärnor under par', 'Hjälp mossfolket laga parken', 'Klättra i veckoturneringen'],
};
// rubrikrad i spelets eget typsnitt + skärmbilden förminskad under, i en ram (allt ritas i spelets sida)
async function medRubrik(pg, png, rubrik, W, H) {
  return pg.evaluate(async ([b64, rub, W, H]) => {
    const F = await import('/js/font.js'), G = await import('/js/gfx.js'), P = G.PAL;
    const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.fillStyle = P.for1; x.fillRect(0, 0, W, H);
    // skogsbotten: mörkare band nedtill och ett ljusare uppe
    x.fillStyle = P.for2; x.fillRect(0, 0, W, Math.round(H * 0.2));
    const band = Math.round(H * 0.17);
    let u = 1, rader = [rub];
    for (let k = 40; k >= 2; k--) { const r = F.wrap(rub, (W * 0.9) / k, 1); if (r.length <= 2 && r.length * F.LINE * k <= band * 0.8) { u = k; rader = r; break; } }
    x.imageSmoothingEnabled = false;
    const th = rader.length * F.LINE * u, y0 = Math.round((band - th) / 2 + u);
    rader.forEach((r, i) => F.text(x, r, W / 2, y0 + i * F.LINE * u, { color: P.br1, scale: u, align: 'c', outline: P.pn4, shadow: P.pn4 }));
    // skärmbilden
    const s = (H - band - Math.round(H * 0.035)) / H, w = Math.round(W * s), h = Math.round(H * s), ix = Math.round((W - w) / 2), iy = band;
    const ram = Math.max(4, Math.round(W / 140));
    x.fillStyle = P.pn4; x.fillRect(ix - ram * 2, iy - ram * 2, w + ram * 4, h + ram * 4);
    x.fillStyle = P.br2; x.fillRect(ix - ram, iy - ram, w + ram * 2, h + ram * 2);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(im, ix, iy, w, h);
    return c.toDataURL('image/png').split(',')[1];
  }, [png.toString('base64'), rubrik, W, H]);
}
const hole = (id) => HOLES.find((h) => h.id === id);
const dh = dailyHole(DAG), dsol = solve(dh);
const spok = dsol.shots.map(([a, p]) => [Math.round(a * 1000), Math.round(p * 1000)]);
const srv = await startServer(PORT);
const br = await chromium.launch();
for (const lang of SPRAK) for (const enh of ENHETER) {
  const E = ENHET[enh];
  const pg = await br.newPage({ viewport: { width: E.vp[0], height: E.vp[1] }, deviceScaleFactor: E.dpr });
  await pg.route('**/stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
  const liga = { vecka: '2026-W51', grupp: 1, slut: Date.now() + 4 * 864e5, plats: 2, rader: [['Lucky Hare', 14, 4], ['Brave Wren', 12, 4, true], ['Mossy Fox', 11, 4], ['Gentle Deer', 9, 3], ['Swift Otter', 8, 3], ['Quiet Owl', 6, 2], ['Merry Robin', 4, 1]].map(([namn, poang, dagar, jag], i) => ({ kod: String(i), namn, poang, dagar, jag: !!jag })) };
  await pg.route('**/putteringpines.8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r.request().url().includes('/liga') ? liga : { kod: '482915', vanner: [] }) }));
  await pg.goto(`http://127.0.0.1:${PORT}/?lang=${lang}&dag=${DAG}${enh.startsWith('iphone') || IAP ? '&notch=1' : ''}`);
  await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
  const ev = (f, a) => pg.evaluate(f, a);
  const toPx = (lx, ly) => ev(([x, y]) => { const v = window.__pp.V, r = document.getElementById('game').getBoundingClientRect(); return [x * r.width / v.W, y * r.height / v.H]; }, [lx, ly]);
  const mapp = IAP ? path.join(ROOT, 'app', 'store', 'iap') : path.join(ROOT, 'app', 'store', 'skarmbilder', lang);
  fs.mkdirSync(mapp, { recursive: true });
  let n = 0;
  const raa = [];
  const bild = async (vant = 500) => { await pg.waitForTimeout(vant); const buf = await pg.screenshot(); raa.push(buf); if (RA) fs.writeFileSync(path.join(mapp, `${enh}-${raa.length}.png`), buf); n = raa.length; };
  const V = await ev(() => ({ ...window.__pp.V }));
  // en spelare en bit in: Mossängen klar, Bäckbron och gruvan lagade, en svit, guiden klar
  await ev(() => {
    const q = window.__pp, S = q.S;
    S.seen.guide = 1; q.G.guide = 0; q.G.modal = null; q.G.queue.length = 0;
    for (const h of q.HOLES) if (h.area === 'meadow' || (h.area === 'brook' && h.n <= 6)) S.holes[h.id] = { best: h.par - (h.n % 3 === 0 ? 1 : 0), stars: h.n % 3 === 0 ? 3 : 2, shots: '', n: 1 };
    S.repaired.brook = true; S.repaired.mine = true; S.owned.kvist = 1; S.owned.is = 1; S.owned.lov = 1; S.trail = 'lov';
    S.cones = 186; S.streak = { n: 5, best: 5, last: '2026-12-13', freeze: '' }; S.gift.last = '2026-12-14';
    q.persist();
  });
  if (IAP) {
    await ev(() => { const q = window.__pp; q.G.go('home'); q.G.modal = 'shop'; q.G.mdata = {}; });
    await pg.waitForTimeout(600); await pg.screenshot({ path: path.join(mapp, 'granskning.jpg'), type: 'jpeg', quality: 92 });
    console.log('✓ app/store/iap/granskning.jpg'); await pg.close(); continue;
  }
  // 0. ett hål i 2× (Bäckbrons första): bollen på väg mot hålet (rubrik: «Cozy mini golf in the forest»)
  await ev(() => { const q = window.__pp; q.S.club = 'putter'; q.S.ball = 'vit'; q.playHole(q.HOLES.find((h) => h.id === 'b1')); });
  await pg.waitForTimeout(2000);
  { const sol = solve(hole('b1')).shots;
    for (const [a, p] of sol.slice(0, -1)) { await ev(([a2, p2]) => window.__pp._shoot(a2, p2), [a, p]); await pg.waitForFunction(() => !window.__pp._play()?.ball.moving, null, { timeout: 30000 }); }
    await ev(([a2, p2]) => window.__pp._shoot(a2, p2), sol[sol.length - 1]);
    // vänta tills bollen är nära hålet men inte sänkt
    await pg.waitForFunction(() => { const P = window.__pp._play(); if (!P) return true; const d = Math.hypot(P.ball.x - P.C.cup.x, P.ball.y - P.C.cup.y); return P.ball.sunk || d < 26; }, null, { timeout: 15000, polling: 16 });
    await bild(0); }
  await ev(() => { const q = window.__pp; q.G.modal = null; q.G.queue.length = 0; q.G.leave(); });
  // 1. Bäckbron: siktet dras ut med Siktkvisten
  await ev(() => { const q = window.__pp; q.S.club = 'kvist'; q.playHole(q.HOLES.find((h) => h.id === 'b4')); });
  await pg.waitForTimeout(2000);
  const b = await ev(() => { const P = window.__pp._play(); return { x: P.ball.x, y: P.ball.y }; });
  // siktet mot flaggan med lagom kraft (bara för bilden, slaget släpps inte)
  const cup = await ev(() => { const P = window.__pp._play(); return { x: P.C.cup.x, y: P.C.cup.y }; });
  const a0 = Math.atan2(cup.y - b.y, cup.x - b.x), p0 = 0.62;
  const s0 = await toPx(V.W / 2, V.H / 2), s1 = await toPx(V.W / 2 - Math.cos(a0) * 80 * p0, V.H / 2 - Math.sin(a0) * 80 * p0);
  await pg.mouse.move(s0[0], s0[1]); await pg.mouse.down(); await pg.mouse.move(s1[0], s1[1], { steps: 8 });
  await bild(300);
  await pg.mouse.move(s0[0], s0[1], { steps: 3 }); await pg.mouse.up();
  // 2. gruvan: bollen rullar mot vändkorset
  await ev(() => { const q = window.__pp; q.S.club = 'putter'; q.S.ball = 'is'; q.G.leave(); q.playHole(q.HOLES.find((h) => h.id === 'g3')); });
  await pg.waitForTimeout(2000);
  const g = solve(hole('g3'));
  await ev(([a, p]) => window.__pp._shoot(a, p), g.shots[0]);
  await bild(650);
  // 3. dagens hål mot en väns spökboll
  await ev((s) => { const q = window.__pp; q.G.leave(); q.S.ball = 'glod'; q.S.owned.glod = 1; q.playDaily({ name: 'Mossy Fox', shots: s }); }, spok);
  await pg.waitForTimeout(2000);
  await ev(([a, p]) => window.__pp._shoot(a, p), dsol.shots[0]);
  await bild(700);
  // 4. hålet sänkt: resultatet med stjärnorna
  for (const [a, p] of dsol.shots.slice(1)) { await pg.waitForFunction(() => !window.__pp._play()?.ball.moving, null, { timeout: 30000 }); await ev(([a2, p2]) => window.__pp._shoot(a2, p2), [a, p]); }
  await pg.waitForFunction(() => window.__pp.G.modal === 'result', null, { timeout: 15000 });
  await bild(1500);
  // 5. parkkartan
  await ev(() => { const q = window.__pp; q.G.modal = null; q.G.queue.length = 0; q.G.leave(); q.G.go('map'); });
  await bild();
  // 6. veckoturneringen
  await ev(() => { const q = window.__pp; q.G.go('home'); q.G.modal = 'cup'; q.G.mdata = {}; });
  await bild(1500);
  if (!RA) for (let i = 0; i < raa.length; i++) {
    const ut = await medRubrik(pg, raa[i], RUBRIK[lang][i], E.vp[0] * E.dpr, E.vp[1] * E.dpr);
    fs.writeFileSync(path.join(mapp, `${enh}-${i + 1}.png`), Buffer.from(ut, 'base64'));
  }
  console.log(`✓ ${lang} ${enh}: ${n} bilder`);
  await pg.close();
}
await br.close(); srv.close();
