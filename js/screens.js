// Startskärmen, parkkartan och alla rutor (resultat, butik, boden, dagens belöning, kompisar, veckoturneringen,
// inställningar, fler spel, guiden). Allt i spelets eget formspråk: träskyltar, näver, mossa och kottar.
import { V, PAL, rect, panel, icon, draw, iconBig, SPR, drawBall, glow, hash2, fillPat, mixc, BALLS } from './gfx.js';
import { text, para, wrap, textW, LINE } from './font.js';
import { hit, button, iconButton, modal, scroll, endScroll } from './ui.js';
import { G, say1 } from './app.js';
import { L, LANG, setLang } from './i18n.js';
import { AREAS, AREA_ORDER, CLUBS, CLUB_ORDER, BALL_INFO, BALL_ORDER, TRAIL_INFO, TRAIL_ORDER, GIFTS, MORE, CUP_PRIZE } from './data.js';
import { S, persist, today, addDays, weekOf, streakNow, streakAtRisk, freezeLeft, giftReady, takeGift, owns, season, PRODUCTS, ORDER, nick, rollNick, rank, holesIn, starsIn, doneIn, areaState, repairArea, nextHole, nextGoal, hasItem, buyItem, bagOffer, totalStars } from './state.js';
import { play, soundOn, musicOn, setMusic, setSfx } from './sound.js';
import { startHole, swapGhost } from './play.js';
import { buy, restore, priceText, synlig } from './shop.js';
import { notisOn, setNotis, askOnce, declineAsk } from './notify.js';
import { vanner } from './vanner.js';
import { APP_STORE_ID, VERSION, WEB } from './config.js';
import { dailyHole, dayNumber } from './daily.js';
import { strToShots } from './golf.js';
import { drawHomeScene, drawLogo, drawAreaArt } from './vista.js';
import { drawMoss, drawMossGuide } from './folk.js';
import { isWinter } from './winter.js';
import { CH_CONES, chMask, chBox } from './utmaning.js';
import { registerParty, party, endParty } from './sallskap.js';
import { registerBy, byOpen, byBuilt, byCanBuild, villageHit, BYGGEN } from './by.js';
import { registerEgen } from './egen.js';

const openUrl = (u) => { try { window.open(u, '_blank'); } catch { /* ok */ } };
function countdown() { const d = new Date(), m = new Date(d); m.setHours(24, 0, 0, 0); const s = Math.max(0, Math.floor((m - d) / 1000)); const p = (n) => String(n).padStart(2, '0'); return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; }
function stars(c, n, x, y, max = 3) { for (let i = 0; i < max; i++) text(c, i < n ? '★' : '☆', x + i * 9, y, { color: i < n ? PAL.au2 : PAL.cr3 }); }
function bar(c, x, y, w, f, col = PAL.au1) { rect(c, x, y, w, 7, PAL.for0); rect(c, x + 1, y + 1, w - 2, 5, PAL.for2); const k = Math.round((w - 2) * Math.max(0, Math.min(1, f))); rect(c, x + 1, y + 1, k, 5, col); rect(c, x + 1, y + 1, k, 1, mixc(col, '#fff6c8', 0.5)); rect(c, x + 1, y + 5, k, 1, mixc(col, '#2a1c3e', 0.3)); }
const anchor = (k, x, y, w, h) => { (G.anchor ||= {})[k] = { x, y, w, h }; };

// ---------- att spela ----------
export function playHole(h) {
  endParty();
  const rec = S.holes[h.id], shots = rec?.shots ? strToShots(rec.shots) : [];
  const mine = shots.length ? { name: L(['Your best', 'Ditt bästa']), shots, slag: rec.best } : null;
  // en kompis som klarat hålet lika bra eller bättre springer som spökboll i stället (s5)
  const kompis = (f) => (f && f.spok && f.slag && (!mine || f.slag <= mine.slag) ? { name: f.namn || '?', shots: strToShots(f.spok), slag: f.slag } : null);
  const g0 = kompis(vanner.rekordCachad(h.id));
  startHole(h, { ghost: g0 || mine, onDone: (r) => G.onHoleDone(r) });
  vanner.rekord(h.id).then((f) => { const g = kompis(f); if (g && (!g0 || g.slag !== g0.slag || g.name !== g0.name)) swapGhost(h.id, g); }).catch(() => {});
}
export function playDaily(ghost = null, date = today()) {
  endParty();
  const h = dailyHole(date);
  if (!ghost && date === today()) { const g = bestFriendGhost(); if (g) ghost = g; }
  if (!ghost && S.daily[date]?.shots) ghost = { name: L(['Your try', 'Ditt försök']), shots: strToShots(S.daily[date].shots) };
  startHole(h, { daily: date, ghost, onDone: (r) => G.onDailyDone(r) });
}
function bestFriendGhost() {
  const list = (vanner.cachad?.()?.vanner || []).filter((f) => f.idag?.spok);
  if (!list.length) return null;
  list.sort((a, b) => (a.idag.slag || 99) - (b.idag.slag || 99));
  const f = list[0];
  return { name: f.namn || '?', shots: strToShots(f.idag.spok) };
}

// ---------- startskärmen ----------
// Utsikten (himmel, berg, skog, ängen med greenen, stugan, banvakten och mossfolket) och loggans träskylt målas i
// js/vista.js; figurerna kommer från js/folk.js.
export function drawHome(c, dt) {
  const x = V.cx, w = V.cw, t = G.t;
  const ph = 204, py = V.H - V.bot - ph - 4, logoBot = V.top + 56;
  const horizon = Math.round(Math.max(logoBot + 40, Math.min(py - 46, logoBot + (py - logoBot) * 0.42)));
  const HL = drawHomeScene(c, t, { W: V.W, H: V.H, x, w, horizon, py, logoBot, ball: S.ball });
  // mossfolkets by (s6): skylten vid stugan öppnar byn, och första gången byn öppnas visas den direkt
  if (HL && byOpen()) {
    const vh = villageHit(HL); hit(vh.x, vh.y, vh.w, vh.h, () => G.show('by')); anchor('by', vh.x, vh.y, vh.w, vh.h);
    if (!S.seen.byIntro && !G.modal && !G.guide) { S.seen.byIntro = 1; persist(); G.show('by', { intro: 1 }); G.st8('by_oppnad'); }
  }
  // loggan på en hängande, snidad träskylt
  const ly = V.top + 8, lw = Math.min(w - 16, 200), lx = Math.round(V.W / 2 - lw / 2);
  drawLogo(c, lx, ly, lw, 46, t);
  // panelen
  panel(c, x + 4, py, w - 8, ph, 'moss');
  const ix = x + 10, iw = w - 20;
  // nästa mål
  const goal = nextGoal(), sn = streakNow();
  // flamman: dagar i rad med dagens hål (står i klartext, en ny spelare förstår inte en ensam siffra)
  const stxt = L([sn === 1 ? '{0} day in a row' : '{0} days in a row', sn === 1 ? '{0} dag i rad' : '{0} dagar i rad'], sn);
  icon(c, 'flame', ix - 2, py + 4); text(c, stxt, ix + 15, py + 9, { color: sn ? PAL.au1 : PAL.cr4 });
  icon(c, 'kotte', ix + iw - 50, py + 4 + coneBump()); text(c, String(conesShown()), ix + iw - 32, py + 9 + coneBump(), { color: PAL.au0 });
  anchor('cones', ix + iw - 50, py + 4, 16, 16);
  if (streakAtRisk() && !S.daily[today()]) text(c, L(['at risk!', 'i fara!']), ix + 19 + textW(stxt), py + 9, { color: PAL.rd0 });
  let gtxt = '', gf = 0;
  if (goal.kind === 'repair') { gtxt = L(['Repair {0}: {1}/{2}', 'Laga {0}: {1}/{2}'], L(AREAS[goal.area].name), Math.min(S.cones, goal.cost), goal.cost); gf = S.cones / goal.cost; }
  else if (goal.kind === 'finish') { gtxt = L(['Finish {0}: {1} holes left', 'Klara {0}: {1} hål kvar'], L(AREAS[goal.area].name), goal.left); gf = doneIn(goal.area) / holesIn(goal.area).length; }
  else if ((goal.kind === 'soon' || goal.kind === 'all') && byOpen() && byBuilt() < BYGGEN.length) { gtxt = L(['Moss Folk Village: {0}/{1} built', 'Mossfolkets by: {0}/{1} byggt'], byBuilt(), BYGGEN.length); gf = byBuilt() / BYGGEN.length; }
  else if (goal.kind === 'soon' || goal.kind === 'all') { gtxt = L(['All open parts repaired! ★ {0}', 'Alla öppna delar lagade! ★ {0}'], totalStars()); gf = 1; }
  const goalBy = (goal.kind === 'soon' || goal.kind === 'all') && byOpen() && byBuilt() < BYGGEN.length;
  text(c, gtxt, ix, py + 23, { color: PAL.cr1 });
  bar(c, ix, py + 34, iw, gf);
  hit(ix, py + 20, iw, 22, () => (goalBy ? G.show('by') : G.go('map')));
  let y = py + 46;
  // huvudknappen: nästa hål; när allt är spelat «Laga …» om kottarna räcker, annars det hål som ger flest nya stjärnor
  const nh = nextHole(), canFix = !nh && goal.kind === 'repair' && S.cones >= goal.cost, rh = !nh && !canFix ? replayHole() : null;
  if (goal.kind === 'repair' && S.cones >= goal.cost && !S.seen['lagakan_' + goal.area]) { S.seen['lagakan_' + goal.area] = 1; persist(); G.st8('laga_kan'); G.st8('laga_kan_' + goal.area); }
  const byB = !nh && !canFix && goal.kind !== 'repair' && byCanBuild() ? BYGGEN.find((b) => !S.by?.[b.id] && S.cones >= b.cost) : null;
  const main = byB ? { t: L(['Build in the village', 'Bygg i byn']), ic: 'hammer', go: () => G.show('by'), sub: `${L(byB.name)} · ${L(['{0} pinecones', '{0} kottar'], byB.cost)}` }
    : nh ? { t: L(['Play', 'Spela']), ic: 'play', go: () => playHole(nh), sub: `${L(AREAS[nh.area].name)} · ${L(['hole {0}', 'hål {0}'], nh.n)} · ${L(nh.name)}` }
    : canFix ? { t: L(['Repair {0} · {1}', 'Laga {0} · {1}'], L(AREAS[goal.area].name), goal.cost), ic: 'hammer', go: () => { G.go('map'); doRepair(goal.area); }, sub: L(['Nine new holes and a gift from the moss folk', 'Nio nya hål och en gåva från mossfolket']) }
    : rh ? { t: L(['Replay', 'Spela om']), ic: 'play', go: () => playHole(rh), sub: `${L(rh.name)} · ${'★'.repeat(S.holes[rh.id]?.stars || 0)}${'☆'.repeat(3 - (S.holes[rh.id]?.stars || 0))} · ${L(['more pinecones', 'fler kottar'])}` }
    : { t: L(['Park map', 'Parkkartan']), ic: 'play', go: () => G.go('map'), sub: L(['Replay holes for more stars', 'Spela om hål för fler stjärnor']) };
  button(c, ix, y, iw, 32, main.t, main.go, { kind: 'gold', icon: main.ic, scale: 2, dot: canFix || !!byB });
  anchor('play', ix, y, iw, 32);
  y += 34;
  text(c, main.sub, x + w / 2, y, { align: 'c', color: PAL.cr2 });
  y += 12;
  const done = S.daily[today()];
  button(c, ix, y, iw, 26, done ? L([done.strokes === 1 ? 'Today\'s hole: {0} stroke ✓' : 'Today\'s hole: {0} strokes ✓', 'Dagens hål: {0} slag ✓'], done.strokes) : L(['Today\'s hole', 'Dagens hål']), () => { if (done) G.show('daily'); else playDaily(); }, { kind: done ? 'green' : 'wood', icon: done ? 'check' : 'sun', dot: !done });
  anchor('daily', ix, y, iw, 26);
  y += 28;
  const wint = isWinter(today());
  text(c, done ? L(['New hole in {0}', 'Nytt hål om {0}'], countdown()) : wint ? L(['Winter park · snow and slippery ice · No. {0}', 'Vinterparken · snö och hal is · nr {0}'], dayNumber(today())) : L(['No. {0} · same for everyone · race your friends', 'Nr {0} · samma för alla · tävla mot vännerna'], dayNumber(today())), x + w / 2, y, { align: 'c', color: wint && !done ? '#c2d1df' : PAL.cr2 });
  y += 13;
  // spela tillsammans: 2–4 spelare på samma telefon (s2)
  button(c, ix, y, iw, 22, L(['Play together · 2–4 players', 'Spela tillsammans · 2–4 spelare']), () => G.show('party'), { kind: 'cream', icon: 'friends' });
  anchor('party', ix, y, iw, 22);
  y += 26;
  const btns = [['gift', () => G.show('gift'), giftReady(), 'gift'], ['map', () => G.go('map'), false, 'map'], ['shop', () => G.show('shop'), bagOffer(), 'shop'], ['trophy', () => G.show('cup'), false, 'cup'], ['friends', () => G.show('friends'), false, 'friends'], ['settings', () => G.show('settings'), false, 'settings']];
  const gap = Math.floor((iw - btns.length * 26) / (btns.length - 1));
  const names = { gift: ['Gift', 'Gåva'], map: ['Map', 'Karta'], shop: ['Shop', 'Butik'], cup: ['Cup', 'Tävling'], friends: ['Friends', 'Vänner'], settings: ['Menu', 'Meny'] };
  btns.forEach(([ic, fn, dt2, k], i) => {
    const bx = ix + i * (26 + gap);
    iconButton(c, bx, y, ic, fn, { size: 26, dot: dt2 }); anchor(k, bx, y, 26, 26);
    // texten under ikonen hör till knappen (trycket på texten räknas också)
    text(c, L(names[k]), bx + 13, y + 29, { align: 'c', color: PAL.cr2 });
    hit(bx - 2, y + 28, 30, 10, fn);
  });
  // väskan: startpaketet med nedräkning
  if (bagOffer() && !G.modal) {
    const left = Math.max(0, S.bagUntil - Date.now()), hh = Math.floor(left / 3600e3), mm = Math.floor(left / 60e3) % 60;
    const bw = 116, bx = x + w - bw - 6, by2 = horizon + 4;
    panel(c, bx, by2, bw, 26, 'birch');
    icon(c, 'shop', bx + 3, by2 + 5);
    text(c, L(['Ranger\'s Bag', 'Banvaktens väska']), bx + 21, by2 + 4, { color: PAL.wd3 });
    text(c, L(['{0} h {1} min left', '{0} h {1} min kvar'], hh, mm), bx + 21, by2 + 14, { color: PAL.rd2 });
    hit(bx, by2, bw, 26, () => G.show('shop', { from: 'skylt', mark: 'vaska' }));
  }
  guideHome(c);
}

// hålet som ger flest nya stjärnor att spela om: färst stjärnor, i den senast öppnade delen först
function replayHole() {
  let best = null, bs = 3;
  for (const a of [...AREA_ORDER].reverse()) {
    if (areaState(a) !== 'open') continue;
    for (const h of holesIn(a)) { const st = S.holes[h.id]?.stars ?? 0; if (st < bs) { bs = st; best = h; } }
  }
  return best;
}

// ---------- guiden (steg 3–5 på startskärmen; 1–2 är på första hålet) ----------
// Varje steg pekar på en riktig knapp och går vidare först när spelaren trycker på just den (grundregel 1c):
// trycket gör det knappen alltid gör (spelar hålet, öppnar kartan …) och guiden fortsätter när man är tillbaka.
const GUIDE = {
  3: { a: 'play', t: ['Sink the ball in few strokes: 1 to 3 stars, and stars give pinecones.', 'Sänk bollen på få slag: 1 till 3 stjärnor, och stjärnorna ger kottar.'], k: ['Tap Play', 'Tryck på Spela'],
    go: () => { const nh = nextHole(); if (nh) playHole(nh); else G.go('map'); } },
  4: { a: 'map', t: ['Pinecones repair the next part of the park: the bridge, the mine, the ruins.', 'Kottarna lagar nästa del av parken: bron, gruvan, ruinen.'], k: ['Tap the map', 'Tryck på kartan'],
    go: () => G.go('map') },
  5: { a: 'daily', t: ['Today\'s hole is the same for everyone. Race your friends\' ghost balls!', 'Dagens hål är samma för alla. Tävla mot vännernas spökbollar!'], k: ['Tap Today\'s hole', 'Tryck på Dagens hål'],
    go: () => { if (S.daily[today()]) G.show('daily'); else playDaily(); } },
  6: { a: 'gift', t: ['Come back every day for a gift. Day 7 brings a new ball.', 'Kom tillbaka varje dag för en gåva. Dag 7 ger en ny boll.'], k: ['Tap the gift', 'Tryck på gåvan'],
    go: () => G.show('gift') },
};
function guideHome(c) {
  const g = GUIDE[G.guide];
  if (!g || G.modal) return;
  const a = G.anchor?.[g.a];
  if (!a) { G.guideNext(G.guide + 1); return; }
  // mörkt runt omkring, knappen själv syns med en blinkande ram
  const dim = 'rgba(8,16,10,0.68)';
  if (a) {
    const x0 = a.x - 4, y0 = a.y - 4, x1 = a.x + a.w + 4, y1 = a.y + a.h + 4;
    rect(c, 0, 0, V.W, y0, dim); rect(c, 0, y1, V.W, V.H - y1, dim); rect(c, 0, y0, x0, y1 - y0, dim); rect(c, x1, y0, V.W - x1, y1 - y0, dim);
    const col = Math.floor(G.t * 3) % 2 ? PAL.au1 : PAL.cr0;
    rect(c, x0, y0, x1 - x0, 2, col); rect(c, x0, y1 - 2, x1 - x0, 2, col); rect(c, x0, y0, 2, y1 - y0, col); rect(c, x1 - 2, y0, 2, y1 - y0, col);
  } else rect(c, 0, 0, V.W, V.H, dim);
  const tw = Math.min(V.cw - 20, 210), tx = Math.round(V.W / 2 - tw / 2), ty = a && a.y > V.H / 2 ? Math.max(V.top + 60, a.y - 84) : (a ? a.y + a.h + 10 : V.H / 2);
  panel(c, tx, ty, tw, 66, 'birch');
  drawMossGuide(c, tx + 12, ty + 25, G.t);
  para(c, L(g.t), tx + 24, ty + 6, tw - 30, { color: PAL.for1 });
  text(c, `${G.guide - 2}/4`, tx + 8, ty + 50, { color: PAL.pa4 });
  // vad spelaren ska göra, i stället för en «Nästa»-knapp
  text(c, L(g.k), tx + 26, ty + 50, { color: Math.floor(G.t * 2) % 2 ? PAL.rd2 : PAL.wd3 });
  button(c, tx + tw - 62, ty + 44, 56, 18, L(['Skip', 'Hoppa över']), () => G.guideSkip(), { kind: 'cream' });
  // pilen mot knappen guppar
  const ax = Math.round(a.x + a.w / 2), above = ty < a.y, bob = Math.round(Math.sin(G.t * 6) * 1.5);
  for (let i = 0; i < 6; i++) rect(c, ax - (above ? 5 - i : i), (above ? ty + 66 + i : ty - 6 + i) + bob, 1 + 2 * (above ? 5 - i : i), 1, PAL.cr1);
  hit(0, 0, V.W, V.H, null, { quiet: true });
  // bara den utpekade knappen går att trycka på (sist anmäld får trycket)
  hit(a.x - 4, a.y - 4, a.w + 8, a.h + 8, () => { const step = G.guide; G.guideNext(step + 1); g.go(); });
}

// ---------- parkkartan ----------
function header(c, title, onBack) {
  const y = V.top + 2;
  panel(c, 2, y, V.W - 4, 26, 'plank');
  iconButton(c, V.cx + 6, y + 3, 'back', onBack, { size: 20 });
  text(c, title, V.W / 2, y + 9, { align: 'c', color: PAL.cr0, shadow: PAL.wd4 });
  icon(c, 'kotte', V.cx + V.cw - 46, y + 5); text(c, String(conesShown()), V.cx + V.cw - 10, y + 9, { align: 'r', color: PAL.au0, shadow: PAL.wd4 });
  anchor('cones', V.cx + V.cw - 46, y + 5, 16, 16);
  return y + 30;
}
// parkdelens vinjett (js/vista.js): målad i delens egen stil; trasig, låst eller under bygge syns i bilden
function areaArt(c, a, x, y, w, h, t) {
  const B = G.build;
  if (!B || B.a !== a || G.t - B.t > BUILD) { drawAreaArt(c, a, areaState(a), x, y, w, h, t); return; }
  // lagningen: den nya bilden byggs upp planka för planka från vänster, med damm och en mossgubbe som hamrar
  const k = Math.min(1, (G.t - B.t) / (BUILD - 0.25)), pl = 7, n = Math.ceil(w / pl), done = Math.floor(k * n);
  drawAreaArt(c, a, 'repair', x, y, w, h, t);
  c.save(); c.beginPath(); c.rect(x, y, done * pl, h); c.clip(); drawAreaArt(c, a, 'open', x, y, w, h, t); c.restore();
  const fx = x + Math.min(w, done * pl);
  if (k < 1) {
    for (let i = 0; i < 8; i++) { const r = hash2(i, Math.floor(G.t * 12)); rect(c, fx - 4 + (r % 9), y + h - 6 - ((r >> 4) % 14), 2, 2, i % 2 ? PAL.pa2 : PAL.cr3); }
    drawMoss(c, fx, y + h - 2, { kind: 'sprout', t: G.t * 3, cheer: true, seed: 2, shadow: false });
  }
}
const BUILD = 1.5;
export function drawMap(c) {
  fillPat(c, 'forest', 0, 0, V.W, V.H);
  const y0 = header(c, L(['Park map', 'Parkkartan']), () => G.go('home'));
  const x = V.cx + 4, w = V.cw - 8;
  const goal = nextGoal();
  const gt = goal.kind === 'repair' ? (goal.need > 0 ? L(['Next: {0} more pinecones to repair {1}', 'Nästa: {0} kottar till för att laga {1}'], goal.need, L(AREAS[goal.area].name)) : L(['You can repair {0} now!', 'Du kan laga {0} nu!'], L(AREAS[goal.area].name))) : goal.kind === 'finish' ? L(['Next: finish {0} ({1} holes left)', 'Nästa: klara {0} ({1} hål kvar)'], L(AREAS[goal.area].name), goal.left) : L(['The whole park is open!', 'Hela parken är öppen!']);
  panel(c, x, y0, w, 18, 'birch'); text(c, gt, V.W / 2, y0 + 5, { align: 'c', color: PAL.for1 });
  const ly = y0 + 22, cardH = 74;
  const off = scroll(c, 'map', x, ly, w, V.H - V.bot - ly - 4, (AREA_ORDER.length + 1) * (cardH + 6));
  AREA_ORDER.forEach((a, i) => {
    const yy = ly + i * (cardH + 6) - off, A = AREAS[a], st = areaState(a);
    if (yy > V.H || yy + cardH < ly) return;
    panel(c, x, yy, w, cardH, st === 'open' ? 'plank' : 'moss');
    areaArt(c, a, x + 4, yy + 4, 70, cardH - 8, G.t);
    const tx = x + 80, tw = w - 86;
    text(c, L(A.name), tx, yy + 6, { color: st === 'open' ? PAL.cr0 : PAL.cr2, shadow: PAL.wd4 });
    if (st === 'open') {
      const n = holesIn(a).length;
      stars(c, 1, tx, yy + 18, 1); text(c, `${starsIn(a)}/${n * 3}`, tx + 11, yy + 18, { color: PAL.au0 });
      text(c, L(['{0}/{1} holes', '{0}/{1} hål'], doneIn(a), n), tx + 50, yy + 18, { color: PAL.cr1 });
      bar(c, tx, yy + 30, tw, doneIn(a) / Math.max(1, n), PAL.gr3);
      button(c, tx, yy + cardH - 26, tw, 20, L(['Holes', 'Hålen']), () => G.show('area', a), { kind: 'gold', icon: 'play' });
    } else if (st === 'repair') {
      para(c, L(A.broken), tx, yy + 18, tw, { color: PAL.rd0 });
      bar(c, tx, yy + 32, tw, S.cones / A.cost, PAL.au1);
      const ok = S.cones >= A.cost;
      button(c, tx, yy + cardH - 26, tw, 20, ok ? L(['Repair · {0}', 'Laga · {0}'], A.cost) : L(['{0}/{1} pinecones', '{0}/{1} kottar'], S.cones, A.cost), () => doRepair(a), { kind: ok ? 'gold' : 'wood', icon: ok ? 'hammer' : 'kotte', dot: ok });
    } else if (st === 'locked') {
      icon(c, 'lock', tx, yy + 18);
      para(c, L(['Finish the part before first.', 'Klara delen före först.']), tx + 18, yy + 20, tw - 18, { color: PAL.cr2 });
      text(c, L(['Repair: {0} pinecones', 'Lagning: {0} kottar'], A.cost), tx, yy + cardH - 18, { color: PAL.cr3 });
    } else {
      para(c, L(['Coming in an update. The moss folk are still building.', 'Kommer i en uppdatering. Mossfolket bygger fortfarande.']), tx, yy + 18, tw, { color: PAL.cr3 });
    }
    hit(x, yy, w, cardH - 28, () => { if (st === 'open') G.show('area', a); else if (st === 'repair') doRepair(a); else say1(L(A.blurb)); });
  });
  // sist: bygg ett eget hål och spela vännernas (s8)
  {
    const yy = ly + AREA_ORDER.length * (cardH + 6) - off;
    if (yy < V.H && yy + cardH > ly) {
      panel(c, x, yy, w, cardH, 'birch');
      egenBild(c, x + 4, yy + 4, 70, cardH - 8);
      const tx = x + 80, tw = w - 86, hw = Math.floor((tw - 4) / 2);
      text(c, L(['Build your own hole', 'Bygg ett eget hål']), tx, yy + 6, { color: PAL.wd3 });
      para(c, L(['Share it with friends as a code', 'Dela det med kompisarna som en kod']), tx, yy + 18, tw, { color: PAL.for1 });
      button(c, tx, yy + cardH - 26, hw, 20, L(['Build', 'Bygg']), () => G.show('egen'), { kind: 'gold', icon: 'hammer' });
      button(c, tx + hw + 4, yy + cardH - 26, hw, 20, L(['Code', 'Kod']), () => G.show('egenKod'), { kind: 'cream', icon: 'friends' });
      anchor('egenBygg', tx, yy + cardH - 26, hw, 20); anchor('egenKodKnapp', tx + hw + 4, yy + cardH - 26, hw, 20);
    }
  }
  endScroll(c);
}
// kartbilden till «Bygg ett eget hål»: spelarens eget rutnät i miniatyr
function egenBild(c, x, y, w, h) {
  rect(c, x, y, w, h, PAL.for2);
  const k = S.egen?.karta, s = 3, ox = x + Math.floor((w - 18 * s) / 2), oy = y + Math.floor((h - 22 * s) / 2);
  const col = { L: PAL.wd1, m: PAL.rd1, w: PAL.wa2, s: PAL.sa1, o: PAL.st1, S: PAL.cr0, O: PAL.ink };
  const at = (i, j) => (k ? k[2 + j]?.[3 + i] : (i > 1 && i < 16 && j > 1 && j < 20 ? (i === 9 && j === 4 ? 'O' : i === 9 && j === 17 ? 'S' : j === 11 && i > 4 && i < 13 ? 'L' : '.') : '#')) || '#';
  for (let j = 0; j < 22; j++) for (let i = 0; i < 18; i++) {
    const ch = at(i, j), X = ox + i * s, Y = oy + j * s;
    if (ch === '#') {   // skogen: glesa granar, och ett räcke runt gräset
      if ([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([a, b]) => at(i + a, j + b) !== '#')) { rect(c, X, Y, s, s, PAL.wd2); rect(c, X, Y, s, 1, PAL.wd0); continue; }
      if (hash2(i, j, 4) % 3 === 0) { rect(c, X + 1, Y - 1, 1, 1, PAL.gr1); rect(c, X, Y, 3, 2, PAL.for4); rect(c, X, Y, 1, 1, PAL.gr0); } continue;
    }
    rect(c, X, Y, s, s, (j >> 1) & 1 ? PAL.gr2 : '#66a64c');
    if (!col[ch]) continue;
    rect(c, X, Y, s, s, col[ch]); rect(c, X, Y, s, 1, mixc(col[ch], '#fff0c0', 0.35));
    if (ch === 'O') { rect(c, X + 1, Y - 6, 1, 7, PAL.cr0); rect(c, X + 2, Y - 6, 4, 3, PAL.rd1); }
  }
  rect(c, x - 1, y - 1, w + 2, 1, '#2a160a'); rect(c, x - 1, y + h, w + 2, 1, '#2a160a'); rect(c, x - 1, y, 1, h, '#2a160a'); rect(c, x + w, y, 1, h, '#2a160a');
}
function doRepair(a) {
  const A = AREAS[a];
  if (S.cones < A.cost) {
    if (S.days.length >= 2) G.show('shop', { from: 'laga', mark: 'kottpase', pitch: L(['Only {0} pinecones left to repair {1}!', 'Bara {0} kottar kvar för att laga {1}!'], A.cost - S.cones, L(A.name)) });
    else say1(L(['Earn pinecones by sinking balls in few strokes.', 'Tjäna kottar genom att sänka bollen på få slag.']));
    return;
  }
  const gift = repairArea(a);
  if (!gift) return;
  play('laga'); setTimeout(() => play('laga', 0.7), 500); setTimeout(() => play('upplast'), 1100);
  G.st8('laga_' + a);
  G.build = { a, t: G.t };   // kartan visar bygget (areaArt) innan rutan kommer
  const what = gift.club ? L(CLUBS[gift.club].name) : gift.ball ? L(BALL_INFO[gift.ball].name) : '';
  setTimeout(() => G.show('reward', { icon: 'hammer', title: L(['{0} repaired!', '{0} är lagad!'], L(A.name)), body: L(['Nine new holes are open.', 'Nio nya hål är öppna.']) + (what ? ' ' + L(['The moss folk give you: {0}.', 'Mossfolket ger dig: {0}.'], what) : ''), happy: 'laga' }), BUILD * 1000);
}

// ---------- rutorna ----------
export const M = {};
registerParty(M);
registerBy(M);
registerEgen(M);
// ---------- kottarna flyger till räknaren (startskärmen och spelskärmen anmäler G.anchor.cones) ----------
const FLY = 0.75;
export function flyCones(n, x, y) { if (n > 0) G.fly = { n, x, y, t: G.t }; }
const flyK = () => (G.fly ? Math.min(1, (G.t - G.fly.t) / FLY) : 1);
// räknaren visar kottarna först när de har kommit fram
export const conesShown = () => S.cones - (G.fly ? Math.round(G.fly.n * (1 - flyK())) : 0);
export const coneBump = () => (G.coneBump && G.t - G.coneBump < 0.18 ? -2 : 0);
function drawFly(c) {
  const F = G.fly; if (!F) return;
  const a = G.anchor?.cones, k = flyK();
  if (k >= 1 || !a) { G.fly = null; G.coneBump = G.t; play('kotte', 0.6); return; }
  const n = Math.min(6, Math.max(2, Math.ceil(F.n / 5))), tx = a.x + 8, ty = a.y + 8;
  for (let i = 0; i < n; i++) {
    const q = Math.max(0, Math.min(1, k * 1.35 - i * 0.07)); if (q <= 0 || q >= 1) continue;
    const e = q * q, x = F.x + (tx - F.x) * e, y = F.y + (ty - F.y) * e - Math.sin(q * Math.PI) * 24;
    draw(c, SPR.kotte(), Math.round(x - 8), Math.round(y - 8));
  }
}
export function drawFlyOn(c) { drawFly(c); }

// en ny ruta glider upp och tonas in på 0,15 s (hela bildpunkter, så pixlarna förblir skarpa); slöjan tonas in
let popKey = null, popT = 0;
export function drawModal(c) {
  const f = M[G.modal];
  if (!f) { G.close(); return; }
  if (popKey !== G.modal) { popKey = G.modal; popT = G.t; }
  const k = Math.min(1, (G.t - popT) / 0.15);
  if (k >= 1) { f(c, G.mdata || {}); return; }
  const e = 1 - (1 - k) * (1 - k);
  c.save(); c.globalAlpha = 0.25 + 0.75 * e; c.translate(0, Math.round((1 - e) * 14));
  f(c, G.mdata || {});
  c.restore();
}
export const _modalClosed = () => { popKey = null; };

M.area = (c, a) => {
  const A = AREAS[a], list = holesIn(a);
  const bl = wrap(L(A.blurb), Math.min(236, V.cw - 8) - 16).length;
  const r = modal(c, 236, 18 + bl * LINE + 4 + 3 * 68 + 2, L(A.name), G.close);
  para(c, L(A.blurb), r.x + 2, r.y, r.w - 4, { color: PAL.wd3 });
  const cw = Math.floor((r.w - 8) / 3), ch = 64, y0 = r.y + bl * LINE + 4;
  const firstOpen = list.findIndex((h) => !S.holes[h.id]);
  list.forEach((h, i) => {
    const cx = r.x + (i % 3) * (cw + 4), cy = y0 + Math.floor(i / 3) * (ch + 4), rec = S.holes[h.id];
    const open = !!rec || i === firstOpen || i === 0;
    panel(c, cx, cy, cw, ch, open ? 'plank' : 'moss');
    text(c, String(h.n), cx + cw / 2, cy + 5, { align: 'c', scale: 2, color: open ? PAL.au1 : PAL.cr4, shadow: PAL.wd4 });
    if (open) { text(c, L(['par {0}', 'par {0}'], h.par), cx + cw / 2, cy + 26, { align: 'c', color: PAL.cr1 }); stars(c, rec?.stars || 0, cx + cw / 2 - 13, cy + 38); if (rec) text(c, L(['best {0}', 'bäst {0}'], rec.best), cx + cw / 2, cy + 50, { align: 'c', color: PAL.au0 }); else if (i === firstOpen) text(c, L(['new', 'nytt'], 0), cx + cw / 2, cy + 50, { align: 'c', color: PAL.gr4 }); }
    else icon(c, 'lock', cx + cw / 2 - 8, cy + 30);
    if (rec) { const m = chMask(h.id); for (let k = 0; k < 3; k++) { rect(c, cx + cw - 22 + k * 6, cy + 5, 5, 5, PAL.wd4); rect(c, cx + cw - 21 + k * 6, cy + 6, 3, 3, (m >> k) & 1 ? PAL.au1 : PAL.pn3); } }
    hit(cx, cy, cw, ch, () => { if (open) { G.modal = null; playHole(h); } else say1(L(['Play the holes in order.', 'Spela hålen i ordning.'])); });
  });
};

// utmaningarna i resultatrutan: en ruta med bock per utmaning, nya lyser guld med +5
function drawChal(c, list, x, y, w, age) {
  list.forEach((ch, i) => {
    const yy = y + i * 13, show = age > 1.2 + i * 0.2, on = ch.done && (show || !ch.fresh);
    chBox(c, x, yy, on, ch.fresh && on);
    text(c, ch.txt, x + 12, yy, { color: on ? (ch.fresh ? PAL.wd2 : PAL.gr0) : PAL.wd4 });
    if (ch.fresh && on) { draw(c, SPR.kotte(), x + w - 26, yy - 4); text(c, `+${CH_CONES}`, x + w - 12, yy, { color: PAL.wd2 }); }
  });
}
M.result = (c, d) => {
  const noteLines = d.note ? Math.ceil(d.note.length / 34) : 0;
  // vad kottarna är till för (u7) och vad Säsongskortet hade gett (m2)
  const goal = nextGoal(), ga = goal.kind === 'repair' ? goal.area : goal.kind === 'finish' ? goal.next : null, gc = ga ? AREAS[ga].cost : 0;
  const canFix = goal.kind === 'repair' && S.cones >= gc;
  const goalTxt = d.cones && ga ? (canFix ? L(['You can repair {0} now!', 'Du kan laga {0} nu!'], L(AREAS[ga].name)) : L(['Pinecones repair the park: {0}/{1} for {2}', 'Kottarna lagar parken: {0}/{1} till {2}'], Math.min(S.cones, gc), gc, L(AREAS[ga].name))) : '';
  const goalRader = goalTxt ? wrap(goalTxt, Math.min(222, V.cw - 8) - 16) : [];
  const passTip = d.cones && !season() && S.days.length >= 2;
  const parkShare = !d.daily && !d.picked && d.strokes < d.par;   // hole in one eller birdie på parkens hål
  const r = modal(c, 222, (d.daily ? 210 : 176) + (d.cones ? 0 : -22) + goalRader.length * 12 + (parkShare ? 30 : 0) + noteLines * LINE + (d.ghost?.strokes != null ? 13 : 0) + (d.chal ? 42 : 0), null, null);
  const cx = r.x + r.w / 2, age = G.t - (d.t0 || 0);
  for (let i = 0; i < 12; i++) { const a = G.t * 1.2 + i * 0.52, rr = 40 + Math.sin(G.t * 3 + i) * 4; rect(c, cx + Math.cos(a) * rr, r.y + 18 + Math.sin(a) * rr * 0.4, 2, 2, [PAL.au1, PAL.gr3, PAL.wd0][i % 3]); }
  text(c, L(d.title), cx, r.y + 2, { align: 'c', scale: 2, color: d.strokes <= d.par ? PAL.au2 : PAL.wd2, outline: PAL.cr0 });
  text(c, L([d.strokes === 1 ? '{0} stroke · par {1}' : '{0} strokes · par {1}', '{0} slag · par {1}'], d.strokes, d.par), cx, r.y + 24, { align: 'c', color: PAL.for1 });
  // två mossgubbar vid stjärnorna: jublar vid par eller bättre
  { const happy = d.strokes <= d.par; drawMoss(c, r.x + 18, r.y + 58, { kind: 'mushroom', body: 0, t: G.t, cheer: happy, seed: 1 }); drawMoss(c, r.x + r.w - 18, r.y + 58, { kind: 'leaf', body: 1, t: G.t, cheer: happy, seed: 4, flip: true }); }
  // stjärnorna tänds en i taget
  for (let i = 0; i < 3; i++) { const on = i < d.stars && age > 0.3 + i * 0.25; icon(c, on ? 'star' : 'stare', cx - 30 + i * 22, r.y + 37); }
  let y = r.y + 62;
  if (d.cones) {
    const k = Math.min(1, Math.max(0, (age - 0.9) / 0.6)), shown = Math.round(d.cones * k);   // räknas upp
    if (!d.flew && age > 1.5) { d.flew = true; flyCones(d.cones, cx, y + 4); }
    const tw = 28 + textW(`+${d.cones}`, 2) + (passTip ? 6 + textW(L(['(+{0} with the Season Pass)', '(+{0} med Säsongskortet)'], d.cones * 2)) : 0), x0 = Math.round(cx - tw / 2);
    draw(c, SPR.kotte(), x0, y - 3); text(c, `+${shown}`, x0 + 20, y + 2, { scale: 2, color: PAL.wd2 });
    if (passTip) {
      const px = x0 + 26 + textW(`+${d.cones}`, 2);
      text(c, L(['(+{0} with the Season Pass)', '(+{0} med Säsongskortet)'], d.cones * 2), px, y + 6, { color: PAL.rd2 });
      hit(px - 2, y - 4, tw - (px - x0) + 4, 22, () => { G.modal = 'shop'; G.mdata = { from: 'resultat', mark: 'sasong' }; G.st8('kop_tips_sasong'); });
    }
    y += 20;
    for (const rad of goalRader) { text(c, rad, cx, y, { align: 'c', color: canFix ? PAL.gr0 : PAL.wd3 }); y += 12; }
  }
  if (d.note) { y += para(c, d.note, r.x + 4, y, r.w - 8, { color: PAL.gr0, align: 'c' }) * LINE + 2; }
  if (d.ghost?.strokes != null) { text(c, d.strokes < d.ghost.strokes ? L(['You beat {0} ({1})!', 'Du slog {0} ({1})!'], d.ghost.name, d.ghost.strokes) : d.strokes === d.ghost.strokes ? L(['Tied with {0}', 'Lika med {0}'], d.ghost.name) : L(['{0} did it in {1}', '{0} klarade det på {1}'], d.ghost.name, d.ghost.strokes), cx, y, { align: 'c', color: PAL.wd3 }); y += 13; }
  if (d.chal) { drawChal(c, d.chal, r.x + 4, y + 2, r.w - 8, age); y += 42; }
  const bw = r.w, by = r.y + r.h - 50;
  if (d.daily) {
    button(c, r.x, by - 30, bw, 26, L(['Share result', 'Dela resultatet']), () => G.share?.(d), { kind: 'green', icon: 'share' });
    const half = (bw - 6) >> 1;
    button(c, r.x, by, half, 22, L(['Friends', 'Kompisar']), () => { G.modal = 'friends'; }, { kind: 'cream', icon: 'friends' });
    button(c, r.x + half + 6, by, half, 22, L(['Cup', 'Turnering']), () => { G.modal = 'cup'; }, { kind: 'cream', icon: 'trophy' });
    button(c, r.x, by + 26, bw, 22, L(['Home', 'Hem']), () => { G.close(); G.leave(); }, { kind: 'gold', icon: 'home' });
  } else {
    const nh = d.next;
    if (parkShare) button(c, r.x, by - 32, bw, 26, L(['Share', 'Dela']), () => G.share?.(d), { kind: 'green', icon: 'share' });
    button(c, r.x, by - 2, bw, 26, nh ? L(['Next hole', 'Nästa hål']) : L(['Park map', 'Parkkartan']), () => { G.close(); if (nh) playHole(nh); else { G.leave(); G.go('map'); } }, { kind: 'gold', icon: nh ? 'next' : 'map' });
    const half = (bw - 6) >> 1;
    button(c, r.x, by + 28, half, 20, L(['Retry', 'Igen']), () => { G.close(); G.restart(); }, { kind: 'cream', icon: 'retry' });
    button(c, r.x + half + 6, by + 28, half, 20, L(['Map', 'Kartan']), () => { G.close(); G.leave(); G.go('map'); }, { kind: 'cream', icon: 'map' });
  }
};

M.pause = (c) => {
  const pt = party();
  const r = modal(c, 190, pt ? 100 : 156, L(['Paused', 'Paus']), G.close);
  let y = r.y;
  const b = (l, ic, fn, k = 'cream') => { button(c, r.x, y, r.w, 24, l, fn, { kind: k, icon: ic }); y += 28; };
  b(L(['Continue', 'Fortsätt']), 'play', G.close, 'gold');
  if (pt) {   // sällskapsspelet: ingen omstart (rättvist), bara inställningar och avsluta
    b(L(['Settings', 'Inställningar']), 'settings', () => { G.modal = 'settings'; });
    b(L(['Quit game', 'Avsluta spelet']), 'home', () => { G.close(); endParty(); G.leave(); });
    return;
  }
  b(L(['Restart hole', 'Börja om hålet']), 'retry', () => { G.close(); G.restart(); });
  b(L(['Settings', 'Inställningar']), 'settings', () => { G.modal = 'settings'; });
  b(L(['Park map', 'Parkkartan']), 'map', () => { G.close(); G.leave(); G.go('map'); });
  b(L(['Home', 'Hem']), 'home', () => { G.close(); G.leave(); });
};

M.clubs = (c) => {
  const r = modal(c, 230, 208, L(['Clubs', 'Klubbor']), G.close);
  CLUB_ORDER.forEach((k, i) => {
    const C = CLUBS[k], y = r.y + i * 48, own = hasItem(k), sel = S.club === k;
    panel(c, r.x, y, r.w, 44, sel ? 'plank' : 'birch');
    icon(c, k, r.x + 4, y + 6);
    text(c, L(C.name), r.x + 24, y + 5, { color: sel ? PAL.au0 : PAL.wd3 });
    para(c, L(C.desc), r.x + 24, y + 16, r.w - 50, { color: sel ? PAL.cr1 : PAL.for1 });
    if (sel) icon(c, 'check', r.x + r.w - 20, y + 4);
    hit(r.x, y, r.w, 44, () => { if (own) { S.club = k; persist(); play('upplast', 0.5); G.close(); } else { G.modal = 'bod'; G.mdata = { tab: 'clubs' }; } });
    if (!own) icon(c, 'lock', r.x + r.w - 20, y + 4);
  });
};

// ---------- butiken ----------
const PTEXT = {
  sasong: { name: ['Season Pass', 'Säsongskort'], desc: ['Double pinecones forever, all season balls and trails, and every old daily hole to replay.', 'Dubbla kottar för alltid, säsongens alla bollar och spår och alla gamla dagens hål att spela igen.'] },
  vaska: { name: ['Ranger\'s Bag', 'Banvaktens väska'], desc: ['The Root Hook (better control on slopes), 3 balls and 300 pinecones.', 'Rotkroken (bättre kontroll i backar), 3 bollar och 300 kottar.'] },
  kottpase: { name: ['Pinecone Pouch', 'Kottpåse'], desc: ['150 pinecones to repair the park faster.', '150 kottar för att laga parken snabbare.'] },
  lykta: { name: ['Lantern Balls', 'Lyktbollarna'], desc: ['4 glowing balls and the Lantern Glow trail. Bright in the mine.', '4 lysande bollar och spåret Lyktsken. Lyser i gruvan.'] },
};
export const productName = (k) => L(PTEXT[k].name);
let buying = null;
async function doBuy(k) {
  if (buying) return;
  buying = k;
  const res = await buy(k);
  buying = null;
  if (res === 'ok') { play('kop'); G.show('reward', { icon: PRODUCTS[k].icon, title: L(PTEXT[k].name), body: k === 'kottpase' ? L(['150 pinecones added. You now have {0}.', '150 kottar tillagda. Du har nu {0}.'], S.cones) : k === 'vaska' ? L(['The Root Hook is in your hand, and the balls are in the shed.', 'Rotkroken är i din hand, och bollarna ligger i boden.']) : k === 'lykta' ? L(['The Lantern Ball and the Lantern Glow trail are on. Switch between the four balls in the shed.', 'Lyktbollen och spåret Lyktsken är valda. Byt mellan de fyra bollarna i boden.']) : L(['Double pinecones from now on, new balls and trails, and the archive is open.', 'Dubbla kottar från och med nu, nya bollar och spår, och arkivet är öppet.']) }); }
  else if (res === 'web') say1(L(['Purchases are made in the iPhone app.', 'Köp görs i iPhone-appen.']));
  else if (res === 'pending') say1(L(['Waiting for approval.', 'Väntar på godkännande.']));
  else if (res === 'error') say1(L(['The purchase did not go through.', 'Köpet gick inte igenom.']), 'bad');
}
async function doRestore() { const n = await restore(); say1(n === 'web' ? L(['Purchases are made in the iPhone app.', 'Köp görs i iPhone-appen.']) : n === 'error' ? L(['Could not reach the App Store.', 'Kunde inte nå App Store.']) : n > 0 ? L(['Purchases restored.', 'Köpen är återställda.']) : L(['Nothing to restore.', 'Inget att återställa.'])); }
M.shop = (c, d) => {
  // erbjudandet först så länge det gäller; köpknapparna 26 bildpunkter höga (44 pt på en iPhone)
  const offer = bagOffer() && !owns('vaska'), order = (offer ? ['vaska', ...ORDER.filter((k) => k !== 'vaska')] : ORDER).filter(synlig);
  // varje vara så hög som texten kräver, så att priset aldrig hamnar på texten; ryms inte allt går rutan att rulla
  const iw = Math.min(240, V.cw - 8) - 12, hojd = (k) => 17 + Math.max(2, wrap(L(PTEXT[k].desc), iw - 46).length) * LINE + 34;
  const fot = L(['One-time purchases, no subscriptions. No ads, no tracking. Leaderboards are skill only.', 'Engångsköp, inga prenumerationer. Ingen reklam, ingen spårning. Topplistorna avgörs bara av skicklighet.']);
  const pitchH = d.pitch ? wrap(d.pitch, iw - 4).length * LINE + 4 : 0;
  const tot = pitchH + order.reduce((q, k) => q + hojd(k) + 4, 0) + 62 + wrap(fot, iw - 4).length * LINE;
  const r = modal(c, 240, tot + 18, L(['Shop', 'Butik']), G.close);
  let y = r.y - scroll(c, 'shop', r.x, r.y, r.w, r.h, tot);
  if (d.pitch) { para(c, d.pitch, r.x + 2, y, r.w - 4, { color: PAL.rd2, align: 'c' }); y += pitchH; }
  // mätning: att butiken öppnades, varifrån (märket/pitch säger varifrån) och om erbjudandet syntes
  if (!d.logged) { d.logged = true; G.st8('butik_oppnad'); G.st8('butik_fran_' + (d.from || (d.mark ? d.mark : 'ikon'))); if (offer) G.st8('erbjudande_visat'); }
  for (const k of order) {
    const p = PRODUCTS[k], big = k === 'sasong', h = hojd(k), own = p.once && owns(k), mark = d.mark === k;
    panel(c, r.x, y, r.w, h, big ? 'plank' : 'birch');
    if (mark && Math.floor(G.t * 3) % 2) { c.strokeStyle = PAL.au1; c.lineWidth = 1; c.strokeRect(r.x + 0.5, y + 0.5, r.w - 1, h - 1); }
    rect(c, r.x + 5, y + 6, 32, 32, PAL.pn4); rect(c, r.x + 6, y + 7, 30, 30, big ? PAL.pn3 : PAL.pa3); rect(c, r.x + 6, y + 8, 30, 29, big ? PAL.pn2 : PAL.pa2);
    if (k === 'kottpase') iconBig(c, 'kotte', r.x + 21, y + 22);
    else if (k === 'lykta') { glow(c, r.x + 21, y + 22, 14, '#ffd86a', 1.4 + Math.sin(G.t * 3) * 0.2); drawBall(c, r.x + 14, y + 15, 'lyktgul', 1, 2); drawBall(c, r.x + 28, y + 15, 'manljus', 1, 2); drawBall(c, r.x + 14, y + 29, 'rosen', 1, 2); drawBall(c, r.x + 28, y + 29, 'lysmask', 1, 2); }
    else iconBig(c, p.icon, r.x + 21, y + 22);
    text(c, L(PTEXT[k].name), r.x + 42, y + 6, { color: big ? PAL.au0 : PAL.wd3 });
    para(c, L(PTEXT[k].desc), r.x + 42, y + 17, iw - 46, { color: big ? PAL.cr1 : PAL.for1 });
    if (k === 'vaska' && bagOffer() && !own) { const left = Math.max(0, S.bagUntil - Date.now()); text(c, L(['Starter offer · {0} h left', 'Starterbjudande · {0} h kvar'], Math.ceil(left / 3600e3)), r.x + 6, y + h - 16, { color: PAL.rd2 }); }
    const bw = 78, bx = r.x + r.w - bw - 6, by2 = y + h - 30;
    if (own) { icon(c, 'check', bx + 6, by2 + 5); text(c, L(['Owned', 'Ägs']), bx + 24, by2 + 10, { color: big ? PAL.gr4 : PAL.gr0 }); }
    else button(c, bx, by2, bw, 26, buying === k ? '…' : priceText(k), () => doBuy(k), { kind: big || (k === 'vaska' && offer) ? 'gold' : 'green' });
    y += h + 4;
  }
  button(c, r.x, y, r.w, 26, L(['Ranger\'s Shed: spend pinecones', 'Banvaktens bod: handla för kottar']), () => { G.modal = 'bod'; G.mdata = {}; }, { kind: 'wood', icon: 'kotte' });
  y += 30;
  button(c, r.x + 30, y, r.w - 60, 26, L(['Restore purchases', 'Återställ köp']), doRestore, { kind: 'cream', icon: 'restore' });
  para(c, fot, r.x + 2, y + 30, r.w - 4, { color: PAL.wd3, align: 'c' });
  endScroll(c);
};
// boden: klubbor, bollar och spår för kottar. Det man äger väljs direkt.
M.bod = (c, d) => {
  const r = modal(c, 240, 340, L(['Ranger\'s Shed', 'Banvaktens bod']), G.close);
  const tab = d.tab || 'balls';
  const tabs = [['clubs', L(['Clubs', 'Klubbor'])], ['balls', L(['Balls', 'Bollar'])], ['trails', L(['Trails', 'Spår'])]];
  const tw = Math.floor((r.w - 8) / 3);
  tabs.forEach(([k, l], i) => button(c, r.x + i * (tw + 4), r.y, tw, 18, l, () => { G.mdata = { tab: k }; }, { kind: tab === k ? 'gold' : 'cream' }));
  draw(c, SPR.kotte(), r.x, r.y + 20); text(c, String(S.cones), r.x + 18, r.y + 25, { color: PAL.wd3 });
  const list = tab === 'clubs' ? CLUB_ORDER.map((k) => [k, CLUBS[k]]) : tab === 'balls' ? BALL_ORDER.map((k) => [k, BALL_INFO[k]]) : TRAIL_ORDER.map((k) => [k, TRAIL_INFO[k]]);
  const y0 = r.y + 38, rowH = 32;
  const off = scroll(c, 'bod' + tab, r.x, y0, r.w, r.y + r.h - y0, list.length * rowH);
  list.forEach(([k, info], i) => {
    const yy = y0 + i * rowH - off, own = hasItem(k), sel = (tab === 'clubs' ? S.club : tab === 'balls' ? S.ball : S.trail) === k;
    panel(c, r.x, yy, r.w - 4, rowH - 3, sel ? 'plank' : 'birch');
    if (tab === 'balls') drawBall(c, r.x + 15, yy + 14, k, 1, 3); else if (tab === 'clubs') icon(c, k, r.x + 6, yy + 6); else trailIcon(c, k, r.x + 6, yy + 13);
    text(c, L(info.name), r.x + 30, yy + 5, { color: sel ? PAL.au0 : PAL.wd3 });
    const sub = own ? (sel ? L(['Selected', 'Vald']) : L(['Tap to use', 'Tryck för att välja'])) : info.cost ? L(['{0} pinecones', '{0} kottar'], info.cost) : info.season ? L(['Season Pass', 'Säsongskortet']) : info.kop ? (synlig(info.kop) ? L(PTEXT[info.kop].name) : L(['Coming soon', 'Kommer snart'])) : info.streak ? L(['Daily gift, day 7', 'Dagens gåva, dag 7']) : info.area ? L(['Repair {0}', 'Laga {0}'], L(AREAS[info.area].name)) : '';
    text(c, sub, r.x + 30, yy + 16, { color: sel ? PAL.cr1 : PAL.for1 });
    if (tab === 'clubs' && !own) para(c, '', 0, 0, 1);
    if (sel) icon(c, 'check', r.x + r.w - 24, yy + 6); else if (!own && info.cost) button(c, r.x + r.w - 58, yy + 6, 50, 16, String(info.cost), () => { if (buyItem(k, info.cost)) { play('kop'); choose(tab, k); G.st8('bod_kop'); } else if (S.days.length >= 2) { play('fel'); G.modal = 'shop'; G.mdata = { from: 'bod', mark: 'kottpase', pitch: L(['{0} more pinecones for {1}.', '{0} kottar till för {1}.'], info.cost - S.cones, L(info.name)) }; G.st8('butik_fran_bod'); } else { play('fel'); say1(L(['Not enough pinecones yet. Sink balls in few strokes to earn more.', 'Inte tillräckligt med kottar än. Sänk bollen på få slag för fler.'])); } }, { kind: S.cones >= info.cost ? 'gold' : 'dark' });
    else if (!own) icon(c, 'lock', r.x + r.w - 24, yy + 6);
    hit(r.x, yy, r.w - 60, rowH - 3, () => { if (own) { choose(tab, k); play('upplast', 0.5); } else if (info.season) { G.modal = 'shop'; G.mdata = { mark: 'sasong' }; } else if (info.kop && synlig(info.kop)) { G.modal = 'shop'; G.mdata = { from: 'bod', mark: info.kop }; G.st8('butik_fran_bod'); } });
  });
  endScroll(c);
};
function choose(tab, k) { if (tab === 'clubs') S.club = k; else if (tab === 'balls') S.ball = k; else S.trail = k; persist(); }
function trailIcon(c, k, x, y) { const col = { prickar: PAL.cr0, lov: PAL.gr3, eldflugor: '#d8ff7a', gnistor: PAL.au1, bubblor: PAL.wa0, lyktsken: '#ffe08a' }[k]; if (k === 'lyktsken') glow(c, x + 7, y + 1, 9, '#ffd86a', 0.9); for (let i = 0; i < 5; i++) rect(c, x + i * 3, y + Math.round(Math.sin(i + G.t * 3)), 2, 2, col); }

// ---------- dagens belöning ----------
M.gift = (c) => {
  const r = modal(c, 232, 200, L(['Daily gift', 'Dagens gåva']), G.close);
  const sn = streakNow(), ready = giftReady(), at = S.gift.i % 7;
  icon(c, 'flame', r.x, r.y - 3); text(c, L(['{0} days in a row', '{0} dagar i rad'], sn), r.x + 18, r.y + 2, { color: PAL.rd2 });
  text(c, freezeLeft() ? L(['freeze ready', 'frysskydd redo']) : L(['freeze used', 'frysskydd använt']), r.x + r.w, r.y + 2, { align: 'r', color: PAL.wa3 });
  const cw = Math.floor((r.w - 12) / 4), chh = 64;
  GIFTS.forEach((g, i) => {
    const row = i < 4 ? 0 : 1, col = i < 4 ? i : i - 4, wide = i === 6, cx = r.x + col * (cw + 4), cy = r.y + 16 + row * (chh + 4), ww = wide ? cw * 2 + 4 : cw;
    const took = i < at, now = ready && i === at;
    panel(c, cx, cy, ww, chh, now ? 'plank' : 'moss');
    if (now) glow(c, cx + ww / 2, cy + 32, 22 + Math.sin(G.t * 4) * 2, '#f2d34b', 1.2);
    text(c, L(['Day {0}', 'Dag {0}'], i + 1), cx + ww / 2, cy + 5, { align: 'c', color: now ? PAL.au0 : PAL.cr2 });
    const ball = g.ball && !S.owned[g.ball];
    if (ball) drawBall(c, cx + ww / 2, cy + 30, g.ball, 1, 4); else iconBig(c, 'kotte', cx + ww / 2, cy + 30);
    text(c, ball ? L(BALL_INFO[g.ball].name) : `${g.cones}`, cx + ww / 2, cy + 49, { align: 'c', color: now ? PAL.cr0 : PAL.cr1 });
    if (took) { rect(c, cx + 1, cy + 1, ww - 2, chh - 2, 'rgba(13,22,15,0.6)'); icon(c, 'check', cx + ww / 2 - 8, cy + 22); }
  });
  const by2 = r.y + 16 + 2 * (chh + 4) + 2;
  if (ready) button(c, r.x + 20, by2, r.w - 40, 24, L(['Collect', 'Ta emot']), () => {
    const g = takeGift(); if (!g) return;
    play('gava'); G.st8('gava'); G.modal = null;
    G.show('reward', g.ball ? { ball: g.ball, title: L(BALL_INFO[g.ball].name), body: L(['A new ball for a week of play! Choose it in the shed.', 'En ny boll för en veckas spel! Välj den i boden.']), happy: 'gava7' } : { kotte: true, cones: g.cones, title: L(['Day {0}', 'Dag {0}'], g.day), body: L(['{0} pinecones', '{0} kottar'], g.cones) });
  }, { kind: 'gold', icon: 'gift' });
  else para(c, L(['Come back tomorrow for the next card. A missed day never takes anything away.', 'Kom tillbaka i morgon för nästa kort. En missad dag tar aldrig bort något.']), r.x + 4, by2 + 2, r.w - 8, { color: PAL.wd3, align: 'c' });
};

M.reward = (c, d) => {
  const r = modal(c, 196, 140, null, G.close);
  const cx = r.x + r.w / 2;
  d.t0 ??= G.t;
  if (d.cones && !d.flew && G.t - d.t0 > 0.5) { d.flew = true; flyCones(d.cones, cx, r.y + 22); }
  for (let i = 0; i < 10; i++) { const a = G.t * 1.5 + i * 0.63, rr = 34 + Math.sin(G.t * 3 + i) * 4; rect(c, cx + Math.cos(a) * rr, r.y + 24 + Math.sin(a) * rr * 0.5, 2, 2, i % 2 ? PAL.au1 : PAL.gr3); }
  glow(c, cx, r.y + 24, 26, '#f2d34b', 1.3);
  if (d.ball) drawBall(c, cx, r.y + 24, d.ball, 1, 4); else iconBig(c, d.kotte ? 'kotte' : d.icon || 'star', cx, r.y + 24);
  text(c, d.title, cx, r.y + 46, { align: 'c', color: PAL.wd3 });
  para(c, d.body || '', r.x + 4, r.y + 59, r.w - 8, { color: PAL.for1, align: 'c' });
  button(c, r.x + 40, r.y + r.h - 22, r.w - 80, 20, 'OK', G.close, { kind: 'gold' });
};

M.daily = (c) => {
  const r = modal(c, 214, 170, L(['Today\'s hole', 'Dagens hål']), G.close);
  const rec = S.daily[today()], h = dailyHole(today());
  text(c, L(h.name), r.x + r.w / 2, r.y + 2, { align: 'c', color: PAL.wd3 });
  text(c, L(['No. {0} · par {1}', 'Nr {0} · par {1}'], h.n, h.par), r.x + r.w / 2, r.y + 14, { align: 'c', color: PAL.for1 });
  if (rec) { stars(c, rec.stars, r.x + r.w / 2 - 13, r.y + 28); text(c, L([(rec.strokes === 1 ? '{0} stroke' : '{0} strokes') + (rec.points === 1 ? ' · {1} cup point' : ' · {1} cup points'), '{0} slag · {1} turneringspoäng'], rec.strokes, rec.points), r.x + r.w / 2, r.y + 40, { align: 'c', color: PAL.for1 }); }
  text(c, L(['New hole in {0}', 'Nytt hål om {0}'], countdown()), r.x + r.w / 2, r.y + 54, { align: 'c', color: PAL.wd3 });
  const half = (r.w - 6) >> 1;
  button(c, r.x, r.y + 70, half, 22, L(['Play again', 'Spela igen']), () => { G.close(); playDaily(); }, { kind: 'gold', icon: 'retry' });
  button(c, r.x + half + 6, r.y + 70, half, 22, L(['Share', 'Dela']), () => G.share?.({ daily: today(), strokes: rec?.strokes, par: h.par, stars: rec?.stars, hole: h }), { kind: 'green', icon: 'share' });
  button(c, r.x, r.y + 96, half, 22, L(['Friends', 'Kompisar']), () => { G.modal = 'friends'; }, { kind: 'cream', icon: 'friends' });
  button(c, r.x + half + 6, r.y + 96, half, 22, L(['Archive', 'Arkivet']), () => { G.modal = 'archive'; }, { kind: 'cream', icon: 'calendar' });
  para(c, L(['Only your first round counts for the cup.', 'Bara din första runda räknas i turneringen.']), r.x, r.y + 124, r.w, { color: PAL.pa4, align: 'c' });
};
M.archive = (c) => {
  const ok = season(), dagar = Math.min(60, Math.max(1, dayNumber(today())));
  const r = modal(c, 230, Math.min(320, 24 + (ok ? 0 : 54) + dagar * 24), L(['Old daily holes', 'Gamla dagens hål']), G.close);
  let y = r.y;
  if (!ok) { y += para(c, L(['Replay every old daily hole with the Season Pass. Today\'s hole is always free.', 'Spela alla gamla dagens hål igen med Säsongskortet. Dagens hål är alltid gratis.']), r.x + 2, y, r.w - 4, { color: PAL.for1 }) * LINE + 3; button(c, r.x, y, r.w, 22, L(PTEXT.sasong.name) + ' · ' + priceText('sasong'), () => { G.modal = 'shop'; G.mdata = { mark: 'sasong' }; }, { kind: 'gold', icon: 'calendar' }); y += 26; }
  const days = dagar, rowH = 24;
  const off = scroll(c, 'archive', r.x, y, r.w, r.y + r.h - y, days * rowH);
  for (let i = 0; i < days; i++) {
    const yy = y + i * rowH - off; if (yy < y - rowH || yy > r.y + r.h) continue;
    const date = addDays(today(), -i), rec = S.daily[date], open = i === 0 || ok, h = dailyHole(date);
    panel(c, r.x, yy, r.w - 4, rowH - 3, open ? 'birch' : 'moss');
    text(c, date.slice(5), r.x + 6, yy + 6, { color: open ? PAL.wd3 : PAL.cr4 });
    text(c, L(h.name), r.x + 40, yy + 6, { color: open ? PAL.for1 : PAL.cr3 });
    if (rec) stars(c, rec.stars, r.x + r.w - 36, yy + 6); else if (!open) icon(c, 'lock', r.x + r.w - 24, yy + 2);
    hit(r.x, yy, r.w - 4, rowH - 3, () => { if (open) { G.close(); playDaily(null, date); } else { G.modal = 'shop'; G.mdata = { mark: 'sasong' }; } });
  }
  endScroll(c);
};

// ---------- kompisar ----------
let fr = { list: null, t: -99, code: '', busy: false, entering: false };
M.friends = (c) => {
  const antal = (fr.list || vanner.cachad?.()?.vanner || []).length;
  const r = modal(c, 240, fr.entering ? 266 : Math.min(340, 114 + (antal ? antal * 36 : 48)), L(['Friends', 'Kompisar']), () => { fr.entering = false; G.close(); });
  if (G.t - fr.t > 20 && !fr.busy) { fr.t = G.t; fr.busy = true; vanner.reg({ namn: nick(), sprak: LANG, rang: rank(), streak: streakNow() }).then(() => vanner.lista(today())).then((l) => { fr.list = l?.vanner || vanner.cachad?.()?.vanner || fr.list || []; fr.busy = false; }).catch(() => { fr.busy = false; }); }
  const kod = vanner.kod();
  let y = r.y;
  panel(c, r.x, y, r.w, 60, 'plank');
  text(c, L(['Your ranger code', 'Din banvaktskod']), r.x + 8, y + 5, { color: PAL.cr2 });
  text(c, kod ? kod.slice(0, 3) + ' ' + kod.slice(3) : '· · ·', r.x + 8, y + 17, { scale: 2, color: PAL.au1, shadow: PAL.wd4 });
  text(c, nick(), r.x + 8, y + 44, { color: PAL.cr0 });
  // «Bjud in» med text: inbjudan är det som ger fler spelare
  iconButton(c, r.x + r.w - 112, y + 30, 'retry', () => { rollNick(); fr.t = -99; }, { size: 24 });
  button(c, r.x + r.w - 82, y + 28, 76, 28, L(['Invite', 'Bjud in']), () => G.invite?.(), { kind: 'green', icon: 'share' });
  y += 64;
  if (fr.entering) {
    text(c, L(['Enter a friend\'s code', 'Skriv en kompis kod']), r.x + r.w / 2, y + 2, { align: 'c', color: PAL.wd3 });
    const shown = (fr.code + '------').slice(0, 6);
    text(c, shown.slice(0, 3) + ' ' + shown.slice(3), r.x + r.w / 2, y + 14, { align: 'c', scale: 2, color: PAL.for1 });
    const kw = Math.floor((r.w - 8) / 3), kh = 26;
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '<', '0', 'OK'].forEach((k, i) => {
      const kx = r.x + (i % 3) * (kw + 4), ky = y + 36 + Math.floor(i / 3) * (kh + 3);
      button(c, kx, ky, kw, kh, k, async () => {
        if (k === '<') fr.code = fr.code.slice(0, -1);
        else if (k === 'OK') {
          if (fr.code.length !== 6) return;
          const res = await vanner.laggTill(fr.code);
          if (res?.ok) { fr.list = res.vanner || fr.list; fr.entering = false; fr.code = ''; play('gava'); say1(L(['Friend added!', 'Kompis tillagd!'])); G.st8('kompis'); }
          else { play('fel'); say1(res?.fel === 'kod' ? L(['No ranger has that code.', 'Ingen banvakt har den koden.']) : res?.fel === 'egen' ? L(['That is your own code.', 'Det är din egen kod.']) : L(['Could not reach the server.', 'Kunde inte nå servern.']), 'bad'); }
        } else if (fr.code.length < 6) fr.code += k;
      }, { kind: k === 'OK' ? (fr.code.length === 6 ? 'gold' : 'dark') : 'cream' });
    });
    button(c, r.x + 40, y + 36 + 4 * (kh + 3) + 2, r.w - 80, 26, L(['Cancel', 'Avbryt']), () => { fr.entering = false; fr.code = ''; }, { kind: 'wood' });
    return;
  }
  button(c, r.x, y, r.w, 26, L(['Add a friend with a code', 'Lägg till kompis med kod']), () => { fr.entering = true; fr.code = ''; }, { kind: 'cream', icon: 'friends' });
  y += 30;
  const list = fr.list || vanner.cachad?.()?.vanner || [];
  if (!list.length) { para(c, fr.busy && !fr.list ? L(['Looking for your friends …', 'Letar efter dina kompisar …']) : L(['No friends yet. Share your code, then race each other\'s ghost balls on today\'s hole.', 'Inga kompisar än. Dela din kod, och tävla sedan mot varandras spökbollar på dagens hål.']), r.x + 6, y + 8, r.w - 12, { color: PAL.wd3, align: 'c' }); return; }
  const rowH = 36, off = scroll(c, 'friends', r.x, y, r.w, r.y + r.h - y, list.length * rowH);
  list.forEach((f, i) => {
    const yy = y + i * rowH - off;
    panel(c, r.x, yy, r.w - 4, rowH - 3, 'birch');
    rect(c, r.x + 5, yy + 11, 6, 6, PAL.for0); rect(c, r.x + 6, yy + 12, 4, 4, f.inne ? PAL.gr3 : PAL.cr3);
    text(c, f.namn || '?', r.x + 16, yy + 5, { color: PAL.for1 });
    text(c, (f.streak ? L(['{0} days in a row', '{0} dagar i rad'], f.streak) : '') + (f.inne ? (f.streak ? ' · ' : '') + L(['playing now', 'spelar nu']) : ''), r.x + 16, yy + 16, { color: PAL.wd3 });
    if (f.idag) {
      text(c, L([f.idag.slag === 1 ? '{0} stroke' : '{0} strokes', '{0} slag'], f.idag.slag ?? '?'), r.x + r.w - 62, yy + 5, { align: 'r', color: PAL.gr0 });
      if (f.idag.spok) button(c, r.x + r.w - 62, yy + 4, 54, 26, L(['Race', 'Tävla']), () => { G.close(); playDaily({ name: f.namn || '?', shots: strToShots(f.idag.spok) }); G.st8('spoklopp'); }, { kind: 'gold', icon: 'ghost' });
    } else text(c, L(['not yet today', 'inte än i dag']), r.x + r.w - 10, yy + 11, { align: 'r', color: PAL.cr4 });
  });
  endScroll(c);
};

// ---------- veckoturneringen ----------
let cup = { data: null, prev: null, t: -99, busy: false };
M.cup = (c) => {
  const antal = cup.data?.rader?.length || 0, passa = Object.keys(S.cupSeen).length && !season();
  const r = modal(c, 240, Math.min(340, 68 + (passa ? 30 : 0) + (antal ? 36 + antal * 18 : 76)), L(['Weekly cup', 'Veckoturneringen']), G.close);
  if (G.t - cup.t > 30 && !cup.busy) {
    cup.t = G.t; cup.busy = true;
    const prevWeek = weekOf(addDays(today(), -7));
    Promise.all([vanner.liga?.(weekOf(today())), vanner.liga?.(prevWeek)]).then(([a, b]) => {
      cup.data = a; cup.prev = b; cup.busy = false;
      if (b?.plats && !S.cupSeen[prevWeek]) { S.cupSeen[prevWeek] = b.plats; const n = CUP_PRIZE(b.plats); S.cones += n; persist(); play('trofe'); G.show('reward', { icon: 'trophy', title: L(['Last week: place {0}', 'Förra veckan: plats {0}'], b.plats), body: L(['Your prize: {0} pinecones.', 'Ditt pris: {0} kottar.'], n), happy: b.plats <= 3 ? 'cup' : null }); }
    }).catch(() => { cup.busy = false; });
  }
  let y = r.y;
  y += para(c, L(['Every daily hole gives cup points: hole in one 6, birdie 4, par 3, bogey 2. A new cup starts each Monday in leagues of 30.', 'Varje dagens hål ger poäng: hole in one 6, birdie 4, par 3, bogey 2. En ny turnering börjar varje måndag i ligor om 30.']), r.x + 2, y, r.w - 4, { color: PAL.for1 }) * LINE + 2;
  const d = cup.data;
  if (d?.slut) { const left = Math.max(0, d.slut - Date.now()), dd = Math.floor(left / 864e5), hh = Math.floor(left / 3600e3) % 24; text(c, L(['Ends in {0} d {1} h', 'Slutar om {0} d {1} h'], dd, hh), r.x + r.w / 2, y, { align: 'c', color: PAL.rd2 }); y += 12; }
  // Säsongskortet erbjuds här efter den första veckoturneringen
  if (Object.keys(S.cupSeen).length && !season()) { button(c, r.x, y, r.w, 26, L(PTEXT.sasong.name) + ' · ' + priceText('sasong'), () => { G.modal = 'shop'; G.mdata = { from: 'turnering', mark: 'sasong', pitch: L(['Play every old daily hole to practise for the cup.', 'Spela alla gamla dagens hål och öva inför turneringen.']) }; }, { kind: 'gold', icon: 'calendar' }); y += 30; }
  const rows = d?.rader || [];
  if (!rows.length) { para(c, cup.busy ? L(['Fetching the league …', 'Hämtar ligan …']) : d === null && !cup.busy ? L(['No connection to the league right now.', 'Ingen kontakt med ligan just nu.']) : L(['Play today\'s hole to join this week\'s league!', 'Spela dagens hål för att gå med i veckans liga!']), r.x + 4, y + 10, r.w - 8, { color: PAL.wd3, align: 'c' }); if (!S.daily[today()]) button(c, r.x + 30, y + 44, r.w - 60, 26, L(['Today\'s hole', 'Dagens hål']), () => { G.close(); playDaily(); }, { kind: 'gold', icon: 'sun' }); return; }
  // din plats först, och hur många poäng som fattas till pallen
  const me = rows.findIndex((q) => q.jag);
  if (me >= 0) {
    panel(c, r.x, y, r.w, 30, 'plank');
    text(c, L(['Your place: {0} of {1}', 'Din plats: {0} av {1}'], me + 1, rows.length), r.x + 8, y + 6, { color: PAL.au0, shadow: PAL.wd4 });
    const gap = me > 2 ? rows[2].poang - rows[me].poang + 1 : 0;
    text(c, me <= 2 ? L(['On the podium! Keep it up.', 'På pallen! Håll i det.']) : L(['{0} points to place 3', '{0} poäng till plats 3'], gap), r.x + 8, y + 17, { color: PAL.cr1 });
    y += 34;
  }
  const rowH = 18, off = scroll(c, 'cup', r.x, y, r.w, r.y + r.h - y, rows.length * rowH);
  rows.forEach((q, i) => {
    const yy = y + i * rowH - off;
    if (q.jag) rect(c, r.x, yy, r.w - 4, rowH - 2, PAL.au0);
    const col = i < 3 ? [PAL.au2, PAL.st2, PAL.wd1][i] : PAL.for1;
    text(c, String(i + 1), r.x + 10, yy + 4, { align: 'c', color: col });
    if (i < 3) icon(c, 'trophy', r.x + 16, yy - 1);
    text(c, q.namn || '?', r.x + 34, yy + 4, { color: PAL.for1 });
    text(c, L(['{0} p · {1} d', '{0} p · {1} d'], q.poang, q.dagar), r.x + r.w - 10, yy + 4, { align: 'r', color: PAL.wd3 });
  });
  endScroll(c);
};

// ---------- inställningar ----------
// en rad är 26 bildpunkter hög (44 pt på en iPhone) och hela raden går att trycka på
function toggle(c, x, y, w, label, on, fn, ic) {
  icon(c, ic, x, y + 5);
  text(c, label, x + 20, y + 10, { color: PAL.for1 });
  const bx = x + w - 30;
  hit(x, y, w, 26, fn);
  const sp = on ? [PAL.gr0, PAL.gr1, PAL.gr3] : [PAL.pa4, PAL.pa3, PAL.pa2];
  rect(c, bx + 1, y + 6, 28, 15, PAL.pn4); rect(c, bx, y + 7, 30, 13, PAL.pn4);
  rect(c, bx + 1, y + 7, 28, 13, sp[1]); rect(c, bx + 1, y + 7, 28, 2, sp[0]); rect(c, bx + 2, y + 19, 26, 1, sp[2]);
  const kx = bx + (on ? 15 : 1);
  rect(c, kx, y + 7, 14, 13, PAL.pn4); rect(c, kx + 1, y + 8, 12, 11, PAL.pa1); rect(c, kx + 1, y + 8, 12, 1, PAL.white); rect(c, kx + 1, y + 16, 12, 3, PAL.pa3); rect(c, kx + 5, y + 11, 1, 4, PAL.pa3); rect(c, kx + 8, y + 11, 1, 4, PAL.pa3);
  rect(c, x, y + 25, w, 1, PAL.pa2);
}
M.settings = (c) => {
  const r = modal(c, 232, 362, L(['Settings', 'Inställningar']), G.close);
  const contentH = 3 * 26 + 34 + 7 * 29;
  const off = scroll(c, 'settings', r.x, r.y, r.w, r.h - 26, contentH);
  let y = r.y - off;
  toggle(c, r.x + 2, y, r.w - 6, L(['Music', 'Musik']), musicOn(), () => setMusic(!musicOn()), musicOn() ? 'music' : 'music_off'); y += 26;
  toggle(c, r.x + 2, y, r.w - 6, L(['Sound', 'Ljud']), soundOn(), () => setSfx(!soundOn()), soundOn() ? 'sound' : 'sound_off'); y += 26;
  toggle(c, r.x + 2, y, r.w - 6, L(['Reminders', 'Påminnelser']), notisOn(), () => setNotis(!notisOn()), notisOn() ? 'bell' : 'bell_off'); y += 26;
  // språket som två knappar (en strömbrytare med texten «Svenska» sa inte vad «av» betydde)
  text(c, L(['Language', 'Språk']), r.x + 4, y + 13, { color: PAL.for1 });
  const lw = Math.floor((r.w - 66) / 2);
  button(c, r.x + 58, y + 4, lw, 26, 'English' + (LANG === 'en' ? ' ✓' : ''), () => { if (LANG !== 'en') setLang('en'); }, { kind: LANG === 'en' ? 'gold' : 'cream' });
  button(c, r.x + 62 + lw, y + 4, lw, 26, 'Svenska' + (LANG === 'sv' ? ' ✓' : ''), () => { if (LANG !== 'sv') setLang('sv'); }, { kind: LANG === 'sv' ? 'gold' : 'cream' });
  y += 34;
  const b = (label, ic, fn, kind = 'cream') => { button(c, r.x, y, r.w - 4, 26, label, fn, { kind, icon: ic }); y += 29; };
  b(L(['Show the guide again', 'Visa guiden igen']), 'guide', () => { G.close(); G.guideRestart(); });
  b(L(['More games from 8bitcat', 'Fler spel från 8bitcat']), 'more', () => { G.modal = 'more'; G.st8('fler_spel'); }, 'green');
  b(L(['Restore purchases', 'Återställ köp']), 'restore', doRestore);
  b(L(['Rate the game', 'Betygsätt spelet']), 'rate', () => openUrl(`https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`));
  b(L(['Reset my code', 'Nollställ min kod']), 'friends', async () => {
    if (G.resetAsk !== Math.floor(G.t / 8)) { G.resetAsk = Math.floor(G.t / 8); say1(L(['Tap again to erase your code and friends from the server.', 'Tryck igen för att radera din kod och dina vänner från servern.'])); return; }
    const q = await vanner.nollstall(); G.resetAsk = null;
    say1(q.ok ? L(['Erased. You have a new code.', 'Raderat. Du har fått en ny kod.']) : L(['Could not reach the server. Try again later.', 'Kunde inte nå servern. Försök igen senare.']), q.ok ? 'good' : 'bad');
  });
  b(L(['Privacy', 'Integritet']), 'info', () => openUrl(WEB + 'privacy.html'));
  b(L(['Support', 'Support']), 'info', () => openUrl(WEB + 'support.html'));
  endScroll(c);
  text(c, '8bitcat', r.x + r.w / 2, r.y + r.h - 23, { align: 'c', color: PAL.pa4 });
  text(c, `Pine Putt ${VERSION}${G.appinfo ? ' · ' + G.appinfo : ''}`, r.x + r.w / 2, r.y + r.h - 12, { align: 'c', color: PAL.pa4 });
};

const moreIcons = {};
// ikonen: Apples (mzstatic) när listan kom från appar.8bitcat.io, annars spelets egen img/more/<id>.jpg
function moreIcon(g) {
  const k = g.ikon || g.id;
  if (!(k in moreIcons)) {
    const i = new Image(); moreIcons[k] = null;
    i.onload = () => { moreIcons[k] = i; };
    i.onerror = () => { if (g.ikon) { delete moreIcons[k]; g.ikon = ''; } };
    i.src = g.ikon || `img/more/${g.id}.jpg`;
  }
  return moreIcons[k];
}
// «Fler spel från 8bitcat»: listan från appar.8bitcat.io via flerspel8 (sparad 12 h); utan nät MORE i data.js
const BUNDLE = 'io.eightbitcat.putteringpines';
const reservMore = () => MORE.filter((g) => g.id !== APP_STORE_ID && (!g.bara || g.bara === LANG))
  .map((g) => ({ id: g.id, bundle: '', namn: g[LANG] || g.en || g.sv, ikon: '', url: `https://apps.apple.com/app/id${g.id}?pt=129555837&ct=putteringpines-flerspel&mt=8` }));
const fler = { list: null, lang: null, busy: false };
function flerLista() {
  if ((!fler.list || fler.lang !== LANG) && !fler.busy) {
    fler.busy = true; fler.lang = LANG;
    const reserv = reservMore();
    const p = window.flerspel8?.hamta ? window.flerspel8.hamta({ app: 'putteringpines', bundle: BUNDLE, reserv }) : Promise.resolve(reserv);
    p.then((l) => { fler.list = (l || []).filter((g) => g && g.id !== APP_STORE_ID && g.bundle !== BUNDLE); }, () => { fler.list = reserv; })
      .finally(() => { fler.busy = false; if (!fler.list?.length) fler.list = reserv; });
  }
  return fler.list || reservMore();
}
M.more = (c) => {
  const r = modal(c, 236, 330, L(['More games', 'Fler spel']), G.close);
  const list = flerLista();
  const y0 = r.y + para(c, L(['Our other games in the App Store. A tap opens the App Store.', 'Våra andra spel i App Store. Ett tryck öppnar App Store.']), r.x + 2, r.y, r.w - 4, { color: PAL.wd3 }) * LINE + 3;
  const rowH = 38, off = scroll(c, 'more', r.x, y0, r.w, r.y + r.h - y0, list.length * rowH);
  list.forEach((g, i) => {
    const yy = y0 + i * rowH - off;
    if (yy < y0 - rowH || yy > r.y + r.h) return;
    panel(c, r.x, yy, r.w - 4, rowH - 3, 'birch');
    const im = moreIcon(g);
    rect(c, r.x + 3, yy + 2, 30, 30, PAL.wd4);
    if (im) { c.save(); c.imageSmoothingEnabled = true; c.drawImage(im, r.x + 4, yy + 3, 28, 28); c.restore(); }
    para(c, g.namn, r.x + 38, yy + 6, r.w - 64, { color: PAL.for1 });
    icon(c, 'play', r.x + r.w - 24, yy + 9);
    hit(r.x, yy, r.w - 4, rowH - 3, () => { G.st8('fler_spel_tryck'); openUrl(g.url || `https://apps.apple.com/app/id${g.id}`); });
  });
  endScroll(c);
};

// spelets egen ruta före Apples fråga om notiser (efter första sänkta hålet)
M.notis = (c) => {
  const r = modal(c, 214, 180, L(['A hole a day', 'Ett hål om dagen']), null);
  rect(c, r.x, r.y + 2, 48, 62, PAL.pn4); drawAreaArt(c, 'meadow', 'open', r.x + 1, r.y + 3, 46, 60, G.t);
  drawMoss(c, r.x + 15, r.y + 58, { kind: 'flower', body: 0, t: G.t, seed: 2, cheer: true });
  para(c, L(['Nicely putted! A new hole opens every day. Shall the moss folk let you know?', 'Snyggt slag! Ett nytt hål öppnar varje dag. Ska mossfolket säga till?']), r.x + 52, r.y + 2, r.w - 54, { color: PAL.for1 });
  para(c, L(['At most one reminder a day. You can turn it off in the settings.', 'Högst en påminnelse om dagen. Du kan stänga av det i inställningarna.']), r.x + 2, r.y + 72, r.w - 4, { color: PAL.wd3, align: 'c' });
  button(c, r.x, r.y + r.h - 58, r.w, 28, L(['Yes, remind me', 'Ja, påminn mig']), () => { G.close(); askOnce(); }, { kind: 'gold', icon: 'bell' });
  button(c, r.x + 30, r.y + r.h - 26, r.w - 60, 26, L(['Not now', 'Inte nu']), () => { declineAsk(); G.close(); }, { kind: 'cream' });
};
export { BALLS };
