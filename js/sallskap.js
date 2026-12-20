// Spela tillsammans (s2 i apprapporten, 2026-12-20): 2–4 spelare turas om på samma telefon, 9 hål i en öppen del av
// parken, med poängtavla efter varje hål. Alla spelar med Gamla puttern, inga kottar, stjärnor eller utmaningar
// (sällskapsspelet påverkar inte sparfilen). Varje spelare spelar hela hålet innan telefonen lämnas vidare.
import { PAL, rect, drawBall } from './gfx.js';
import { text, para, LINE } from './font.js';
import { button, modal } from './ui.js';
import { G } from './app.js';
import { L } from './i18n.js';
import { AREAS, AREA_ORDER } from './data.js';
import { holesIn, areaOpen } from './state.js';
import { startHole } from './play.js';
import { play } from './sound.js';
import { MAX_STROKES } from './golf.js';

// spelarnas bollar och färger (bollarna finns i gfx.js BALLS)
export const SPELARE = [
  { skin: 'vit', col: '#f4f1e0', ink: '#5a4a3a' },
  { skin: 'glod', col: '#f0904a', ink: '#8a3a1a' },
  { skin: 'is', col: '#8fd0e8', ink: '#2c6890' },
  { skin: 'mossa', col: '#9ccf6a', ink: '#2f5a2a' },
];
export const spelarNamn = (i) => L(['Player {0}', 'Spelare {0}'], i + 1);

let P = null;   // { n, area, holes, hi, pi, score: [[slag per hål] per spelare] }
export const party = () => P;
const val = { n: 2, area: 'meadow' };

export const openAreas = () => AREA_ORDER.filter((a) => a === 'meadow' || areaOpen(a));

export function startParty(n, area) {
  P = { n, area, holes: holesIn(area).slice(0, 9), hi: 0, pi: 0, score: Array.from({ length: n }, () => []) };
  G.st8('sallskap_start'); G.st8('sallskap_' + n + '_spelare'); G.st8('sallskap_' + area);
  G.show('partyTurn');
}
export function endParty() { P = null; }
const total = (i) => P.score[i].reduce((s, v) => s + v, 0);
const parSum = (k) => P.holes.slice(0, k).reduce((s, h) => s + h.par, 0);

function playTurn() {
  const h = P.holes[P.hi], s = SPELARE[P.pi];
  startHole(h, { party: { name: spelarNamn(P.pi), col: s.col, skin: s.skin, nr: P.hi + 1, av: P.holes.length }, onDone: turnDone });
}
function turnDone(r) {
  if (!P) return;
  P.score[P.pi][P.hi] = Math.min(r.strokes, MAX_STROKES);
  if (P.pi < P.n - 1) { P.pi++; setTimeout(() => G.show('partyTurn'), 300); return; }
  // alla har spelat hålet: tavlan
  P.pi = 0; P.hi++;
  const slut = P.hi >= P.holes.length;
  if (slut) { G.st8('sallskap_klar'); play('trofe'); }
  setTimeout(() => G.show('partyBoard', { t0: G.t, slut }), 300);
}

// ---------- rutorna (registreras i screens.js M) ----------
export function registerParty(M) {
  // välj antal spelare och del av parken
  M.party = (c) => {
    const areas = openAreas();
    const r = modal(c, 222, 172 + Math.ceil(areas.length / 2) * 28, L(['Play together', 'Spela tillsammans']), G.close);
    let y = r.y;
    y += para(c, L(['2–4 players take turns on this phone. Nine holes, fewest strokes wins. Everyone plays with the Old Putter.', '2–4 spelare turas om på den här telefonen. Nio hål, minst antal slag vinner. Alla spelar med Gamla puttern.']), r.x + 2, y, r.w - 4, { color: PAL.wd3 }) * LINE + 6;
    text(c, L(['Players', 'Spelare']), r.x + 2, y, { color: PAL.for1 }); y += 11;
    const bw = Math.floor((r.w - 12) / 3);
    [2, 3, 4].forEach((n, i) => {
      const bx = r.x + i * (bw + 6);
      button(c, bx, y, bw, 26, String(n), () => { val.n = n; play('klick'); }, { kind: val.n === n ? 'green' : 'cream', scale: 2 });
    });
    y += 30;
    for (let i = 0; i < val.n; i++) { drawBall(c, r.x + 10 + i * 52, y + 4, SPELARE[i].skin, 1, 2); text(c, String(i + 1), r.x + 20 + i * 52, y + 1, { color: SPELARE[i].ink }); }
    y += 16;
    text(c, L(['Course', 'Bana']), r.x + 2, y, { color: PAL.for1 }); y += 11;
    if (!areas.includes(val.area)) val.area = 'meadow';
    const aw = Math.floor((r.w - 6) / 2);
    areas.forEach((a, i) => {
      const bx = r.x + (i % 2) * (aw + 6), by = y + Math.floor(i / 2) * 28;
      button(c, bx, by, aw, 24, L(AREAS[a].name), () => { val.area = a; play('klick'); }, { kind: val.area === a ? 'green' : 'cream' });
    });
    y += Math.ceil(areas.length / 2) * 28 + 4;
    button(c, r.x, r.y + r.h - 30, r.w, 28, L(['Start', 'Starta']), () => { G.close(); startParty(val.n, val.area); }, { kind: 'gold', icon: 'play', scale: 2 });
  };
  // lämna över telefonen
  M.partyTurn = (c) => {
    if (!P) { G.close(); return; }
    const s = SPELARE[P.pi], h = P.holes[P.hi];
    const r = modal(c, 210, 160, null, null);
    const cx = r.x + r.w / 2;
    drawBall(c, cx, r.y + 14 + Math.round(Math.sin(G.t * 5) * 2), s.skin, 1, 4);
    text(c, L(['{0}\'s turn', '{0}:s tur'], spelarNamn(P.pi)), cx, r.y + 34, { align: 'c', scale: 2, color: s.ink, outline: PAL.cr0 });
    text(c, L(['Hand the phone to {0}', 'Lämna telefonen till {0}'], spelarNamn(P.pi)), cx, r.y + 56, { align: 'c', color: PAL.wd3 });
    text(c, L(['Hole {0} of {1} · {2} · par {3}', 'Hål {0} av {1} · {2} · par {3}'], P.hi + 1, P.holes.length, L(h.name), h.par), cx, r.y + 70, { align: 'c', color: PAL.for1 });
    if (P.hi > 0) text(c, L(['{0} strokes so far', '{0} slag hittills'], total(P.pi)), cx, r.y + 83, { align: 'c', color: PAL.wd4 });
    button(c, r.x, r.y + r.h - 54, r.w, 28, L(['Putt!', 'Slå!']), () => { G.close(); playTurn(); }, { kind: 'gold', icon: 'play', scale: 2 });
    button(c, r.x + r.w / 2 - 40, r.y + r.h - 20, 80, 18, L(['Quit game', 'Avsluta']), () => { G.close(); endParty(); G.leave(); }, { kind: 'cream' });
  };
  // poängtavlan efter varje hål, och slutresultatet
  M.partyBoard = (c, d) => {
    if (!P) { G.close(); return; }
    const done = P.hi, n = P.n, slut = d.slut;
    const order = [...Array(n).keys()].sort((a, b) => total(a) - total(b) || a - b), best = total(order[0]);
    const vinnare = order.filter((i) => total(i) === best);
    const r = modal(c, 226, (slut ? 84 : 110) + n * 17, slut ? null : L(['Scoreboard', 'Poängtavla']), null);
    const cx = r.x + r.w / 2;
    let y = r.y;
    if (slut) {
      for (let i = 0; i < 14; i++) { const a = G.t * 1.2 + i * 0.45, rr = 46 + Math.sin(G.t * 3 + i) * 4; rect(c, cx + Math.cos(a) * rr, y + 10 + Math.sin(a) * rr * 0.35, 2, 2, [PAL.au1, PAL.gr3, PAL.wd0, PAL.rd1][i % 4]); }
      const vt = vinnare.length > 1 ? L(['It\'s a tie!', 'Oavgjort!']) : L(['{0} wins!', '{0} vinner!'], spelarNamn(vinnare[0]));
      text(c, vt, cx, y, { align: 'c', scale: 2, color: vinnare.length > 1 ? PAL.wd2 : SPELARE[vinnare[0]].ink, outline: PAL.cr0 });
      y += 22;
    }
    // tabellen: namn · ett fält per hål · summa
    const nameW = 52, sumW = 26, cw = Math.floor((r.w - nameW - sumW) / P.holes.length);
    text(c, L(['Hole', 'Hål'], 0), r.x + 2, y, { color: PAL.wd4 });
    P.holes.forEach((h, k) => text(c, String(k + 1), r.x + nameW + k * cw + cw / 2, y, { align: 'c', color: k < done ? PAL.for1 : PAL.cr4 }));
    text(c, L(['Tot', 'Tot']), r.x + r.w - sumW / 2, y, { align: 'c', color: PAL.for1 });
    y += 10;
    text(c, 'Par', r.x + 2, y, { color: PAL.wd4 });
    P.holes.forEach((h, k) => text(c, String(h.par), r.x + nameW + k * cw + cw / 2, y, { align: 'c', color: PAL.wd4 }));
    text(c, String(parSum(done)), r.x + r.w - sumW / 2, y, { align: 'c', color: PAL.wd4 });
    y += 11;
    for (let i = 0; i < n; i++) {
      const s = SPELARE[i], lead = vinnare.includes(i) && done > 0;
      rect(c, r.x, y - 2, r.w, 15, lead ? 'rgba(242,211,75,0.28)' : i % 2 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.12)');
      drawBall(c, r.x + 5, y + 4, s.skin, 1, 1);
      text(c, String(i + 1), r.x + 12, y + 1, { color: s.ink });
      if (lead) text(c, '★', r.x + 22, y + 1, { color: PAL.au2 });
      P.holes.forEach((h, k) => {
        const v = P.score[i][k]; if (v == null) return;
        const col = v === 1 ? '#c46a2b' : v < h.par ? PAL.gr0 : v === h.par ? PAL.for1 : PAL.rd2;
        text(c, String(v), r.x + nameW + k * cw + cw / 2, y + 1, { align: 'c', color: col });
      });
      const tt = total(i);
      text(c, String(tt), r.x + r.w - sumW / 2, y + 1, { align: 'c', color: s.ink });
      y += 17;
    }
    y += 2;
    if (!slut) {
      const lead = order[0], sec = order[1], gap = total(sec) - total(lead);
      text(c, gap === 0 ? L(['Neck and neck!', 'Jämnt skägg!']) : L(['{0} leads by {1}', '{0} leder med {1}'], spelarNamn(lead), gap), cx, y, { align: 'c', color: PAL.wd3 });
      button(c, r.x, r.y + r.h - 50, r.w, 26, L(['Next hole', 'Nästa hål']), () => { G.close(); G.show('partyTurn'); }, { kind: 'gold', icon: 'next' });
      button(c, r.x + r.w / 2 - 40, r.y + r.h - 20, 80, 18, L(['Quit game', 'Avsluta']), () => { G.close(); endParty(); G.leave(); }, { kind: 'cream' });
    } else {
      const half = (r.w - 6) >> 1;
      button(c, r.x, r.y + r.h - 28, half, 26, L(['Play again', 'Spela igen']), () => { const { n: nn, area } = P; G.close(); startParty(nn, area); }, { kind: 'gold', icon: 'retry' });
      button(c, r.x + half + 6, r.y + r.h - 28, half, 26, L(['Home', 'Hem']), () => { G.close(); endParty(); G.leave(); }, { kind: 'cream', icon: 'home' });
    }
  };
}
export const _party = () => P;
export const _playTurn = () => playTurn();
export const _partyVal = val;
