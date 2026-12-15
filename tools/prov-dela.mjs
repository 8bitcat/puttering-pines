// Prov för delning och «Fler spel» (Kontrolltornet 15 dec): allt delat bär App Store-länken,
// Fler spel visar listan från appar.8bitcat.io och reservlistan utan nät.
//   node tools/prov-dela.mjs [sv|en]      bilder i shots/dela/
import { chromium } from 'playwright';
import { startServer } from './serve.mjs';
import fs from 'fs';
const lang = process.argv[2] || 'sv';
const PORT = 8981 + Math.floor(Math.random() * 500);
const LANK = 'https://apps.apple.com/app/id6846880556', BUNDLE = 'io.eightbitcat.putteringpines';
const srv = await startServer(PORT);
fs.mkdirSync('shots/dela', { recursive: true });
const b = await chromium.launch();
const fel = [], ok = [];
const kolla = (v, t) => { (v ? ok : fel).push(t); console.log(v ? '✓' : '✗', t); };
async function sida(online) {
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, hasTouch: true });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => fel.push('pageerror: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|net::/.test(m.text())) fel.push('konsol: ' + m.text()); });
  await pg.route('**/putteringpines.8bitcat.io/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"kod":"482915","vanner":[]}' }));
  await pg.route('**/stats.8bitcat.io/**', (r) => r.fulfill({ status: 204, body: '' }));
  if (!online) { await pg.route('**/appar.8bitcat.io/**', (r) => r.abort()); await pg.route('**/*.mzstatic.com/**', (r) => r.abort()); }
  // fånga det som delas: navigator.share (iOS-vägen i webbvyn) och urklipp
  await pg.addInitScript(() => {
    window.__delat = [];
    navigator.share = async (d) => { window.__delat.push(d); };
    navigator.canShare = () => false;
  });
  await pg.goto(`http://127.0.0.1:${PORT}/?lang=${lang}&notch=1`);
  await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
  await pg.evaluate(() => { const G = window.__pp.G; G.queue = []; G.modal = null; });
  return pg;
}
// 1. online: dela resultat + bjud in, och Fler spel från tjänsten
let pg = await sida(true);
const delat = await pg.evaluate(async () => {
  const m = await import('/js/share.js');
  await m.shareResult({ hole: { n: 7 }, strokes: 2, par: 3, stars: 3 });
  await m.shareInvite('482915');
  return window.__delat;
});
console.log(JSON.stringify(delat));
kolla(delat.length === 2, 'två delningar gick iväg');
for (const d of delat) {
  kolla(d.url === LANK, `länken är App Store: ${d.url}`);
  kolla(!/8bitcat\.(io|github)|github\.io/.test(JSON.stringify(d)), 'ingen 8bitcat-webbplats i det delade');
}
kolla(/482915/.test(delat[1]?.text || ''), 'koden står i inbjudan');
// knappen «Bjud in» i appen (G.invite) går samma väg
const viaKnapp = await pg.evaluate(async () => { window.__delat = []; window.__pp.G.invite(); await new Promise((r) => setTimeout(r, 300)); return window.__delat; });
kolla(viaKnapp.length === 1 ? viaKnapp[0].url === LANK : true, `G.invite: ${JSON.stringify(viaKnapp)}`);
await pg.evaluate(() => { const G = window.__pp.G; G.queue = []; G.modal = 'more'; });
await pg.waitForTimeout(4000);
const lista = await pg.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('flerspel8:'))) || 'null'));
kolla(lista?.appar?.length > 0, `listan från appar.8bitcat.io: ${lista?.appar?.length} spel`);
kolla(!lista?.appar?.some((a) => a.bundle === BUNDLE), 'Puttering Pines själv är inte med');
await pg.screenshot({ path: `shots/dela/${lang}-fler-online.png` });
await pg.context().close();
// 2. utan nät: reservlistan
pg = await sida(false);
await pg.evaluate(() => { const G = window.__pp.G; G.queue = []; G.modal = 'more'; });
await pg.waitForTimeout(6500);
await pg.screenshot({ path: `shots/dela/${lang}-fler-offline.png` });
const off = await pg.evaluate(async (bundle) => window.flerspel8.hamta({ app: 'putteringpines', bundle, reserv: [{ id: '1', namn: 'x' }] }), BUNDLE);
kolla(off.length === 1 && off[0].id === '1', 'utan nät används reservlistan');
const delOff = await pg.evaluate(async () => { navigator.share = undefined; let k = ''; navigator.clipboard.writeText = async (t) => { k = t; }; const m = await import('/js/share.js'); await m.shareInvite('482915'); return k; });
kolla(/apps\.apple\.com\/app\/id6846880556/.test(delOff) && /482915/.test(delOff), `utan delningsruta kopieras: ${delOff}`);
await pg.waitForTimeout(400);
await pg.screenshot({ path: `shots/dela/${lang}-kopierad.png` });
await b.close(); srv.close?.();
console.log(fel.length ? `FEL: ${fel.length}\n${fel.join('\n')}` : 'inga fel');
process.exit(fel.length ? 1 : 0);
