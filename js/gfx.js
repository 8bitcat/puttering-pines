// Ritytan och grafiken. Canvas i heltalsskala, logisk bredd 216–264 px, stående. All grafik är handpixlad i koden
// (sprites som rader av tecken, se SPR nedan) eller ritad ruta för ruta (banan), i konceptets palett:
// #1b2a1f skog, #4f8a3c gräs, #e9f0d0 ljus, #c46a2b trä, #f2d34b guld.
import { text } from './font.js';

export const PAL = {
  for0: '#0d160f', for1: '#1b2a1f', for2: '#243a22', for3: '#2f4b2a', for4: '#3c5e33',
  gr0: '#386a2c', gr1: '#4f8a3c', gr2: '#5c9a45', gr3: '#76b453', gr4: '#9fd170',
  cr0: '#f6f8e6', cr1: '#e9f0d0', cr2: '#cfd9ae', cr3: '#a7b585', cr4: '#7b8a5e',
  wd0: '#eab070', wd1: '#c46a2b', wd2: '#934c20', wd3: '#643117', wd4: '#3d1d0e',
  st0: '#d6d2c2', st1: '#a8a596', st2: '#7a786d', st3: '#53524b', st4: '#36352f',
  wa0: '#bfe8ee', wa1: '#7cc4d4', wa2: '#4a95b2', wa3: '#2f6b8a', wa4: '#1f4a66',
  sa0: '#f6e6b0', sa1: '#e6cd88', sa2: '#c9a860', sa3: '#9c7c40',
  au0: '#fff6b8', au1: '#f2d34b', au2: '#d9a32a', au3: '#9c6a16',
  rd0: '#f49a7a', rd1: '#e0563f', rd2: '#a8342a', rd3: '#6e1f1c',
  sky0: '#ffcf86', sky1: '#e08a4a', sky2: '#a85a3a',
  white: '#fbfbf2', ink: '#1b2a1f', shadow: 'rgba(8,16,10,0.35)',
  // gränssnittets ram (2026-12-14): mörkt furu/valnöt, mässing, pergament, varmt bläck
  pn0: '#a06c43', pn1: '#7a4b2c', pn2: '#613a22', pn3: '#472918', pn4: '#24140b',
  br0: '#fff3c0', br1: '#f2c94e', br2: '#c58f2a', br3: '#7e5016',
  pa0: '#fdf6e2', pa1: '#f4e8c8', pa2: '#e8d7aa', pa3: '#cfb47e', pa4: '#9a7b4b',
  ink2: '#2b1a0e', veil: 'rgba(10,14,8,0.74)',
};

// färghjälp för gränssnittet: blanda och skugga #rrggbb
const hx = (s) => parseInt(s.slice(1, 7), 16);
const cs = (n) => '#' + (n & 0xffffff).toString(16).padStart(6, '0');
export function mixc(a, b, t) {
  const A = hx(a), B = hx(b), f = (s) => Math.round(((A >> s) & 255) + (((B >> s) & 255) - ((A >> s) & 255)) * t);
  return cs((f(16) << 16) | (f(8) << 8) | f(0));
}
export const shade = (a, k) => mixc(a, k < 1 ? '#000000' : '#ffffff', k < 1 ? 1 - k : k - 1);

export const cv = typeof document !== 'undefined' ? document.getElementById('game') : null;
export const ctx = cv ? cv.getContext('2d') : null;
export const V = { W: 216, H: 400, S: 5, top: 0, bot: 0, cx: 0, cw: 216 };
// banans egen duk under gränssnittet (zoom i steg, se play.js): en bildpunkt = Sw skärmpixlar, så pixlarna blir jämna
export const wcv = typeof document !== 'undefined' ? document.getElementById('world') : null;
export const wctx = wcv ? wcv.getContext('2d', { alpha: false }) : null;
export function worldCanvas(Sw) {
  if (!wcv) return null;
  if (!Sw) { if (wcv.style.display !== 'none') wcv.style.display = 'none'; return null; }
  const dpr = window.devicePixelRatio || 1, w = Math.ceil(V.W * V.S / Sw), h = Math.ceil(V.H * V.S / Sw);
  if (wcv.width !== w || wcv.height !== h || wcv.dataset.sw !== String(Sw)) {
    wcv.width = w; wcv.height = h; wcv.dataset.sw = String(Sw);
    wcv.style.width = (w * Sw / dpr) + 'px'; wcv.style.height = (h * Sw / dpr) + 'px';
    wctx.imageSmoothingEnabled = false;
  }
  if (wcv.style.display !== 'block') wcv.style.display = 'block';
  return { c: wctx, W: w, H: h };
}

let probe = null;
function insets() {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
    document.body.appendChild(probe);
  }
  const cs = getComputedStyle(probe);
  return { top: parseFloat(cs.paddingTop) || 0, bot: parseFloat(cs.paddingBottom) || 0 };
}
export function resize() {
  const dpr = window.devicePixelRatio || 1, iw = window.innerWidth, ih = window.innerHeight;
  const dw = Math.round(iw * dpr), dh = Math.round(ih * dpr);
  const S = Math.max(1, Math.min(Math.floor(dw / 216), Math.floor(dh / 400)));
  V.S = S; V.W = Math.ceil(dw / S); V.H = Math.ceil(dh / S);
  cv.width = V.W; cv.height = V.H;
  cv.style.width = (V.W * S / dpr) + 'px'; cv.style.height = (V.H * S / dpr) + 'px';
  ctx.imageSmoothingEnabled = false;
  const ins = insets();
  let top = ins.top, bot = ins.bot;
  const native = !!window.Capacitor?.isNativePlatform?.();
  if (native && top === 0 && ih / iw > 2) { top = 50; bot = 30; }
  const q = new URLSearchParams(location.search);
  if (q.has('notch')) { top = 59; bot = 34; }
  V.top = Math.ceil(top * dpr / S); V.bot = Math.ceil(bot * dpr / S);
  V.cw = Math.min(V.W, 264); V.cx = Math.floor((V.W - V.cw) / 2);
  V.px = (cssX) => cssX * dpr / S;
}

// ---------- små hjälpare ----------
export function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
export const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export const hash2 = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const dither = (x, y, f) => f * 16 > BAYER[(x & 3) + (y & 3) * 4] + 0.5;

// ---------- sprites: rader av tecken, varje tecken en färg ur en palett (punkt = genomskinlig) ----------
const sprCache = new Map();
export function sprite(name, rows, pal) {
  const key = name;
  if (sprCache.has(key)) return sprCache.get(key);
  if (typeof document === 'undefined') return null;
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const k = document.createElement('canvas'); k.width = w; k.height = h;
  const g = k.getContext('2d');
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const col = pal[r[x]]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } } });
  sprCache.set(key, k);
  return k;
}
export function draw(c, im, x, y, flip = false) {
  if (!im) return;
  if (flip) { c.save(); c.translate(Math.round(x) + im.width, Math.round(y)); c.scale(-1, 1); c.drawImage(im, 0, 0); c.restore(); } else c.drawImage(im, Math.round(x), Math.round(y));
}
export function drawScaled(c, im, x, y, s, flip = false) {
  if (!im) return;
  c.save(); c.imageSmoothingEnabled = false; c.translate(Math.round(x), Math.round(y));
  if (flip) { c.translate(im.width * s, 0); c.scale(-1, 1); }
  c.drawImage(im, 0, 0, im.width * s, im.height * s); c.restore();
}

// Konceptets egna figurer (16×16), med färgerna från konceptsidan
const P_VAKT = { 0: PAL.for1, 1: PAL.wd4, 2: PAL.for4, 3: '#e8b48a', 4: PAL.wd1, 5: PAL.au1, 6: PAL.cr1 };
const P_KOTTE = { 0: PAL.wd4, 1: PAL.wd3, 2: PAL.gr2, 4: PAL.wd2, 5: PAL.wd1, 6: PAL.wd0 };
const P_MOSSA = { 0: PAL.for1, 1: PAL.gr0, 2: PAL.gr2, 6: PAL.cr0 };
const P_FLAGGA = { 0: PAL.for1, 1: PAL.gr0, 3: PAL.cr2, 4: PAL.wd2, 5: PAL.au1, 6: PAL.au0 };
const P_GRAN = { 0: PAL.for0, 1: PAL.for3, 2: PAL.gr0, 4: PAL.wd3, 6: PAL.gr2 };
export const SPR = {
  vakt: () => sprite('vakt', ['................', '.....00000......', '....0262220.....', '...000000000....', '....0603030.....', '....0333330.....', '...004444400....', '..04644444440...', '..04444554440...', '..03044444030...', '....0222220.0...', '....0220220.0...', '....0220220..0..', '....0110110..0..', '...0110.0110000.', '...0000.0000....'], P_VAKT),
  kotte: () => sprite('kotte', ['................', '.......00.......', '......0220......', '.....004400.....', '....04654540....', '...0445445440...', '...0654454410...', '..045445445410..', '..044544544110..', '..045445441410..', '...0445441410...', '...0454414110...', '....04441410....', '.....041410.....', '......0110......', '.......00.......'], P_KOTTE),
  mossa: () => sprite('mossa', ['................', '..0..........0..', '.020...00...020.', '.020.002200.020.', '..020062220020..', '...0262222220...', '...0266226620...', '...0260220620...', '...0222222220...', '...0221111220...', '...0122222210...', '...0112222110...', '....01111110....', '....0110.0110...', '....0000.0000...', '................'], P_MOSSA),
  mossaHopp: () => sprite('mossaHopp', ['..0..........0..', '.020...00...020.', '.020.002200.020.', '..020062220020..', '...0262222220...', '...0266226620...', '...0260220620...', '...0222222220...', '...0221661220...', '...0122222210...', '...0112222110...', '....01111110....', '...0110..0110...', '...000....000...', '................', '................'], P_MOSSA),
  flagga: () => sprite('flagga', ['................', '...00000000000..', '...06055555550..', '...03055545550..', '...03055444550..', '...03055444550..', '...03055545550..', '...03055555550..', '...03000000000..', '...030..........', '...030..........', '...030..........', '.00030000.......', '0111311110......', '0111111110......', '.00000000.......'], P_FLAGGA),
  gran: () => sprite('gran', ['.......00.......', '......0260......', '......0220......', '.....026220.....', '.....022210.....', '....02622210....', '...0222222110...', '....02222110....', '...0262222210...', '..022222222110..', '.02222222221110.', '..000004400000..', '......0440......', '......0410......', '......0410......', '.....000000.....'], P_GRAN),
};

// ---------- ikoner 12×12 (ritade i 16×16-ruta) ----------
const IP = { k: PAL.for1, w: PAL.white, c: PAL.cr1, C: PAL.cr3, g: PAL.gr2, G: PAL.gr0, y: PAL.au1, Y: PAL.au2, o: PAL.wd1, O: PAL.wd2, b: PAL.wd3, r: PAL.rd1, R: PAL.rd2, s: PAL.st1, S: PAL.st2, a: PAL.wa1, A: PAL.wa2, x: PAL.for3 };
const ICONS = {
  kotte: ['....kk......', '...kGgk.....', '..kOOOOk....', '.kOoOoOOk...', '.kOOoOoOk...', 'kOoOOoOOOk..', 'kOOoOOoOOk..', '.kOoOoOOk...', '.kOOOoOk....', '..kOoOk.....', '...kOk......', '....k.......'],
  star: ['.....kk.....', '....kyyk....', '....kyyk....', 'kkkkkyykkkkk', 'kyyyyyyyyyyk', '.kyyyyyyyyk.', '..kyyyyyyk..', '..kyyyyyyk..', '.kyyykkyyyk.', '.kyyk..kyyk.', 'kyyk....kyyk', 'kkk......kkk'],
  stare: ['.....kk.....', '....kCCk....', '....kCCk....', 'kkkkkCCkkkkk', 'kCCCCCCCCCCk', '.kCCCCCCCCk.', '..kCCCCCCk..', '..kCCCCCCk..', '.kCCCkkCCCk.', '.kCCk..kCCk.', 'kCCk....kCCk', 'kkk......kkk'],
  flame: ['.....k......', '....kyk.....', '....kyyk....', '...kyyyk.k..', '...kyyyykyk.', '..kyyoyyyyk.', '..kyyooyyyk.', '.kyyoooyyyk.', '.kyoooooyyk.', '.kyooRooyk..', '..kyoooyk...', '...kkkkk....'],
  gift: ['..kk...kk...', '.krrk.krrk..', '..krrkrrk...', 'kkkkkkkkkkkk', 'kyyyyrryyyyk', 'kyyyyrryyyyk', 'kkkkkkkkkkkk', '.kYYYrrYYYk.', '.kYYYrrYYYk.', '.kYYYrrYYYk.', '.kYYYrrYYYk.', '.kkkkkkkkkk.'],
  shop: ['....kkkk....', '...k....k...', '...k....k...', '.kkkkkkkkkk.', '.koooooooook', 'kooOooooOook', 'koooooooooOk', 'kooooyyooook', 'koooyyyyoook', 'kooooyyooook', 'kOoooooooOOk', '.kkkkkkkkkk.'],
  map: ['kkk...kkk...', 'kcckkkcckkkk', 'kcGckcgckcck', 'kcgcckcgcCck', 'kcccckcccgck', 'kcrcckccgcck', 'kccrckcccCck', 'kcccrkcgccck', 'kcCcckcrccck', 'kccgckccrrck', 'kkkkkkkkkkkk', '............'],
  friends: ['..kkk...kkk.', '.kcccc.kcccc', '.kckck.kckck', '.kcccc.kcccc', '..kkk...kkk.', '.kgggk.kyyyk', 'kggggk kyyyyk', 'kgGggkkyYyyk', 'kggggkkyyyyk', 'kkkkkkkkkkkk', '............', '............'],
  settings: ['....kkkk....', '.kk.kSSk.kk.', 'kSSkkSSkkSSk', '.kSSSSSSSSk.', '.kSSkkkkSSk.', 'kkSk....kSkk', 'kSSk....kSSk', '.kSSkkkkSSk.', '.kSSSSSSSSk.', 'kSSkkSSkkSSk', '.kk.kSSk.kk.', '....kkkk....'],
  trophy: ['kkkkkkkkkkkk', 'kyyyyyyyyyyk', 'kykyyyyyykyk', 'kykyyyyyykyk', '.kkyyyyyykk.', '...kyyyyk...', '....kyyk....', '.....kk.....', '....kYYk....', '...kYYYYk...', '..kkkkkkkk..', '..kOOOOOOk..'],
  ghost: ['...kkkkk....', '..kccccck...', '.kcccccccck.', '.kckkcckkck.', '.kckkcckkck.', '.kccccccccck', 'kccccccccck.', 'kcccccccccck', 'kcccccccccck', 'kcckccckccck', 'kck.kck.kcck', 'kk...k...kk.'],
  club: ['.........kk.', '........kSk.', '.......kSk..', '......kSk...', '.....kSk....', '....kSk.....', '...kSk......', '..kSk.......', '.kSSkkk.....', 'kSSSSSSk....', 'kkkkkkkk....', '............'],
  ball: ['............', '....kkkk....', '...kwwwwk...', '..kwwwwcwk..', '..kwcwwwck..', '..kwwwcwCk..', '..kwcwwCCk..', '...kCCCCk...', '....kkkk....', '............', '............', '............'],
  lock: ['...kkkkk....', '..kSSSSSk...', '..kSk.kSk...', '..kSk.kSk...', 'kkkkkkkkkkk.', 'kyyyyyyyyyk.', 'kyyyykyyyyk.', 'kyyykkkyyyk.', 'kyyyykyyyyk.', 'kYYYYYYYYYk.', 'kkkkkkkkkkk.', '............'],
  check: ['............', '..........kk', '.........kgk', '........kggk', '.......kggk.', 'kk....kggk..', 'kgk..kggk...', 'kggkkggk....', '.kgggggk....', '..kgggk.....', '...kkk......', '............'],
  close: ['............', '.kk......kk.', '.kck....kck.', '..kck..kck..', '...kckkck...', '....kcck....', '....kcck....', '...kckkck...', '..kck..kck..', '.kck....kck.', '.kk......kk.', '............'],
  back: ['............', '.....kk.....', '....kck.....', '...kck......', '..kcckkkkkk.', '.kcccccccck.', '.kcccccccck.', '..kcckkkkkk.', '...kck......', '....kck.....', '.....kk.....', '............'],
  play: ['............', '..kk........', '..kcck......', '..kcccck....', '..kcccccck..', '..kccccccck.', '..kccccccck.', '..kcccccck..', '..kcccck....', '..kcck......', '..kk........', '............'],
  pause: ['............', '.kkkk..kkkk.', '.kcck..kcck.', '.kcck..kcck.', '.kcck..kcck.', '.kcck..kcck.', '.kcck..kcck.', '.kcck..kcck.', '.kcck..kcck.', '.kcck..kcck.', '.kkkk..kkkk.', '............'],
  retry: ['....kkkk....', '..kkccccck..', '.kcck..kcck.', '.kck....kk..', 'kck.........', 'kck.....kkkk', 'kck.....kcck', 'kck......kck', '.kck....kcck', '.kcckkkkcck.', '..kkcccckk..', '....kkkk....'],
  sound: ['.....k......', '....kck..k..', '...kcck...k.', 'kkkccck.k.k.', 'kcccccck.k.k', 'kcccccck.k.k', 'kcccccck.k.k', 'kkkccck.k.k.', '...kcck...k.', '....kck..k..', '.....k......', '............'],
  sound_off: ['.....k......', '....kck.....', '...kcck.....', 'kkkccck.....', 'kcccccck.r.r', 'kcccccck..r.', 'kcccccck.r.r', 'kkkccck.....', '...kcck.....', '....kck.....', '.....k......', '............'],
  music: ['....kkkkkkk.', '....kcccccck', '....kckkkkck', '....kck..kck', '....kck..kck', '....kck..kck', '..kkkck.kkck', '.kccccckccck', 'kcccccckccck', 'kcccccck.kk.', '.kccck......', '..kkk.......'],
  music_off: ['....kkkkkkk.', '....kcccccck', '....kckkkkck', '....kck..kck', '....kck..kck', '....kck..kck', '..kkkck.kkck', '.kccccck.r.r', 'kcccccck..r.', 'kcccccck.r.r', '.kccck......', '..kkk.......'],
  bell: ['.....kk.....', '....kyyk....', '...kyyyyk...', '..kyyyyyyk..', '..kyyyyyyk..', '..kyyyyyyk..', '.kyyyyyyyyk.', '.kyyyyyyyyk.', 'kYYYYYYYYYYk', 'kkkkkkkkkkkk', '....kyyk....', '.....kk.....'],
  bell_off: ['.....kk.....', '....kCCk....', '...kCCCCk..r', '..kCCCCCCkr.', '..kCCCCCCr..', '..kCCCCCrk..', '.kCCCCCrCCk.', '.kCCCCrCCCk.', 'kCCCCrCCCCCk', 'kkkkrkkkkkkk', '...r.kCCk...', '..r...kk....'],
  restore: ['....kkkk....', '..kkyyyykk..', '.kyyk..kyyk.', '.kyk....kk..', 'kyk.........', 'kyk...kkkkk.', 'kyk...kyyyk.', 'kyk....kyyk.', '.kyk..kyyyk.', '.kyykkyykyk.', '..kkyyyk.kk.', '....kkk.....'],
  share: ['.....kk.....', '....kcck....', '...kcccck...', '..kkkcckkk..', '....kcck....', '....kcck....', 'kkk.kcck.kkk', 'kck.kkkk.kck', 'kck......kck', 'kckkkkkkkkck', 'kcccccccccck', 'kkkkkkkkkkkk'],
  info: ['...kkkkkk...', '..kccccccck.', '.kcccckccck.', 'kccccccccck.', 'kccckkkcccck', 'kccccckcccck', 'kccccckcccck', 'kccccckcccck', 'kcccckkkccck', '.kccccccccck', '..kccccccck.', '...kkkkkk...'],
  rate: ['.....kk.....', '....kyyk....', '....kyyk....', 'kkkkkyykkkkk', 'kyyyyyyyyyyk', '.kyyyyyyyyk.', '..kyyyyyyk..', '..kyyyyyyk..', '.kyyykkyyyk.', '.kyyk..kyyk.', 'kyyk....kyyk', 'kkk......kkk'],
  more: ['kkkkk.kkkkk.', 'kgggk.kyyyk.', 'kgggk.kyyyk.', 'kgggk.kyyyk.', 'kkkkk.kkkkk.', '............', 'kkkkk.kkkkk.', 'kaaak.krrrk.', 'kaaak.krrrk.', 'kaaak.krrrk.', 'kkkkk.kkkkk.', '............'],
  sun: ['.....k......', '..k..k..k...', '...k.k.k....', '....kkk.....', '.k.kyyyk.k..', 'kkkyyyyykkk.', '.k.kyyyk.k..', '....kkk.....', '...k.k.k....', '..k..k..k...', '.....k......', '............'],
  calendar: ['.k..k..k..k.', 'kkkkkkkkkkkk', 'krrrrrrrrrrk', 'kkkkkkkkkkkk', 'kckckckckcck', 'kkkkkkkkkkkk', 'kckckckckcck', 'kkkkkkkkkkkk', 'kckckckckyyk', 'kkkkkkkkkyyk', 'kckckckckcck', 'kkkkkkkkkkkk'],
  hammer: ['.kkkkkk.....', 'kSSSSSSk....', 'kSSSSSSSk...', '.kkkkSSk....', '.....kOk....', '.....kOk....', '.....kOk....', '.....kOk....', '.....kOk....', '.....kOk....', '.....kOk....', '.....kkk....'],
  leaf: ['.......kkkk.', '.....kkgggk.', '....kggggGk.', '...kgggggGk.', '..kgggggGk..', '..kgggGGgk..', '.kgggGgggk..', '.kggGgggk...', '.kgGggkk....', '.kGkkk......', 'kk..........', '............'],
  cup: ['............', '............', '...kkkkkk...', '..kkkkkkkk..', '.kkkkkkkkkk.', '.kkkkkkkkkk.', '..kkkkkkkk..', '...kkkkkk...', '............', '............', '............', '............'],
  next: ['............', 'kk....kk....', 'kck...kck...', 'kcck..kcck..', 'kccck.kccck.', 'kcccckkcccck', 'kcccckkcccck', 'kccck.kccck.', 'kcck..kcck..', 'kck...kck...', 'kk....kk....', '............'],
  home: ['.....kk.....', '....kook....', '...kooook...', '..kooooook..', '.kooooooook.', 'kkkkkkkkkkkk', '.kcccccccck.', '.kcckkkccck.', '.kcckykccck.', '.kcckkkccck.', '.kcccccccck.', '.kkkkkkkkkk.'],
  guide: ['...kkkkkk...', '..kccccccck.', '.kcckkkkccck', '.kckccccckck', '.kcccccckcck', '.kcccccckcck', '.kccccckccck', '.kcccckcccck', '.kcccccccck.', '.kcccckcccck', '..kccccccck.', '...kkkkkk...'],
};
// Omritade ikoner (2026-12-14). Utan 'k' får ikonen sin kontur automatiskt (se iconSprite).
Object.assign(IP, { Z: PAL.au0, h: PAL.wd0, p: PAL.rd0, l: PAL.gr3, L: PAL.gr4, d: PAL.st3, q: PAL.st0, e: PAL.pa1, E: PAL.pa3, m: PAL.wa0, B: PAL.wd4, u: '#efc39a', U: '#c98d62', n: PAL.pn1, N: PAL.pn3 });
Object.assign(ICONS, {
  gift: ['..rr....rr..', '.rppr..rppr.', '.rRprrrrpRr.', '..rrrrrrrr..', 'ZZZZZppZZZZY', 'yyyyyrRyyyyY', 'YYYYYrRYYYYY', '.yyyyrRyyyY.', '.yyyyrRyyyY.', '.yyyyrRyyyY.', '.YYYYrRYYYY.', '.YYYYRRYYYY.'],
  map: ['eeeEEEEeeeee', 'ellEEEERepRe', 'lllEEEEeeRee', 'eleEEEEReRpe', 'eeeEEERReeee', 'eeeEERRElle.', 'eeeEEEEElll.', 'eeeREEEeele.', 'eeREEEEeeeee', 'eRREEEEeeGee', 'eeeEEEEeeeee', '............'],
  shop: ['....BBBB....', '...BOOOOB...', '...BO..OB...', '.hhhhhhhhhh.', 'hhhhhhhhhhhh', 'oooooooooooO', 'OOOOOZyOOOOO', 'oooooyYooooO', 'ooooooooooOO', 'ooooooooooOO', 'OOOOOOOOOOOO', '.OOOOOOOOOO.'],
  trophy: ['..ZZZZZZZZ..', 'yy.ZZyyyY.yy', 'y..ZyyyyY..y', 'y..ZyyyyY..y', '.yyZyyyyYyy.', '...ZyyyyY...', '....yyYY....', '.....yY.....', '.....yY.....', '...ZZyyYY...', '..OOOOOOOO..', '..BBBBBBBB..'],
  friends: ['.......UUU..', '..uuu.uuuuU.', '.uuuuuuBuBU.', '.uBuBuuuuuU.', '.uuuuU.UUU..', '..UUU.yyyyy.', '.lllllyyyyyY', 'llllllyyyyyY', 'lllllllyyyYY', 'lggggggYYYYY', 'gGGGGGGYYYYY', '............'],
  sun: ['.....yy.....', '.yy..yy..yy.', '.yy......yy.', '....ZZyy....', '...ZZyyyY...', 'yy.ZyyyyY.yy', 'yy.yyyyYY.yy', '...yyyYYY...', '....yYYY....', '.yy......yy.', '.yy..yy..yy.', '.....yy.....'],
  check: ['............', '..........ll', '.........lll', '........lll.', '.......lll..', 'll....lll...', 'lll..lll....', '.lllllll....', '..lllll.....', '...lll......', '....l.......', '............'],
  play: ['............', '..LL........', '..llll......', '..llllll....', '..llllllll..', '..lllllllll.', '..lllllllll.', '..llllllgg..', '..llllgg....', '..llgg......', '..gg........', '............'],
  home: ['.....RR.....', '....RrrR....', '...RrrrrR...', '..RrrrrrrR..', '.RrrrrrrrrR.', 'RRRRRRRRRRRR', '.eeeeeeeeeE.', '.eeennneeeE.', '.eeenNneamE.', '.eeenNneeeE.', '.EEEnNnEEEE.', '............'],
  next: ['............', 'LL....LL....', 'lll...lll...', 'llll..llll..', 'lllll.lllll.', 'llllllllllll', 'lllllglllllg', 'llllg.llllg.', 'lllg..lllg..', 'llg...llg...', 'gg....gg....', '............'],
  close: ['............', '.ee......ee.', '.eee....eee.', '..eee..eee..', '...eeeeee...', '....eeee....', '....eeee....', '...eeeeee...', '..eee..eee..', '.eee....eee.', '.ee......ee.', '............'],
  back: ['............', '.....ee.....', '....eee.....', '...eee......', '..eeeeeeeee.', '.eeeeeeeeee.', '.eeeeeeeeee.', '..eeeeeeeee.', '...eee......', '....eee.....', '.....ee.....', '............'],
  pause: ['............', '.eeee..eeee.', '.eeeE..eeeE.', '.eeeE..eeeE.', '.eeeE..eeeE.', '.eeeE..eeeE.', '.eeeE..eeeE.', '.eeeE..eeeE.', '.eeeE..eeeE.', '.eeeE..eeeE.', '.EEEE..EEEE.', '............'],
  share: ['.....ll.....', '....llll....', '...llllll...', '..llllllll..', '....llll....', '....llll....', 'eee.gggg.eee', 'eee......eee', 'eee......eee', 'eeeeeeeeeeee', 'eeeeeeeeeeeE', 'EEEEEEEEEEEE'],
  retry: ['....yyyy....', '..yyZZZZyy..', '.yZy....yyy.', '.yy.....yyy.', 'yy.....yyyyy', 'yy......yyy.', 'yy.......y..', 'yy..........', '.yy.....yy..', '.yyy...yyY..', '..YyyyyyY...', '....YYYY....'],
  club: ['.........ss.', '........sqs.', '.......sqs..', '......sqs...', '.....sqs....', '....sqs.....', '...sqs......', '..sqs.......', '.sqsSSS.....', 'qqqqqqqS....', 'SSSSSSSS....', '............'],
  lock: ['...sssss....', '..sqqqqqs...', '..sq...Ss...', '..sq...Ss...', 'yyyyyyyyyyy.', 'yZZZZZZZZYy.', 'yZyyyByyyYy.', 'yZyyBByyyYy.', 'yZyyyByyyYy.', 'yYYYYYYYYYy.', 'YYYYYYYYYYY.', '............'],
  calendar: ['.d..d..d..d.', 'RdRRdRRdRRdR', 'rrrrrrrrrrrR', 'RRRRRRRRRRRR', 'eeeeeeeeeeeE', 'eEeEeEeEeEeE', 'eeeeeeeeeeeE', 'eEeEeEeEyyeE', 'eeeeeeeeyyeE', 'eEeEeEeEeEeE', 'eeeeeeeeeeeE', 'EEEEEEEEEEEE'],
  hammer: ['.dddddd.....', 'dqqqqqqd....', 'dssssssSd...', '.ddddssd....', '.....hO.....', '.....hO.....', '.....hO.....', '.....hO.....', '.....hO.....', '.....hO.....', '.....hO.....', '.....OO.....'],
  restore: ['....yyyy....', '..yyZZZZyy..', '.yZy....yyy.', '.yy......y..', 'yy..........', 'yy....yyyyy.', 'yy....ZyyyY.', 'yy.....yyyY.', '.yy...yyyyY.', '.yyy.yyY.yY.', '..YyyyyY..Y.', '....YYY.....'],
  info: ['...aaaaaa...', '..aaaaaaaaA.', '.aaaaeeaaaAA', 'aaaaaeeaaaaA', 'aaaaaaaaaaaA', 'aaaaeeeaaaaA', 'aaaaaeeaaaaA', 'aaaaaeeaaaaA', 'aaaaaeeaaaaA', '.aaaeeeeaaA.', '..aAaaaaAA..', '...AAAAAA...'],
  guide: ['...eeeeee...', '..eeeeeeeeE.', '.eeeddddeeEE', 'eeedeeeedeeE', 'eeeeeeeedeeE', 'eeeeeeedeeeE', 'eeeeeedeeeeE', 'eeeeeedeeeeE', 'eeeeeeeeeeeE', '.eeeeedeeeE.', '..eEeeeeEE..', '...EEEEEE...'],
});
// Ikonbygget (sel-out som i Cafe Tycoon): fyllnaden får ljus kant upptill/vänster och skugga nedtill/höger, 'k' och den
// automatiska konturen blir en mörkare ton av grannfärgen, och hela ikonen får en mjuk skugga snett nedåt. → 14×14
function iconSprite(name, rows) {
  const key = 'i2_' + name;
  if (sprCache.has(key)) return sprCache.get(key);
  if (typeof document === 'undefined') return null;
  const N = 14, at = (x, y) => (x < 1 || y < 1 || x > 12 || y > 12 ? '.' : (rows[y - 1][x - 1] || '.'));
  const isFill = (ch) => ch !== '.' && ch !== 'k' && IP[ch];
  const out = Array.from({ length: N }, () => new Array(N).fill(null));
  const INK = PAL.pn4;
  const selout = (x, y) => { for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) { const ch = at(x + dx, y + dy); if (isFill(ch)) return mixc(shade(IP[ch], 0.42), INK, 0.45); } return INK; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const ch = at(x, y);
    if (ch === 'k') { out[y][x] = selout(x, y); continue; }
    if (isFill(ch)) {
      let col = IP[ch];
      const up = at(x, y - 1), lf = at(x - 1, y), dn = at(x, y + 1), rt = at(x + 1, y);
      if (!isFill(up) || !isFill(lf)) col = mixc(col, '#ffffff', ch === 'y' || ch === 'Z' || ch === 'e' ? 0.4 : 0.26);
      else if (!isFill(dn) || !isFill(rt)) col = shade(col, 0.8);
      out[y][x] = col; continue;
    }
    // tom ruta intill fyllnad → automatisk kontur
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) if (isFill(at(x + dx, y + dy))) { out[y][x] = selout(x, y); break; }
  }
  const k = document.createElement('canvas'); k.width = N + 1; k.height = N + 1;
  const g = k.getContext('2d');
  g.fillStyle = 'rgba(16,8,4,0.38)';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (out[y][x] && !(out[y + 1]?.[x + 1])) g.fillRect(x + 1, y + 1, 1, 1);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (out[y][x]) { g.fillStyle = out[y][x]; g.fillRect(x, y, 1, 1); }
  sprCache.set(key, k);
  return k;
}
export function icon(c, name, x, y) {
  const rows = ICONS[name];
  if (!rows) { rect(c, x + 3, y + 3, 10, 10, PAL.for3); text(c, (name[0] || '?').toUpperCase(), x + 8, y + 4, { align: 'c', color: PAL.au1 }); return; }
  draw(c, iconSprite(name, rows.map((r) => r.replace(/ /g, ''))), x + 1, y + 1);
}

// ---------- rutor och paneler i spelets stil: skyltar av trä, näver och mossa ----------
const pats = new Map();
const PAT_SIZE = { plank: [128, 16], birch: [32, 32], moss: [32, 32], forest: [32, 32] };
function makePat(name) {
  const [W, H] = PAT_SIZE[name] || [16, 16];
  const k = document.createElement('canvas'); k.width = W; k.height = H;
  const g = k.getContext('2d');
  const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const TAU = Math.PI * 2;
  if (name === 'plank') {
    // mörka furubrädor, 8 px höga: lugna ådringsstreck av olika längd, fog nedtill, ljus kant upptill, få stötfogar och en kvist
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const row = y >> 3, ly = y & 7, base = row ? mixc(PAL.pn1, PAL.pn2, 0.16) : PAL.pn1;
      let col = base;
      if (hash2(x >> 3, y, 13 + row) % 5 === 0 && ly > 0 && ly < 7) col = mixc(base, PAL.pn2, 0.3);
      if (ly === 0) col = mixc(base, PAL.pn0, 0.5);
      if (ly === 7) col = PAL.pn3;
      px(x, y, col);
    }
    for (let i = 0; i < 18; i++) {
      const h = hash2(i, 5, 77), row = i & 1, x0 = h % W, len = 10 + ((h >> 8) % 26), ly = 1 + ((h >> 16) % 6), dark = i % 3 !== 0;
      const base = row ? mixc(PAL.pn1, PAL.pn2, 0.16) : PAL.pn1, col = dark ? mixc(base, PAL.pn2, 0.85) : mixc(base, PAL.pn0, 0.38);
      const bend = (h >> 20) % len;
      for (let k = 0; k < len; k++) { const yy = ly + (k > bend && ly < 6 ? 1 : 0); px((x0 + k) % W, row * 8 + yy, col); }
    }
    for (const [jx, row] of [[52, 0], [118, 1]]) for (let ly = 0; ly < 7; ly++) { px(jx, row * 8 + ly, PAL.pn3); px(jx + 1, row * 8 + ly, mixc(PAL.pn1, PAL.pn0, 0.35)); }
    const kx = 86, ky = 4;
    for (const [dx, dy, c2] of [[0, 0, PAL.pn3], [1, 0, PAL.pn3], [-1, 0, PAL.pn2], [2, 0, PAL.pn2], [0, -1, PAL.pn2], [1, -1, PAL.pn2], [0, 1, PAL.pn2], [1, 1, mixc(PAL.pn1, PAL.pn0, 0.4)], [-2, 0, mixc(PAL.pn1, PAL.pn2, 0.5)], [3, 0, mixc(PAL.pn1, PAL.pn2, 0.5)]]) px(kx + dx, ky + dy, c2);
  } else if (name === 'birch') {
    // pergament: mjukt flammigt, glesa fibrer och prickar
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const m = (hash2(x >> 3, y >> 2, 21) % 100) / 100;
      let col = dither(x, y, m * 0.55) ? mixc(PAL.pa1, PAL.pa2, 0.35) : PAL.pa1;
      const h = hash2(x, y, 23);
      if (h % 97 === 0) col = mixc(PAL.pa1, PAL.pa3, 0.45);
      else if (h % 61 === 0) col = PAL.pa0;
      px(x, y, col);
    }
    for (const [x, y, l] of [[3, 5, 4], [19, 13, 3], [9, 24, 5], [24, 28, 3], [27, 3, 2]]) for (let i = 0; i < l; i++) px(x + i, y, mixc(PAL.pa1, PAL.pa2, 0.8));
  } else if (name === 'moss') {
    // mörk mossa: lugn grund med små tuvor (ljus topp, mörk fot)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const m = (hash2(x >> 2, y >> 2, 5) % 100) / 100;
      px(x, y, dither(x, y, m * 0.5) ? mixc(PAL.for2, PAL.for1, 0.5) : PAL.for2);
    }
    for (let i = 0; i < 6; i++) {
      const h = hash2(i, 7, 31), tx = h % W, ty = (h >> 8) % H;
      const lt = mixc(PAL.for2, PAL.for3, 0.6); px(tx, ty, lt); px((tx + 1) % W, ty, lt); px((tx + 1) % W, (ty + 1) % H, mixc(PAL.for2, PAL.for1, 0.7));
    }
  } else if (name === 'forest') {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const m = (hash2(x >> 3, y >> 3, 9) % 100) / 100;
      let col = dither(x, y, m * 0.35) ? PAL.for2 : PAL.for1;
      if (hash2(x, y, 19) % 47 === 0) col = PAL.for0;
      px(x, y, col);
    }
    // små granbarr
    for (let i = 0; i < 5; i++) { const h = hash2(i, 3, 41), bx = h % W, by = (h >> 8) % H; px(bx, by, PAL.for3); px((bx + 1) % W, (by + 1) % H, PAL.for3); px((bx + 2) % W, by, PAL.for2); }
  }
  return k;
}
export function fillPat(c, name, x, y, w, h) {
  let p = pats.get(name);
  if (!p) { p = c.createPattern(makePat(name), 'repeat'); pats.set(name, p); }
  c.save(); c.translate(Math.round(x), Math.round(y)); c.fillStyle = p; c.fillRect(0, 0, Math.round(w), Math.round(h)); c.restore();
}
// mässingsspik 2×2
export function nail(c, x, y) { rect(c, x, y, 2, 2, PAL.br2); rect(c, x, y, 1, 1, PAL.br0); rect(c, x + 1, y + 1, 1, 1, PAL.br3); }
// rundad ram: fyller (x,y,w,h) utom de fyra hörnpixlarna
export function rrect(c, x, y, w, h, col) { rect(c, x + 1, y, w - 2, h, col); rect(c, x, y + 1, w, h - 2, col); }
function dropShadow(c, x, y, w, h) { rect(c, x + 1, y + h, w - 1, 1, 'rgba(6,8,4,0.5)'); rect(c, x + 2, y + h + 1, w - 3, 1, 'rgba(6,8,4,0.22)'); }
// kind: 'plank' (mörk furuskylt med mässingsspik), 'birch' (pergament), 'moss' (mörk mossa i träram)
export function panel(c, x, y, w, h, kind = 'birch') {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (w < 4 || h < 4) return;
  dropShadow(c, x, y, w, h);
  if (kind === 'plank') {
    rrect(c, x, y, w, h, PAL.pn4);
    fillPat(c, 'plank', x + 1, y + 1, w - 2, h - 2);
    rect(c, x + 2, y + 1, w - 4, 1, PAL.pn0); rect(c, x + 1, y + 2, 1, h - 4, mixc(PAL.pn1, PAL.pn0, 0.6));
    rect(c, x + 2, y + h - 2, w - 4, 1, PAL.pn3); rect(c, x + w - 2, y + 2, 1, h - 4, PAL.pn3);
    if (w >= 48 && h >= 24) {   // inskuren list runt kanten
      rect(c, x + 3, y + 3, w - 6, 1, PAL.pn3); rect(c, x + 3, y + 4, 1, h - 7, PAL.pn3);
      rect(c, x + 4, y + h - 4, w - 7, 1, mixc(PAL.pn1, PAL.pn0, 0.5)); rect(c, x + w - 4, y + 4, 1, h - 7, mixc(PAL.pn1, PAL.pn0, 0.5));
    }
    if (w >= 20 && h >= 14) for (const [nx, ny] of [[x + 2, y + 2], [x + w - 4, y + 2], [x + 2, y + h - 4], [x + w - 4, y + h - 4]]) nail(c, nx, ny);
  } else if (kind === 'moss') {
    rrect(c, x, y, w, h, PAL.pn4);
    rect(c, x + 1, y + 1, w - 2, h - 2, PAL.pn2);
    rect(c, x + 2, y + 1, w - 4, 1, PAL.pn0); rect(c, x + 1, y + 2, 1, h - 4, PAL.pn1);
    rect(c, x + 2, y + 2, w - 4, h - 4, PAL.for0);
    fillPat(c, 'moss', x + 3, y + 3, w - 6, h - 6);
    rect(c, x + 3, y + h - 3, w - 6, 1, mixc(PAL.for2, PAL.for4, 0.5)); rect(c, x + w - 3, y + 3, 1, h - 6, mixc(PAL.for2, PAL.for4, 0.35));
    if (w >= 40 && h >= 30) for (const [nx, ny] of [[x + 1, y + 1], [x + w - 3, y + 1], [x + 1, y + h - 3], [x + w - 3, y + h - 3]]) nail(c, nx, ny);
  } else {
    rrect(c, x, y, w, h, PAL.pn3);
    fillPat(c, 'birch', x + 1, y + 1, w - 2, h - 2);
    rect(c, x + 2, y + 1, w - 4, 1, PAL.pa0); rect(c, x + 1, y + 2, 1, h - 4, PAL.pa0);
    rect(c, x + 2, y + h - 2, w - 4, 1, PAL.pa2); rect(c, x + w - 2, y + 2, 1, h - 4, PAL.pa2);
    if (h >= 16 && w >= 24) {   // prickad stämpelkant
      c.fillStyle = mixc(PAL.pa2, PAL.pa3, 0.6);
      for (let i = x + 3; i < x + w - 3; i += 2) { c.fillRect(i, y + 2, 1, 1); c.fillRect(i, y + h - 3, 1, 1); }
      for (let j = y + 4; j < y + h - 3; j += 2) { c.fillRect(x + 2, j, 1, 1); c.fillRect(x + w - 3, j, 1, 1); }
    }
    // hörnlappar
    if (w >= 30 && h >= 20) for (const [cx2, cy2, sx, sy] of [[x + 1, y + 1, 1, 1], [x + w - 2, y + 1, -1, 1], [x + 1, y + h - 2, 1, -1], [x + w - 2, y + h - 2, -1, -1]]) {
      rect(c, cx2, cy2, 1, 1, PAL.pa4); rect(c, cx2 + sx, cy2, 1, 1, PAL.pa3); rect(c, cx2, cy2 + sy, 1, 1, PAL.pa3);
    }
  }
}

// sken i tre plana ringar (inget raster)
const glows = new Map();
export function glow(c, x, y, r, color = '#f2d34b', strength = 1) {
  r = Math.max(2, Math.round(r));
  const key = r + color;
  let g = glows.get(key);
  if (!g) {
    g = document.createElement('canvas'); g.width = g.height = r * 2;
    const k = g.getContext('2d'); k.fillStyle = color;
    for (let py = 0; py < r * 2; py++) for (let px = 0; px < r * 2; px++) {
      const d = Math.hypot(px - r + 0.5, py - r + 0.5) / r; if (d >= 1) continue;
      k.globalAlpha = d < 0.4 ? 0.8 : d < 0.7 ? 0.42 : 0.18; k.fillRect(px, py, 1, 1);
    }
    glows.set(key, g);
  }
  c.save(); c.globalAlpha = Math.min(1, 0.22 * strength); c.globalCompositeOperation = 'lighter'; c.drawImage(g, Math.round(x - r), Math.round(y - r)); c.restore();
}

// ---------- bollarna: utseende (spelaren väljer i boden) ----------
export const BALLS = {
  vit: { a: PAL.white, b: PAL.cr2, o: PAL.st3 },
  kotte: { a: PAL.wd0, b: PAL.wd2, o: PAL.wd4 },
  mossa: { a: PAL.gr3, b: PAL.gr0, o: PAL.for1 },
  glod: { a: PAL.au1, b: PAL.rd1, o: PAL.rd3 },
  guld: { a: PAL.au0, b: PAL.au2, o: PAL.au3 },
  is: { a: PAL.wa0, b: PAL.wa2, o: PAL.wa4 },
  run: { a: '#c6c2b0', b: '#807d71', o: '#2a2925', dots: '#5fd0c0' },
  dimma: { a: '#e4ece6', b: '#9fb8ae', o: '#2a3a34', dots: '#c9a0e8' },
  topp: { a: '#f4f8fa', b: '#7a9ab8', o: '#24303e', dots: '#2f6e4a' },
  spok: { a: '#e8e4ff', b: '#a89ee0', o: '#4a4380' },
  svamp: { a: PAL.rd1, b: PAL.rd2, o: PAL.rd3, dots: PAL.white },
  natt: { a: '#5a5f8a', b: '#33375c', o: '#14162a', dots: PAL.au0 },
  // Lyktbollarna: lys = skenets färg (play.js lyser runt bollen, starkast i gruvan och kärret)
  lyktgul: { a: '#fff2b8', b: '#f2b840', o: '#6a3a10', lys: '#ffd86a' },
  lysmask: { a: '#eaffd6', b: '#7ed860', o: '#1e4a22', lys: '#b8ff8a' },
  manljus: { a: '#eef7ff', b: '#7ab8f0', o: '#1c3258', lys: '#9fd4ff' },
  rosen: { a: '#fff0f6', b: '#f08ac0', o: '#5a1e40', lys: '#ff9ad0' },
};
export function drawBall(c, x, y, skin = 'vit', alpha = 1, scale = 1) {
  const B = BALLS[skin] || BALLS.vit;
  c.save(); c.globalAlpha = alpha;
  const X = Math.round(x - 2.5 * scale), Y = Math.round(y - 2.5 * scale), s = scale;
  if (alpha >= 1) rect(c, X + s, Y + 4 * s, 4 * s, 2 * s, PAL.shadow);
  rect(c, X + s, Y, 3 * s, 5 * s, B.o); rect(c, X, Y + s, 5 * s, 3 * s, B.o);
  rect(c, X + s, Y + s, 3 * s, 3 * s, B.a); rect(c, X + 2 * s, Y + 3 * s, 2 * s, s, B.b); rect(c, X + 3 * s, Y + 2 * s, s, s, B.b);
  rect(c, X + s, Y + s, s, s, PAL.white);
  if (B.dots) rect(c, X + 2 * s, Y + 2 * s, s, s, B.dots);
  c.restore();
}
// spåren efter bollen
export const TRAILS = { prickar: { col: PAL.cr1 }, lov: { col: PAL.gr3, leaf: true }, gnistor: { col: PAL.au1, spark: true }, eldflugor: { col: '#d8ff7a', fly: true }, bubblor: { col: PAL.wa0, bub: true }, lyktsken: { col: '#ffe08a', lys: true } };
