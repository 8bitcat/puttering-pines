// Bilder till App Store-händelsen «Vinterparken» (app/tools/asc-event.mjs bilder vinterparken app/store/event/vinterparken).
// Dagens hål i snö ur riktigt spel, utan text (gränssnittets duk döljs, banans egen duk med snö och lyktor syns).
//   node tools/eventbilder.mjs [datum]   → app/store/event/vinterparken/sida.jpg (1080×1920) och kort.jpg (1920×1080)
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UT = path.join(ROOT, 'app', 'store', 'event', 'vinterparken');
fs.mkdirSync(UT, { recursive: true });
const PORT = 20000 + Math.floor(Math.random() * 20000);
const DAGAR = process.argv[2] ? [process.argv[2]] : ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'];
const srv = await startServer(PORT);
const br = await chromium.launch();
let klar = false;
for (const dag of DAGAR) {
  const pg = await br.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 });
  await pg.route('**/stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
  await pg.route('**/putteringpines.8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await pg.goto(`http://127.0.0.1:${PORT}/?lang=en&dag=${dag}`);
  await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
  await pg.evaluate(() => { const q = window.__pp; q.S.seen.guide = 1; q.G.guide = 0; q.G.modal = null; q.G.queue.length = 0; q.playDaily(null); });
  await pg.waitForTimeout(2500);
  const info = await pg.evaluate(() => { const P = window.__pp._play(); return { sw: P.camSw || 0, winter: !!P.C.hole.winter, id: P.C.hole.name || '' }; });
  console.log(dag, info);
  if (!info.winter || !info.sw) { await pg.close(); continue; }
  await pg.evaluate(() => { document.getElementById('game').style.visibility = 'hidden'; });
  await pg.waitForTimeout(800);
  const sida = await pg.screenshot({ type: 'png' });
  fs.writeFileSync(path.join(UT, 'sida.jpg'), await pg.screenshot({ type: 'jpeg', quality: 92 }));
  // kortet (liggande): samma bild i mitten på en frostig skogsbotten med snö
  const kort = await pg.evaluate(async (b64) => {
    const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
    const W = 1920, H = 1080, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    // hela hålet i mitten; sidorna fylls med bildens egen skogskant (vänster 9 %), speglad varannan gång
    const s = H / im.height, w = Math.round(im.width * s), x0 = Math.round((W - w) / 2);
    const kw = Math.round(im.width * 0.09), sw = Math.round(kw * s);
    for (let i = 0; i * sw < x0 + sw; i++) for (const sida of [-1, 1]) {
      const dx = sida < 0 ? x0 - (i + 1) * sw : x0 + w + i * sw;
      x.save(); if (i % 2) { x.translate(dx + sw, 0); x.scale(-1, 1); x.drawImage(im, 0, 0, kw, im.height, 0, 0, sw, H); } else x.drawImage(im, 0, 0, kw, im.height, dx, 0, sw, H); x.restore();
    }
    x.fillStyle = 'rgba(16,30,28,0.35)'; x.fillRect(0, 0, x0, H); x.fillRect(x0 + w, 0, W - x0 - w, H);
    x.drawImage(im, x0, 0, w, H);
    // snöflingor i pixelstil på sidorna
    let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) { const fx = rnd() * W, fy = rnd() * H, z = rnd() < 0.3 ? 9 : 6; if (Math.abs(fx - W / 2) < w / 2) continue; x.fillStyle = rnd() < 0.5 ? '#f4f8fb' : '#c2d1df'; x.fillRect(Math.round(fx / 3) * 3, Math.round(fy / 3) * 3, z, z); }
    return c.toDataURL('image/jpeg', 0.92).split(',')[1];
  }, sida.toString('base64'));
  fs.writeFileSync(path.join(UT, 'kort.jpg'), Buffer.from(kort, 'base64'));
  console.log(`✓ ${dag}: app/store/event/vinterparken/sida.jpg + kort.jpg`);
  klar = true; await pg.close(); break;
}
await br.close(); srv.close();
if (!klar) { console.log('inget vinterhål med egen duk hittades'); process.exitCode = 1; }
