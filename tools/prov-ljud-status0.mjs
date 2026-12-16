// Prov: ljudet laddas även när filservern svarar status 0 (som Capacitors filserver på iPhone gör för m4a).
//   node tools/prov-ljud-status0.mjs [webkit|chromium|chrome]
// fetch() byts i sidan mot en variant som svarar ljudfilerna med {ok:false, status:0} men med filens bytes.
// Provet kräver att alla 30 ljud + musiken avkodas och att inget ljud hamnar i reservtonerna.
// Kontrollen: samma svar men status 404 ska ge 0 avkodade ljud (provet ser alltså skillnad).
import { chromium, webkit } from 'playwright';
import { startServer } from './serve.mjs';
const motor = process.argv[2] || 'webkit';
const PORT = 9481 + Math.floor(Math.random() * 400);
const srv = await startServer(PORT);
const br = motor === 'webkit' ? await webkit.launch() : await chromium.launch(motor === 'chrome' ? { channel: 'chrome' } : {});

async function kor(status) {
  const pg = await br.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript((st) => {
    const fetch0 = window.fetch.bind(window);
    window.__ljud = { fetch: 0, avkodat: 0, osc: 0 };
    window.fetch = async (u, o) => {
      const r = await fetch0(u, o);
      if (!/audio\/.*\.m4a/.test(String(u))) return r;
      window.__ljud.fetch++;
      const buf = await r.arrayBuffer();
      return { ok: false, status: st, statusText: '', arrayBuffer: async () => buf };
    };
    const AC = window.AudioContext || window.webkitAudioContext;
    const dec = AC.prototype.decodeAudioData;
    AC.prototype.decodeAudioData = function (b, ...x) { return dec.call(this, b, ...x).then((v) => { window.__ljud.avkodat++; return v; }); };
    const osc = AC.prototype.createOscillator;
    AC.prototype.createOscillator = function () { window.__ljud.osc++; return osc.call(this); };
  }, status);
  await pg.goto(`http://127.0.0.1:${PORT}/?lang=en`);
  await pg.waitForFunction(() => window.__pp?.ready, null, { timeout: 20000 });
  const res = await pg.evaluate(async () => {
    const s = await import('/js/sound.js');
    s.unlock();
    s.music('meny');
    const t0 = Date.now();
    while (Date.now() - t0 < 15000 && window.__ljud.avkodat < s._sound.SFX.length + 1) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 300));
    const fore = window.__ljud.osc;
    s.play('klick'); s.play('birdie'); s.play('hio');
    return { ...window.__ljud, oscVidSpel: window.__ljud.osc - fore, behov: s._sound.SFX.length + 1 };
  });
  await pg.close();
  return { ...res, errs };
}

const ok0 = await kor(0), kontroll = await kor(404);
await br.close(); srv.close?.();
console.log(`[${motor}] status 0:   hämtade ${ok0.fetch}, avkodade ${ok0.avkodat}/${ok0.behov}, reservtoner vid spel ${ok0.oscVidSpel}, sidfel ${ok0.errs.length}`);
console.log(`[${motor}] status 404: hämtade ${kontroll.fetch}, avkodade ${kontroll.avkodat} (ska vara 0)`);
const fel = [];
if (ok0.avkodat < ok0.behov) fel.push('alla ljud avkodades inte vid status 0');
if (ok0.oscVidSpel > 0) fel.push('reservtoner spelades fast ljudet borde finnas');
if (ok0.errs.length) fel.push('sidfel: ' + ok0.errs.join(' | '));
if (kontroll.avkodat !== 0) fel.push('kontrollen (404) avkodade ljud – provet ser inte skillnad');
console.log(fel.length ? 'FEL: ' + fel.join('; ') : 'OK: ljudet laddas när filservern svarar status 0');
process.exit(fel.length ? 1 : 0);
