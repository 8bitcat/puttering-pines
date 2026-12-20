// Tre utmaningar per hål i parken (s3 i apprapporten, 2026-12-19). Ger 5 kottar var första gången och ett skäl att
// spela om hålen. Alla tre går alltid att klara (kontrollerat med boten):
//   1 slag  – sänk den på par − 1 slag (botens bästa, par = boten + 1)
//   2 studs – studsa i en sten (eller gruvvagn), på en svamp, i vändkorset eller i räcket, efter vad hålet har
//   3 ren   – undvik sanden, håll dig torr, eller högst 2 studsar i räcket (inget slagtak: korta puttar klarar det)
// Sparas som en bitmask per hål i S.ch.
import { L } from './i18n.js';
import { S } from './state.js';
import { PAL, rect } from './gfx.js';
import { text } from './font.js';

export const CH_CONES = 5;
const has = (C, ch) => C.hole.map.some((r) => r.includes(ch));

export function challenges(C) {
  const par = C.hole.par, n = Math.max(1, par - 1);
  const stone = C.circles.some((c) => c.mat === 'stone') || C.segs.some((s) => s.mat === 'stone');
  const steps = C.hole.map.some((r) => /[NEUW]/.test(r));
  const studs = C.portals?.length && !steps ? { k: 'portal', txt: L(['Roll through a portal', 'Rulla genom en portal']) }
    : steps ? { k: 'step', txt: L(['Bounce up the steps', 'Studsa uppför trappan']) }
    : stone ? { k: 'stone', txt: L(['Bounce off a stone', 'Studsa i en sten']) }
    : C.slides.length ? { k: 'stone', txt: L(['Bump a mine cart', 'Studsa i en gruvvagn']) }
      : C.circles.some((c) => c.mat === 'mush') ? { k: 'mush', txt: L(['Bounce on a mushroom', 'Studsa på en svamp']) }
        : C.spins.length ? { k: 'spin', txt: L(['Spin the turnstile', 'Snurra vändkorset']) }
          : { k: 'wood', txt: L(['Bank it off a rail', 'Studsa i räcket']) };
  const ren = has(C, 'k') ? { k: 'reed', txt: L(['Stay out of the reeds', 'Undvik vassen']) }
    : has(C, 's') ? { k: 'sand', txt: L(['Stay out of the sand', 'Undvik sanden']) }
    : has(C, 'w') ? { k: 'water', txt: L(['Stay dry: no splash', 'Håll dig torr: inget plask']) }
      : { k: 'rails', txt: L(['Touch the rails 2 times at most', 'Högst 2 studsar i räcket']) };
  return [
    { id: 'slag', txt: n === 1 ? L(['Hole in one', 'Hole in one']) : L(['Sink it in {0} strokes', 'Sänk den på {0} slag'], n), n },
    { id: 'studs', txt: studs.txt, k: studs.k },
    { id: 'ren', txt: ren.txt, k: ren.k },
  ];
}
// tr = det som hänt under hålet: { hit: {stone, mush, spin, wood}, wood: antal, sand, water }
export function judge(list, tr, strokes, picked) {
  return list.map((c) => {
    let ok = false;
    if (!picked) {
      if (c.id === 'slag') ok = strokes <= c.n;
      else if (c.id === 'studs') ok = !!tr.hit[c.k];
      else ok = c.k === 'reed' ? !tr.reed : c.k === 'sand' ? !tr.sand : c.k === 'water' ? !tr.water : tr.wood <= 2;
    }
    return { ...c, ok };
  });
}
export const chMask = (id) => (S.ch && S.ch[id]) || 0;
export const chCount = (id) => { const m = chMask(id); return (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1); };
// sparar nya klara utmaningar → [{...c, done, fresh}] och antal nya
export function record(id, judged) {
  S.ch ||= {};
  let m = S.ch[id] || 0, fresh = 0;
  const out = judged.map((c, i) => { const was = (m >> i) & 1, nu = !was && c.ok; if (nu) { m |= 1 << i; fresh++; } return { ...c, done: !!(was || c.ok), fresh: nu }; });
  S.ch[id] = m;
  return { list: out, fresh };
}

// en ruta med bock (grön = klar, guld = ny nu)
export function chBox(c, x, y, on, fresh) {
  rect(c, x, y, 8, 8, PAL.wd3); rect(c, x + 1, y + 1, 6, 6, on ? (fresh ? PAL.au1 : PAL.gr3) : PAL.pa2);
  if (on) { const k = fresh ? PAL.wd3 : PAL.gr0; rect(c, x + 2, y + 4, 1, 1, k); rect(c, x + 3, y + 5, 1, 1, k); rect(c, x + 4, y + 4, 1, 1, k); rect(c, x + 5, y + 3, 1, 1, k); rect(c, x + 6, y + 2, 1, 1, k); }
}
// listan på spelskärmen före första slaget (play.js)
export function drawChalList(c, list, id, x, y, w) {
  const m = chMask(id);
  list.forEach((ch, i) => { const on = !!((m >> i) & 1); chBox(c, x, y + i * 11, on, false); text(c, ch.txt, x + 12, y + i * 11, { color: on ? PAL.gr0 : PAL.for1 }); });
}
