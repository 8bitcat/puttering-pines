// Bygg ett eget hål (s8 i apprapporten, 2026-12-20). Spelaren lägger ut skog, räcken, svampar, vatten, sand och stenar
// på ett rutnät (18 × 22 rutor), flyttar utslaget och hålet och provspelar. Först när hålet är sänkt i provet kan det
// delas: servern ger en sexsiffrig kod som vännerna skriver in (eller öppnar via länken putteringpines.8bitcat.io/b/<kod>).
// Inga fritexter: hålet heter «Mitt hål» eller «<smeknamn>s hål». Egna hål ger inga kottar, stjärnor eller rekord.
//   S.egen = { karta: [26 rader], provad: <karta som sänkts>, slag, kod }
import { PAL, V, rect, drawBall, mixc, panel } from './gfx.js';
import { text, para } from './font.js';
import { button, modal, hit, pointer } from './ui.js';
import { shareMsg } from './share.js';
import { G, say1 } from './app.js';
import { L } from './i18n.js';
import { S, persist } from './state.js';
import { play } from './sound.js';
import { startHole } from './play.js';
import { vanner } from './vanner.js';

export const X0 = 3, Y0 = 2, GW = 18, GH = 22, ROWS = GH + 4;
const VERKTYG = [
  ['.', ['Grass', 'Gräs']], ['#', ['Forest', 'Skog']], ['L', ['Rail', 'Räcke']], ['m', ['Mushroom', 'Svamp']], ['w', ['Water', 'Vatten']],
  ['s', ['Sand', 'Sand']], ['o', ['Rock', 'Sten']], ['S', ['Tee', 'Utslag']], ['O', ['Hole', 'Hål']],
];
export function tomKarta() {
  const r = [];
  for (let y = 0; y < ROWS; y++) {
    if (y < Y0 || y >= Y0 + GH) { r.push('#'.repeat(24)); continue; }
    let s = '#'.repeat(X0) + '.'.repeat(GW) + '#'.repeat(24 - X0 - GW);
    if (y === Y0 + 3) s = s.slice(0, 12) + 'O' + s.slice(13);
    if (y === Y0 + GH - 3) s = s.slice(0, 12) + 'S' + s.slice(13);
    r.push(s);
  }
  return r;
}
const karta = () => (S.egen?.karta?.length === ROWS ? S.egen.karta : (S.egen = { ...(S.egen || {}), karta: tomKarta() }).karta);
const nyckel = (k) => k.join('');
export const harProvat = () => !!S.egen?.provad && S.egen.provad === nyckel(karta());
function satt(x, y, ch) {
  const k = karta();
  if (x < X0 || y < Y0 || x >= X0 + GW || y >= Y0 + GH || k[y][x] === ch) return false;
  if (k[y][x] === 'S' || k[y][x] === 'O') return false;   // utslaget och hålet flyttas, de målas inte över
  if (ch === 'S' || ch === 'O') for (let j = 0; j < k.length; j++) if (k[j].includes(ch)) k[j] = k[j].replace(ch, '.');
  k[y] = k[y].slice(0, x) + ch + k[y].slice(x + 1);
  persist();
  return true;
}
// ett hål att spela: mitt eget eller en väns
export function egetHal(k, o = {}) {
  return { id: 'egen', area: 'meadow', n: 1, par: o.slag ? Math.min(6, Math.max(2, o.slag + 1)) : 3, name: o.namn ? [`${o.namn}'s hole`, `${o.namn}${/[sxz]$/i.test(o.namn) ? '' : 's'} hål`] : ['My hole', 'Mitt hål'], map: k.slice() };
}
export function provaEget() {
  const k = karta(), s = k.join('');
  if (!s.includes('S') || !s.includes('O')) { play('fel'); say1(L(['Place the tee and the hole first.', 'Lägg ut utslaget och hålet först.']), 'bad'); return; }
  const key = nyckel(k);
  G.close(); G.st8('egen_prova');
  startHole(egetHal(k), { egen: { own: true }, onDone: (r) => {
    const ok = !r.picked;
    if (ok) { S.egen.provad = key; S.egen.slag = S.egen.provad === key && S.egen.slag ? Math.min(S.egen.slag, r.strokes) : r.strokes; persist(); }
    G.show('egenKlar', { own: true, strokes: r.strokes, ok });
  } });
}
export function spelaKod(d) {
  G.close(); G.st8('egen_spela');
  startHole(egetHal(d.karta, { namn: d.namn, slag: d.slag }), { egen: { kod: d.kod, namn: d.namn, slag: d.slag }, onDone: (r) => G.show('egenKlar', { kod: d.kod, namn: d.namn, slag: d.slag, karta: d.karta, strokes: r.strokes, ok: !r.picked }) });
}
export async function hamtaKod(kod) {
  const d = await vanner.banaHamta(kod);
  if (!d?.ok) { play('fel'); say1(d?.fel === 'kod' ? L(['No hole has that code.', 'Inget hål har den koden.']) : L(['Could not reach the server.', 'Kunde inte nå servern.']), 'bad'); return false; }
  spelaKod(d); return true;
}
async function dela() {
  if (!harProvat()) { play('fel'); say1(L(['Sink the ball in a test round first.', 'Sänk bollen i en provrunda först.']), 'bad'); return; }
  const r = await vanner.banaSpara({ karta: karta(), slag: S.egen.slag || 3 });
  if (!r?.ok) { play('fel'); say1(r?.fel === 'anmald' ? L(['This hole was reported and cannot be shared.', 'Hålet har anmälts och kan inte delas.']) : L(['Could not reach the server.', 'Kunde inte nå servern.']), 'bad'); return; }
  S.egen.kod = r.kod; persist(); G.st8('egen_dela');
  const msg = L(['Play the mini golf hole I built in Pine Putt! Code {0} {1}', 'Spela minigolfhålet jag byggde i Pine Putt! Kod {0} {1}'], r.kod, `https://putteringpines.8bitcat.io/b/${r.kod}`);
  try { await shareMsg(msg); } catch { /* avbrutet */ }
}

// ---------- rutnätets rutor ----------
function ruta(c, ch, x, y, s) {
  const m = s >> 1, rad = Math.floor(y / s) & 1;
  if (ch === 'w') { rect(c, x, y, s, s, PAL.wa2); rect(c, x + 1, y + 3, m, 1, PAL.wa1); rect(c, x + m, y + s - 4, m, 1, PAL.wa1); rect(c, x + 2, y + s - 2, 3, 1, PAL.wa3); return; }
  if (ch === 's') { rect(c, x, y, s, s, PAL.sa1); rect(c, x + 2, y + 3, 4, 1, PAL.sa2); rect(c, x + m, y + m + 1, 4, 1, PAL.sa2); rect(c, x + 3, y + s - 2, 2, 1, PAL.sa0); return; }
  if (ch === 'L') { rect(c, x, y, s, s, PAL.wd1); rect(c, x, y, s, 2, PAL.wd0); rect(c, x, y + s - 3, s, 3, PAL.wd2); rect(c, x, y + s - 1, s, 1, PAL.wd3); rect(c, x + 2, y + m, m, 1, PAL.wd2); return; }
  rect(c, x, y, s, s, ch === '#' ? PAL.for2 : rad ? PAL.gr2 : '#66a64c');
  if (ch === '#') {   // gran sedd ovanifrån
    rect(c, x + m, y + 1, 1, 2, PAL.gr1); rect(c, x + m - 1, y + 3, 3, 2, PAL.gr0); rect(c, x + m - 3, y + 5, 7, 2, PAL.for4); rect(c, x + m - 3, y + 5, 3, 1, PAL.gr0); rect(c, x + m - 4, y + 7, 9, 2, PAL.for3); rect(c, x + m - 4, y + 7, 4, 1, PAL.for4); rect(c, x + m, y + 9, 1, 2, PAL.wd3); return;
  }
  if (ch === '.') { if ((Math.floor(x / s) * 5 + Math.floor(y / s) * 3) % 7 === 0) { rect(c, x + 3, y + m, 1, 2, PAL.gr3); rect(c, x + 5, y + m, 1, 2, PAL.gr3); } return; }
  if (ch === 'm') { rect(c, x + 3, y + s - 2, s - 5, 1, 'rgba(20,40,20,0.4)'); rect(c, x + m - 1, y + m, 3, m - 2, PAL.cr1); rect(c, x + m + 1, y + m, 1, m - 2, PAL.cr3); rect(c, x + 3, y + 1, s - 6, 1, PAL.rd0); rect(c, x + 2, y + 2, s - 4, m - 3, PAL.rd1); rect(c, x + 1, y + 3, s - 2, m - 3, PAL.rd1); rect(c, x + 2, y + m, s - 4, 1, PAL.rd2); rect(c, x + 3, y + 3, 2, 1, PAL.cr0); rect(c, x + s - 5, y + 2, 2, 1, PAL.cr0); }
  else if (ch === 'o') { rect(c, x + 2, y + s - 2, s - 3, 1, 'rgba(20,40,20,0.4)'); rect(c, x + 3, y + 2, s - 6, 1, PAL.st0); rect(c, x + 2, y + 3, s - 4, s - 6, PAL.st1); rect(c, x + 2, y + 3, 4, 2, PAL.st0); rect(c, x + s - 5, y + 5, 3, s - 8, PAL.st2); rect(c, x + 3, y + s - 3, s - 6, 1, PAL.st3); }
  else if (ch === 'S') { rect(c, x + 1, y + 1, s - 2, s - 2, PAL.gr3); rect(c, x + 1, y + 1, 1, 1, PAL.rd1); rect(c, x + s - 2, y + 1, 1, 1, PAL.rd1); drawBall(c, x + m, y + m, 'vit', 1, 1); }
  else if (ch === 'O') { rect(c, x + m - 3, y + m, 7, 4, PAL.ink); rect(c, x + m - 2, y + m - 1, 5, 6, PAL.ink); rect(c, x + m, y - 1, 1, m + 2, PAL.cr0); rect(c, x + m + 1, y - 1, 4, 3, PAL.rd1); rect(c, x + m + 1, y - 1, 4, 1, PAL.rd0); }
}

// ---------- rutorna ----------
let verktyg = 'L';
const kodIn = { kod: '' };
export function registerEgen(M) {
  M.egen = (c) => {
    const maxH = Math.min(V.H - V.top - V.bot - 24, 390), iw = Math.min(V.cw - 8, 252) - 12, k = karta();
    const s = Math.max(8, Math.min(13, Math.floor(iw / GW), Math.floor((maxH - 18 - 82) / GH)));
    const r = modal(c, 252, s * GH + Math.floor((iw - 2) / VERKTYG.length) + 78, L(['Build a hole', 'Bygg ett hål']), G.close);
    const gx = Math.round(r.x + (r.w - s * GW) / 2), gy = r.y;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) ruta(c, k[Y0 + y][X0 + x], gx + x * s, gy + y * s, s);
    rect(c, gx - 1, gy - 1, s * GW + 2, 1, PAL.wd3); rect(c, gx - 1, gy + s * GH, s * GW + 2, 1, PAL.wd3); rect(c, gx - 1, gy, 1, s * GH, PAL.wd3); rect(c, gx + s * GW, gy, 1, s * GH, PAL.wd3);
    // måla: tryck eller dra över rutnätet
    const mala = () => {
      if (pointer.x < gx || pointer.y < gy || pointer.x >= gx + s * GW || pointer.y >= gy + s * GH) return;
      const tx = X0 + Math.floor((pointer.x - gx) / s), ty = Y0 + Math.floor((pointer.y - gy) / s);
      if (satt(tx, ty, verktyg)) play('klick', 0.25, 1.2 + Math.random() * 0.2);
    };
    hit(gx, gy, s * GW, s * GH, mala, { quiet: true });   // ett snabbt tryck hinner inte alltid ritas medan fingret är nere
    (G.anchor ||= {}).egenNat = { x: gx, y: gy, w: s * GW, h: s * GH, s };
    if (pointer.down) mala();
    // verktygen
    let y = gy + s * GH + 4;
    const vw = Math.floor((r.w - 2) / VERKTYG.length);
    VERKTYG.forEach(([ch, nm], i) => {
      const bx = r.x + 1 + i * vw, on = verktyg === ch;
      panel(c, bx, y, vw - 2, vw - 2 + 4, on ? 'plank' : 'birch');
      ruta(c, ch, bx + Math.floor((vw - 2 - 13) / 2), y + Math.floor((vw + 2 - 13) / 2), 13);
      if (on) rect(c, bx + 3, y + vw + 1, vw - 8, 1, PAL.br1);
      hit(bx, y, vw - 2, vw + 6, () => { verktyg = ch; play('klick', 0.4); });
      (G.anchor ||= {})['verktyg_' + ch] = { x: bx, y, w: vw - 2, h: vw + 6 };
    });
    text(c, L(VERKTYG.find((v) => v[0] === verktyg)[1]), r.x + r.w / 2, y + vw + 8, { align: 'c', color: PAL.wd3 });
    y += vw + 20;
    const bw = Math.floor((r.w - 8) / 3), klar = harProvat();
    button(c, r.x, y, bw, 22, L(['Clear', 'Rensa']), () => { S.egen = { karta: tomKarta() }; persist(); play('stang'); }, { kind: 'cream', icon: 'retry' });
    button(c, r.x + bw + 4, y, bw, 22, L(['Test', 'Pröva']), provaEget, { kind: 'gold', icon: 'play' });
    button(c, r.x + 2 * (bw + 4), y, bw, 22, L(['Share', 'Dela']), dela, { kind: klar ? 'green' : 'dark', icon: 'share' });
    (G.anchor ||= {}).egenProva = { x: r.x + bw + 4, y, w: bw, h: 22 };
    (G.anchor ||= {}).egenDela = { x: r.x + 2 * (bw + 4), y, w: bw, h: 22 };
    if (!klar) text(c, L(['Sink it in a test round to share it', 'Sänk den i en provrunda för att dela']), r.x + r.w / 2, y + 26, { align: 'c', color: PAL.wd3 });
    else text(c, S.egen.kod ? L(['Code {0} · you: {1} strokes', 'Kod {0} · du: {1} slag'], S.egen.kod, S.egen.slag) : L(['Ready to share · you: {0} strokes', 'Klar att dela · du: {0} slag'], S.egen.slag), r.x + r.w / 2, y + 26, { align: 'c', color: PAL.gr0 });
  };

  // skriv en väns kod (sex siffror)
  M.egenKod = (c) => {
    const r = modal(c, 220, 184, L(['Play a friend\'s hole', 'Spela en väns hål']), () => { kodIn.kod = ''; G.close(); });
    let y = r.y;
    const shown = (kodIn.kod + '------').slice(0, 6);
    text(c, L(['Enter the hole code', 'Skriv hålets kod']), r.x + r.w / 2, y + 2, { align: 'c', color: PAL.wd3 });
    text(c, shown.slice(0, 3) + ' ' + shown.slice(3), r.x + r.w / 2, y + 14, { align: 'c', scale: 2, color: PAL.for1 });
    const kw = Math.floor((r.w - 8) / 3), kh = 26;
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '<', '0', 'OK'].forEach((k, i) => {
      const kx = r.x + (i % 3) * (kw + 4), ky = y + 36 + Math.floor(i / 3) * (kh + 3);
      (G.anchor ||= {})['egenKod_' + k] = { x: kx, y: ky, w: kw, h: kh };
      button(c, kx, ky, kw, kh, k, async () => {
        if (k === '<') kodIn.kod = kodIn.kod.slice(0, -1);
        else if (k === 'OK') { if (kodIn.kod.length !== 6) return; const kod = kodIn.kod; if (await hamtaKod(kod)) kodIn.kod = ''; }
        else if (kodIn.kod.length < 6) kodIn.kod += k;
      }, { kind: k === 'OK' ? (kodIn.kod.length === 6 ? 'gold' : 'dark') : 'cream' });
    });
  };

  // efter ett eget hål
  M.egenKlar = (c, d) => {
    const r = modal(c, 214, d.own ? 150 : 166, null, null);
    const cx = r.x + r.w / 2;
    text(c, d.ok ? L([d.strokes === 1 ? 'Hole in one!' : '{0} strokes', d.strokes === 1 ? 'Hole in one!' : '{0} slag'], d.strokes) : L(['The moss folk carried it in', 'Mossfolket bar in den']), cx, r.y + 2, { align: 'c', scale: 2, color: PAL.wd3 });
    let y = r.y + 26;
    if (d.own) para(c, d.ok ? L(['Your hole works! Share it with your friends as a code.', 'Ditt hål fungerar! Dela det med kompisarna som en kod.']) : L(['Sink the ball yourself to be able to share the hole.', 'Sänk bollen själv för att kunna dela hålet.']), r.x + 4, y, r.w - 8, { align: 'c', color: PAL.for1 });
    else para(c, d.slag ? (d.strokes < d.slag ? L(['You beat {0} ({1} strokes)!', 'Du slog {0} ({1} slag)!'], d.namn, d.slag) : d.strokes === d.slag ? L(['Same as {0} ({1} strokes)', 'Lika med {0} ({1} slag)'], d.namn, d.slag) : L(['{0} did it in {1}', '{0} klarade det på {1}'], d.namn, d.slag)) : '', r.x + 4, y, r.w - 8, { align: 'c', color: PAL.for1 });
    const by = r.y + r.h - 50, bw = Math.floor((r.w - 4) / 2);
    if (d.own) {
      button(c, r.x, by, r.w, 22, d.ok ? L(['Share the hole', 'Dela hålet']) : L(['Try again', 'Försök igen']), () => { if (d.ok) { G.close(); G.leave(); G.show('egen'); dela(); } else provaEget(); }, { kind: d.ok ? 'green' : 'gold', icon: d.ok ? 'share' : 'retry' });
      button(c, r.x, by + 26, r.w, 22, L(['Keep building', 'Bygg vidare']), () => { G.close(); G.leave(); G.show('egen'); }, { kind: 'cream', icon: 'hammer' });
    } else {
      button(c, r.x, by, bw, 22, L(['Again', 'Igen']), () => spelaKod(d), { kind: 'gold', icon: 'retry' });
      button(c, r.x + bw + 4, by, bw, 22, L(['Home', 'Hem']), () => { G.close(); G.leave(); }, { kind: 'cream', icon: 'home' });
      button(c, r.x, by + 26, r.w, 22, L(['Build your own', 'Bygg ett eget']), () => { G.close(); G.leave(); G.show('egen'); }, { kind: 'cream', icon: 'hammer' });
      // anmäl hålet (App Review 1.2): servern tar bort det direkt
      const ay = r.y + r.h - 76;
      (G.anchor ||= {}).egenAnmal = { x: r.x + r.w / 2 - 50, y: ay, w: 100, h: 18 };
      button(c, r.x + r.w / 2 - 50, ay, 100, 18, L(['Report hole', 'Anmäl hålet']), async () => {
        const a = await vanner.banaAnmal(d.kod);
        play(a.ok ? 'stang' : 'fel');
        say1(a.ok ? L(['Thanks. The hole has been removed.', 'Tack. Hålet är borttaget.']) : L(['Could not reach the server.', 'Kunde inte nå servern.']), a.ok ? undefined : 'bad');
        if (a.ok) { G.close(); G.leave(); }
      }, { kind: 'dark' });
    }
  };
}
