// Prov: zoom i steg. Varje hål i parken ska visas i 2× eller på banans egen duk med större bildpunkter, hela
// spelytan med räcke ska synas mellan listerna, och ett riktigt drag ska slå åt rätt håll.
//   node tools/prov-zoom.mjs [bilder-mapp] [bredd höjd]
import { chromium } from 'playwright';
import fs from 'node:fs';
import { startServer } from './serve.mjs';
import { HOLES } from '../js/holes.js';

const OUT = process.argv[2] || null, W = +(process.argv[3] || 390), H = +(process.argv[4] || 844);
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const PORT = 9500 + Math.floor(Math.random() * 200);
const srv = await startServer(PORT);
const br = await chromium.launch();
const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3 });
await ctx.addInitScript(() => { window.__prov = true; localStorage.setItem('pines.save', JSON.stringify({ v: 1, cones: 0, seen: { guide: 1 }, holes: {} })); });
const pg = await ctx.newPage();
const errs = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.route('**/*8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
await pg.goto(`http://127.0.0.1:${PORT}/?lang=sv&notch=1`);
await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
await pg.evaluate(() => { const G = window.__pp.G; while (G.modal) G.close(); });
let fel = 0;
const rows = [];
for (const h of HOLES) {
  const r = await pg.evaluate(async (id) => {
    const q = window.__pp, h = q.HOLES.find((x) => x.id === id);
    q.playHole(h); await new Promise((res) => setTimeout(res, 2200));
    const P = q._play(), V = q.V, Sw = P.camSw || 0, z = P.z;
    const px = z > 1 ? V.S : Sw || V.S;   // skärmpixlar per banenhet
    const C = P.C, wdev = C.w * (z > 1 ? z * V.S : px);
    const w = document.getElementById('world');
    return { id, z, Sw, S: V.S, k: px / V.S, andel: Math.round(100 * wdev / (V.W * V.S)), world: w.style.display };
  }, h.id);
  rows.push(r);
  if (OUT) await pg.screenshot({ path: `${OUT}/${h.id}.png` });
}
console.table(rows);
const sma = rows.filter((r) => r.z === 1 && !r.Sw);
console.log(`2×: ${rows.filter((r) => r.z > 1).length}, egen duk: ${rows.filter((r) => r.Sw).length}, vanlig 1×: ${sma.length} (${sma.map((r) => r.id).join(', ')})`);
console.log("2×-hål:", rows.filter((r) => r.z > 1).map((r) => r.id).join(", "), "| störst Sw:", rows.filter((r) => r.Sw).sort((a, b) => b.Sw - a.Sw).slice(0, 5).map((r) => r.id + "=" + r.Sw).join(", "));
if (sma.length > 2) { console.log('✗ fler än 2 hål i vanlig 1×'); fel++; }
// ett riktigt drag på ett hål med egen duk: bollen ska gå uppåt när man drar nedåt
const wid = rows.find((r) => r.Sw)?.id;
if (wid) {
  const res = await pg.evaluate(async (id) => { const q = window.__pp; q.playHole(q.HOLES.find((x) => x.id === id)); await new Promise((r) => setTimeout(r, 1200)); const b = q._play().ball; return { y: b.y }; }, wid);
  const box = await pg.evaluate(() => { const r = document.getElementById('game').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await pg.mouse.move(box.x, box.y); await pg.mouse.down(); await pg.mouse.move(box.x, box.y + 70, { steps: 6 });
  if (OUT) await pg.screenshot({ path: `${OUT}/sikta.png` });
  await pg.mouse.up(); await pg.waitForTimeout(400);
  const y2 = await pg.evaluate(() => window.__pp._play().ball.y);
  const ok = y2 < res.y; console.log((ok ? '✓' : '✗') + ` drag nedåt på ${wid} slår bollen uppåt (${res.y.toFixed(0)} → ${y2.toFixed(0)})`); if (!ok) fel++;
}
const hem = await pg.evaluate(async () => { window.__pp.G.leave?.(); await new Promise((r) => setTimeout(r, 300)); return document.getElementById('world').style.display; });
console.log((hem === 'none' ? '✓' : '✗') + ' banans duk göms på startskärmen'); if (hem !== 'none') fel++;
if (errs.length) { console.log('✗ fel: ' + errs.join(' | ')); fel++; }
await br.close(); srv.close?.();
console.log(fel ? `${fel} FEL` : 'ALLA GRÖNA');
process.exit(fel ? 1 : 0);
