// Puttering Pines – start och huvudloop.
import { cv, ctx, V, resize, PAL, rect, drawScaled, SPR, worldCanvas } from './gfx.js';
import { text } from './font.js';
import { initInput, begin, end } from './ui.js';
import { G, drawToast, say1 } from './app.js';
import { L } from './i18n.js';
import { S, isNew, persist, markDay, rank, streakNow, today, owns, finishHole, holesIn, nextHole, addCones, bumpStreak, giftReady, bagOffer, doneIn, nextGoal } from './state.js';
import { AREAS } from './data.js';
import { drawPlay, leaveHole, restartHole, _play, _shoot } from './play.js';
import { drawHome, drawMap, drawModal, _modalClosed, playHole, playDaily, productName, drawFlyOn, conesShown } from './screens.js';
G.conesShown = conesShown;
import { HOLES } from './holes.js';
import { dailyHole } from './daily.js';
import { starsFor, scoreName, cupPoints, MAX_STROKES } from './golf.js';
import { unlock, music, ambience, play } from './sound.js';
import { startShop } from './shop.js';
import { startNotify, canAsk } from './notify.js';
import { happyMoment } from './rate.js';
import { startaAppuppdatering, appinfo, vidAppinfo } from './appupdate.js';
import { shareResult, shareInvite } from './share.js';
import { vanner } from './vanner.js';
import { VERSION, STATS_APP } from './config.js';
import { record, CH_CONES } from './utmaning.js';

try { window.stats8?.start(STATS_APP, { version: VERSION, befintlig: false, ...(S.t0 ? { forsta: new Date(S.t0).toISOString().slice(0, 10) } : {}) }); } catch { /* ingen statistik */ }
startaAppuppdatering();
const visaInfo = () => appinfo().then((i) => { G.appinfo = [i.app && `app ${i.app}`, i.vantar && `→ ${i.vantar}`].filter(Boolean).join(' '); }).catch(() => {});
visaInfo(); vidAppinfo(visaInfo);

G.leave = leaveHole;
G.restart = restartHole;
G.share = (r) => shareResult(r);
G.invite = () => { const k = vanner.kod(); if (!k) { say1(L(['No connection to the server right now.', 'Ingen kontakt med servern just nu.']), 'bad'); return; } shareInvite(k); G.st8('bjud_in'); };

// ---------- guiden: 1 = första hålet (dra och släpp), 3–6 = startskärmen (hål, parken, dagens hål, gåvan) ----------
G.guide = 0;
// steget sparas, så att guiden fortsätter på startskärmen om appen stängs mitt i (och inte börjar om på hål 1)
G.guideNext = (n) => { G.guide = n; S.seen.guideStep = n; if (n > 6) { G.guide = 0; S.seen.guide = 1; G.st8('intro_klar'); } else G.st8('intro_steg_' + n); persist(); };
G.guideSkip = () => { G.st8('intro_hoppad'); G.st8('intro_hoppad_' + G.guide); G.guide = 0; S.seen.guide = 1; persist(); };
G.guideRestart = () => { G.guide = 1; playHole(HOLES[0]); };

// väskan visas efter en bra runda (birdie, hole in one eller en klar del), en gång per erbjudande, inte vid start
G.bagAfterGood = (why) => {
  if (!bagOffer() || owns('vaska')) return false;
  const key = 'vaska_' + Math.floor(S.bagUntil / 1e6);
  if (S.seen[key]) return false;
  S.seen[key] = 1; persist();
  G.show('shop', { from: 'bra_runda', mark: 'vaska', pitch: why === 'del' ? L(['Well done! The ranger has a starter offer for you, for 72 hours.', 'Bra jobbat! Banvakten har ett starterbjudande till dig, i 72 timmar.']) : L(['Nice putt! The ranger has a starter offer for you, for 72 hours.', 'Snyggt slag! Banvakten har ett starterbjudande till dig, i 72 timmar.']) });
  return true;
};

// ---------- ett hål i parken är klart ----------
G.onHoleDone = (r) => {
  const h = r.hole, first = !Object.keys(S.holes).length;
  const res = finishHole(h, r.strokes, r.shots);
  const list = holesIn(h.area), i = list.findIndex((x) => x.id === h.id);
  const next = list[i + 1] || nextHole();
  const areaDone = res.first && doneIn(h.area) === list.length;
  let note = '';
  if (r.picked) note = L(['The moss folk carried it in. Try again for stars!', 'Mossfolket bar in den. Försök igen för stjärnor!']);
  else if (res.best) note = L(['New personal best!', 'Nytt personligt rekord!']);
  if (areaDone) { const g = nextGoal(); note = L(['{0} is done!', '{0} är klar!'], L(AREAS[h.area].name)) + (g.kind === 'repair' ? ' ' + L(['Next: repair {0}.', 'Nästa: laga {0}.'], L(AREAS[g.area].name)) : ''); }
  // tre utmaningar per hål: 5 kottar för varje ny
  let chal = null, chCones = 0;
  if (r.chal) { const rc = record(h.id, r.chal); chal = rc.list; if (rc.fresh) { chCones = addCones(rc.fresh * CH_CONES); for (let i = 0; i < rc.fresh; i++) G.st8('utmaning_klar'); if (chal.every((c) => c.done)) G.st8('utmaningar_alla'); } persist(); }
  G.show('result', { title: scoreName(r.strokes, r.par), strokes: r.strokes, par: r.par, stars: r.picked ? 0 : res.stars, cones: res.cones + chCones, chal, chCones, note, ghost: r.ghost, next: areaDone ? null : next, t0: G.t, hole: h, picked: r.picked });
  if (first) G.st8('forsta_vinst');
  // nytt eget rekord → servern (kompisarna ser spökbollen, och den vars rekord slogs får en notis)
  if (!r.picked && (res.first || res.best) && r.shots) vanner.hal({ hal: h.id, slag: Math.min(20, r.strokes), spok: r.shots, hn: h.name }).catch(() => {});
  if (res.first && h.n === 3 && h.area === 'meadow') G.st8('hal3_klar');
  if (res.first && h.n === 9) G.st8('del_' + h.area + '_klar');
  if (areaDone) play('trofe');
  const bag = !first && !r.picked && (areaDone || r.strokes < r.par) && G.bagAfterGood(areaDone ? 'del' : 'slag');   // högst en ruta efter resultatet
  if (first && canAsk()) G.show('notis');
  else if (!bag && !first && !r.picked && r.strokes < r.par) happyMoment(r.strokes === 1 ? 'hio' : 'birdie', S.days.length);
  if (!bag && areaDone) { const g = nextGoal(); if (g.kind === 'repair' && S.cones < g.cost && S.days.length >= 2 && !owns('vaska')) G.show('shop', { from: 'del_klar', mark: bagOffer() ? 'vaska' : 'kottpase', pitch: L(['{0} more pinecones to repair {1}.', '{0} kottar till för att laga {1}.'], g.cost - S.cones, L(AREAS[g.area].name)) }); }
};

// ---------- dagens hål är klart ----------
G.onDailyDone = (r) => {
  const date = r.daily, rec = S.daily[date], first = !rec, isToday = date === today();
  const stars = r.picked ? 0 : starsFor(r.strokes, r.par), points = r.picked ? 0 : cupPoints(r.strokes, r.par);
  let cones = 0, streak = null;
  if (first) {
    S.daily[date] = { strokes: r.strokes, stars, points, shots: r.shots };
    cones = addCones(stars * 5 + 5);
    if (isToday) {
      streak = bumpStreak();
      vanner.rapportera({ dag: date, slag: Math.min(20, r.strokes), par: r.par, poang: points, spok: r.shots, streak: streakNow(), rang: rank() });
    }
    persist();
  }
  let note = first ? (isToday ? L(['+{0} cup points this week', '+{0} turneringspoäng den här veckan'], points) : '') : L(['Only your first round counts for the cup.', 'Bara din första runda räknas i turneringen.']);
  if (streak?.froze) note += ' ' + L(['Your freeze saved the streak!', 'Frysskyddet räddade sviten!']);
  G.show('result', { title: scoreName(r.strokes, r.par), strokes: r.strokes, par: r.par, stars, cones, note, ghost: r.ghost, daily: date, hole: r.hole, t0: G.t });
  if (streak?.milestone) { play('streak'); G.show('reward', { icon: 'flame', title: L(['{0} days in a row!', '{0} dagar i rad!'], streak.milestone), body: L(['The moss folk are cheering for you. Keep it going!', 'Mossfolket jublar för dig. Fortsätt så!']) }); G.st8('svit_' + streak.milestone); }
  if (first && isToday) G.st8('dagens_klar');
  if (canAsk()) G.show('notis');
  else if (first && !r.picked && r.strokes < r.par && !G.bagAfterGood('slag')) happyMoment('dagens', S.days.length);
};

// ---------- start ----------
let ready = false;
resize(); initInput(cv);
window.addEventListener('resize', resize); window.addEventListener('orientationchange', () => setTimeout(resize, 200));
const firstTouch = () => { unlock(); if (ready) music(G.screen === 'play' ? 'bana' : 'meny'); window.removeEventListener('pointerdown', firstTouch); };
window.addEventListener('pointerdown', firstTouch);
G.onScreen = (s) => { if (s === 'home' || s === 'map') music('meny'); };

function boot() {
  ready = true;
  markDay();
  startShop((k) => { if (k) G.show('reward', { icon: 'check', title: productName(k), body: L(['Thank you! Your purchase is ready.', 'Tack! Ditt köp är klart.']) }); });
  startNotify((djup, data) => {
    if (G.screen === 'play') return;
    // «X slog ditt rekord på …» öppnar just det hålet med kompisens spökboll
    const h = djup === 'hal' && HOLES.find((x) => x.id === data?.hal);
    if (h && S.holes[h.id]) { G.close?.(); playHole(h); G.st8('rekord_notis'); return; }
    if (S.daily[today()]) G.show('daily'); else playDaily();
  });
  ambience('amb_skog');
  // första starten går rakt in i första hålet med guiden (ingen inloggning, inga frågor)
  if (!isNew && !S.seen.guide && (S.seen.guideStep || 0) >= 3) G.guide = S.seen.guideStep;   // fortsätt guiden på startskärmen
  else if (isNew || !S.seen.guide) { if (!S.seen.guide) G.guide = 1; persist(); playHole(HOLES[0]); }
  else {
    if (giftReady()) G.show('gift');
    bagOffer();   // startar erbjudandets 72 timmar från tredje speltillfället; rutan kommer efter en bra runda (G.bagAfterGood)
  }
  // djuplänk putteringpines://v/<kod> lägger till en kompis
  try {
    const App = window.Capacitor?.Plugins?.App;
    App?.addListener?.('appUrlOpen', async (e) => { const bm = String(e?.url || '').match(/\/(?:bana|b)\/(\d{6})(?!\d)/); if (bm) { if (G.screen !== 'play') { const { hamtaKod } = await import('./egen.js'); hamtaKod(bm[1]); } return; } const k = vanner.kodUrLank?.(e?.url || ''); if (!k) return; const res = await vanner.laggTill(k); if (res?.ok) { say1(L(['Friend added!', 'Kompis tillagd!'])); G.show('friends'); } });
  } catch { /* ok */ }
}
boot();

// övergången mellan startskärmen, kartan och hålen: skärmen tonas fram ur skogens mörker medan löv blåser förbi (0,35 s)
let lastScreen = null, transT = -9;
const LEAF = ['#5f9a3a', '#8bbf4a', '#d8a63a', '#b8682a'];
function drawTrans(c) {
  if (G.screen !== lastScreen) { if (lastScreen !== null) transT = G.t; lastScreen = G.screen; }
  const k = (G.t - transT) / 0.35;
  if (k >= 1 || k < 0) return;
  c.save(); c.globalAlpha = (1 - k) * 0.8; rect(c, 0, 0, V.W, V.H, PAL.for0); c.restore();
  for (let i = 0; i < 9; i++) {
    const y = (i * 53 + 17) % V.H, x = -16 + (V.W + 40) * Math.min(1, k * 1.25 - (i % 3) * 0.08) + Math.sin((k * 8 + i) * 1.7) * 4;
    const fy = y + Math.sin(k * 10 + i) * 6, col = LEAF[i % 4];
    const flip = Math.sin(k * 14 + i * 2) > 0;   // lövet vänder sig i vinden
    rect(c, x - 1, fy + 2, 6, 1, 'rgba(10,18,8,0.5)');
    rect(c, x, fy, 5, 2, col); rect(c, x + 1, fy - 1, flip ? 3 : 2, 1, col); rect(c, x + 1, fy + 2, 3, 1, col);
    rect(c, x + 1, fy, 3, 1, flip ? '#e6d08e' : PAL.for0);
  }
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; G.t += dt;
  ctx.imageSmoothingEnabled = false;
  begin();
  if (!ready) {
    rect(ctx, 0, 0, V.W, V.H, PAL.for1);
    text(ctx, 'PINE PUTT', V.W / 2, V.H / 2 - 20, { align: 'c', color: PAL.au1, scale: 2, outline: PAL.for0 });
  } else {
    if (G.screen !== 'play') worldCanvas(0);
    if (G.screen === 'play') drawPlay(ctx, dt); else if (G.screen === 'map') drawMap(ctx); else drawHome(ctx, dt);
    drawTrans(ctx);
    if (G.modal) drawModal(ctx); else _modalClosed();
    drawFlyOn(ctx);
    drawToast(ctx);
  }
  end();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// för proven (tools/*.mjs)
window.__pp = Object.assign(window.__pp || {}, { G, S, V, HOLES, persist, playHole, playDaily, dailyHole, _play, _shoot, MAX_STROKES, get ready() { return ready; } });
