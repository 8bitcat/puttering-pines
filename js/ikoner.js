// Ikonerna, kotten och bollarna (omritningen 2026-12-23). Varje ikon målas i en 16×16-buffert med spelets ramper
// (fyra toner: ljus, bas, skugga, djup skugga; ljuset uppifrån vänster) och får en varm sel-out-kontur av bygget.
// Stora ikoner (26×26) och stora bollar målas i sin egen storlek, aldrig uppskalade: samma bildpunkt överallt.
const hx = (s) => parseInt(s.slice(1, 7), 16);
const mix = (a, b, t) => { const A = hx(a), B = hx(b), f = (s) => Math.round(((A >> s) & 255) + (((B >> s) & 255) - ((A >> s) & 255)) * t); return '#' + ((f(16) << 16) | (f(8) << 8) | f(0)).toString(16).padStart(6, '0'); };
const INK = '#2a1616';
export const R = {
  gu: ['#fff3ac', '#f9d154', '#dd9c30', '#a4621e'], rd: ['#ffb08c', '#e8624a', '#b83a38', '#7a2230'],
  gr: ['#d2ee86', '#8cc856', '#5a9c44', '#346a3c'], bl: ['#cdf4f6', '#7accde', '#4694ba', '#2c6290'],
  wd: ['#f0c084', '#c87e44', '#965230', '#643222'], st: ['#f4f4ea', '#c6c8c6', '#9096a2', '#5c6274'],
  pa: ['#fffbee', '#f6e9c8', '#dec698', '#a88660'], sk: ['#ffe0ba', '#f0ba8e', '#ca8a68', '#965a4a'],
  ko: ['#dca870', '#a8743e', '#7a4c2a', '#4c2e1e'], or: ['#ffd488', '#f59a44', '#d2642c', '#943a24'], dk: ['#6e5a54', '#4c3a38', '#382828', '#2a1c1e'],
};
class Buf {
  constructor(w, h) { this.w = w; this.h = h; this.a = new Array(w * h).fill(null); }
  p(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.a[y * this.w + x] = c; return this; }
  at(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.a[y * this.w + x] : null; }
  f(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.p(x + i, y + j, c); return this; }
  // fasad platta: ljus över- och vänsterkant, skugga nere till höger
  b(x, y, w, h, r) { this.f(x, y, w, h, r[1]).f(x, y + h - 1, w, 1, r[2]).f(x + w - 1, y, 1, h, r[2]).f(x, y, w, 1, r[0]).f(x, y, 1, h - 1, r[0]); return this.p(x + w - 1, y, r[1]).p(x, y + h - 1, r[1]); }
  // rund form med plana skuggplan
  d(cx, cy, rx, ry, r, cond) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, q = u * u + v * v; if (q > 1 || (cond && !cond(u, v, x, y))) continue;
      const l = -0.6 * u - 0.75 * v + 0.35 * Math.sqrt(1 - q); this.p(x, y, r[l > 0.66 ? 0 : l > -0.12 ? 1 : l > -0.6 ? 2 : 3]);
    } return this;
  }
  // tecken → färg; rader som strängar
  m(x, y, rows, pal) { rows.forEach((s, j) => { for (let i = 0; i < s.length; i++) if (pal[s[i]]) this.p(x + i, y + j, pal[s[i]]); }); return this; }
  l(x0, y0, x1, y1, c, w = 1) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.f(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), w, w, c); return this; }
  // en form ritad med '#' (och hål) får ramp: ljus uppe/vänster, skugga nere/höger
  s(x, y, rows, r) {
    const on = (i, j) => rows[j]?.[i] === '#';
    rows.forEach((q, j) => { for (let i = 0; i < q.length; i++) if (on(i, j)) this.p(x + i, y + j, r[!on(i, j - 1) || (!on(i - 1, j) && on(i + 1, j)) ? 0 : !on(i, j + 1) || !on(i + 1, j) ? 2 : 1]); });
    return this;
  }
  bild(shadow = true) {
    if (typeof document === 'undefined') return null;
    const { w, h } = this, k = document.createElement('canvas'); k.width = w + 1; k.height = h + 1;
    const g = k.getContext('2d'), out = this.a.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!this.at(x, y)) { const n = this.at(x, y + 1) || this.at(x + 1, y) || this.at(x - 1, y) || this.at(x, y - 1); if (n) out[y * w + x] = mix(n, INK, 0.74); }
    if (shadow) { g.fillStyle = 'rgba(20,10,6,0.34)'; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (out[y * w + x]) g.fillRect(x + 1, y + 1, 1, 1); g.clearRect(0, 0, 0, 0); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (out[y * w + x]) { g.fillStyle = out[y * w + x]; g.fillRect(x, y, 1, 1); }
    return k;
  }
}

// ---------- kotten: fjäll i förskjutna rader, spetsig nedåt, med en grankvist ----------
function kotte(g, cx, y0, w, h) {
  const [hi, ba, lo, dk] = R.ko;
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1), half = (w / 2) * Math.sin(Math.PI * (0.16 + 0.8 * Math.pow(v, 0.9))) ** 0.75;
    for (let x = Math.ceil(cx - half); x < cx + half; x++) {
      const u = (x + 0.5 - cx) / (w / 2), row = Math.floor(y / 3), q = (((x - Math.floor(cx) + (row & 1) * 2) % 4) + 4) % 4, yy = y % 3;
      let c = yy === 0 ? (q === 0 ? dk : u < 0 ? hi : ba) : yy === 1 ? (q === 0 ? dk : u < 0.25 ? ba : lo) : q === 2 ? lo : dk;
      if (u > 0.62 && c !== dk) c = c === hi ? ba : lo;
      g.p(x, y0 + y, c);
    }
  }
}
const STAR = ['......##......', '......##......', '.....####.....', '.....####.....', '##############', '.############.', '..##########..', '...########...', '...########...', '..##########..', '..####..####..', '.###......###.', '.#..........#.'];
const NOTE = ['...########', '...########', '...##....##', '...##....##', '...##....##', '...##....##', '...##....##', '.####..####', '#####.#####', '#####.#####', '.###...###.'];
const HORN = ['....##', '...###', '..####', '######', '######', '######', '######', '..####', '...###', '....##'];
const kors = (g) => g.l(10, 6, 14, 10, R.rd[1], 1).l(14, 6, 10, 10, R.rd[1], 1).p(10, 6, R.rd[0]).p(14, 6, R.rd[0]);
const bell = (g, r) => { g.f(7, 1, 2, 2, r[1]).s(3, 3, ['...####...', '..######..', '.########.', '.########.', '.########.', '.########.', '.########.', '##########', '##########'], r).f(3, 11, 10, 1, r[3]).f(7, 13, 2, 1, r[2]); };
const pil = (g, r) => { // rund pil (spela om, återställ)
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const u = x + 0.5 - 8, v = y + 0.5 - 8, q = Math.hypot(u, v), an = Math.atan2(v, u); if (q > 6.5 || q < 4.1 || (an > -0.85 && an < 0.35)) continue; g.p(x, y, r[q > 5.6 && u + v < 0 ? 0 : q < 4.6 && u + v < 0 ? 2 : u + v > 5 ? 2 : 1]); }
  g.s(8, 1, ['.....##', '....###', '..#####', '.######', '#######', '#######'], r);
};
const tarning = (g, x, y, r) => g.b(x, y, 6, 6, r);
const huvud = (g, cx, cy, hair, tr) => { g.d(cx, cy + 5.6, 4.4, 3.6, tr, (u, v, x, y) => y < 14); g.d(cx, cy, 3.4, 3.5, R.sk); g.d(cx, cy - 1.2, 3.7, 2.8, hair, (u, v) => v < 0.15); g.p(cx - 2, cy + 1, INK).p(cx + 1, cy + 1, INK); };
const klubba = (g, skaft, r) => { g.l(12, 1, 6, 11, skaft[1]).l(13, 1, 7, 11, skaft[2]); g.l(12, 1, 11, 3, R.dk[1], 2); return g; };
const ICO = {
  kotte: (g) => { kotte(g, 8, 3, 11, 12); g.f(6, 2, 5, 1, R.ko[2]).f(7, 1, 2, 2, R.ko[1]); g.l(9, 2, 13, 1, R.gr[1]).l(9, 2, 12, 3, R.gr[2]); },
  star: (g) => g.s(1, 1, STAR, R.gu),
  stare: (g) => g.s(1, 1, STAR, ['#b89a78', '#8c6a50', '#6e4e3c', '#4a3028']),
  flame: (g) => { g.s(3, 1, ['....#.....', '....##....', '...###....', '..####..#.', '..####.##.', '.########.', '.########.', '##########', '##########', '##########', '##########', '.########.', '..######..'], R.or); g.s(5, 7, ['..#...', '.###..', '.####.', '######', '######', '.####.'], R.gu); g.f(7, 11, 2, 1, '#fffbe6'); },
  gift: (g) => { g.d(5, 3.6, 2.8, 2.2, R.rd).d(11, 3.6, 2.8, 2.2, R.rd).p(5, 4, R.rd[3]).p(10, 4, R.rd[3]); g.b(1, 5, 14, 4, R.gu).b(2, 9, 12, 6, R.gu).f(3, 9, 10, 1, R.gu[2]); g.b(6, 5, 4, 10, R.rd); },
  map: (g) => { g.b(1, 3, 5, 11, R.pa).b(6, 2, 4, 11, ['#e8d8b0', '#e4d0a0', '#c8ac7c', '#a88660']).b(10, 3, 5, 11, R.pa); g.f(2, 5, 3, 3, R.gr[1]).p(4, 7, R.gr[2]).f(11, 9, 3, 3, R.gr[1]).p(13, 11, R.gr[2]).f(2, 11, 3, 1, R.bl[1]).f(6, 10, 2, 1, R.bl[1]); for (const [x, y] of [[4, 9], [6, 8], [8, 7], [9, 5]]) g.p(x, y, R.rd[2]); g.l(11, 4, 13, 6, R.rd[1]).l(13, 4, 11, 6, R.rd[1]); },
  shop: (g) => { g.l(5, 5, 5, 2, R.wd[2]).f(5, 1, 6, 1, R.wd[1]).f(5, 2, 6, 1, R.wd[3]).f(10, 2, 1, 3, R.wd[3]).p(6, 2, null).f(6, 3, 4, 2, null); g.b(1, 5, 14, 9, R.wd).b(1, 5, 14, 4, ['#f6cc92', '#d88e50', '#a85e34', '#643222']).f(2, 9, 12, 1, R.wd[3]).b(6, 7, 4, 4, R.gu).f(7, 9, 2, 1, R.gu[3]); },
  trophy: (g) => { g.f(1, 2, 2, 1, R.gu[0]).f(1, 3, 1, 3, R.gu[1]).p(2, 6, R.gu[2]).f(13, 2, 2, 1, R.gu[1]).f(14, 3, 1, 3, R.gu[2]).p(13, 6, R.gu[3]).f(3, 7, 1, 1, R.gu[2]).f(12, 7, 1, 1, R.gu[3]); g.s(3, 1, ['##########', '##########', '##########', '##########', '##########', '.########.', '..######..', '...####...', '....##....', '....##....'], R.gu); g.f(4, 2, 2, 4, R.gu[0]).f(10, 2, 2, 4, R.gu[2]).b(5, 11, 6, 1, R.gu).b(3, 12, 10, 3, R.wd); },
  friends: (g) => { huvud(g, 11, 5, R.wd, R.gu); huvud(g, 5, 6, R.dk, R.gr); },
  sun: (g) => { for (const [x, y, w, h] of [[7, 0.6, 2, 2], [7, 13.4, 2, 2], [1, 7, 2, 2], [13, 7, 2, 2], [2.6, 2.6, 2, 2], [11.4, 2.6, 2, 2], [2.6, 11.4, 2, 2], [11.4, 11.4, 2, 2]]) g.f(x, y, w, h, y + x > 16 ? R.gu[2] : R.gu[1]); g.d(8, 8, 4.4, 4.4, R.gu); },
  check: (g) => g.s(1, 2, ['............##', '...........###', '..........####', '.........####.', '##......####..', '###....####...', '####..####....', '.########.....', '..######......', '...####.......', '....##........'], R.gr),
  play: (g) => g.s(3, 1, ['##.........', '####.......', '######.....', '########...', '##########.', '###########', '###########', '##########.', '########...', '######.....', '####.......', '##.........'], R.gr),
  next: (g) => g.s(1, 2, ['##.....##.....', '###....###....', '####...####...', '#####..#####..', '######.######.', '##############', '##############', '######.######.', '#####..#####..', '####...####...', '###....###....', '##.....##.....'], R.gr),
  back: (g) => g.s(1, 2, ['.....##.......', '....###.......', '...####.......', '..############', '.#############', '##############', '##############', '.#############', '..############', '...####.......', '....###.......', '.....##.......'], R.pa),
  close: (g) => g.s(2, 2, ['##........##', '###......###', '####....####', '.####..####.', '..########..', '...######...', '...######...', '..########..', '.####..####.', '####....####', '###......###', '##........##'], R.pa),
  pause: (g) => g.b(3, 2, 4, 12, R.pa).b(9, 2, 4, 12, R.pa),
  home: (g) => { g.b(3, 7, 10, 8, R.pa).f(3, 7, 10, 1, R.pa[3]); g.f(11, 2, 2, 4, R.st[2]); g.s(1, 1, ['......##......', '.....####.....', '....######....', '...########...', '..##########..', '.############.', '##############'], R.rd); g.b(5, 10, 3, 5, R.wd).b(9, 9, 3, 3, R.bl); },
  share: (g) => { g.b(2, 9, 12, 6, R.pa).f(5, 9, 6, 2, null); g.f(4, 9, 8, 3, R.pa[2]); g.s(4, 1, ['...##...', '..####..', '.######.', '########', '..####..', '..####..', '..####..', '..####..', '..####..', '..####..'], R.gr); },
  retry: (g) => pil(g, R.gu),
  restore: (g) => { pil(g, R.bl); g.f(7, 7, 2, 2, R.gu[1]).p(7, 7, R.gu[0]); },
  settings: (g) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const u = x + 0.5 - 8, v = y + 0.5 - 8, q = Math.hypot(u, v), an = Math.atan2(v, u), t = Math.cos(an * 8) > 0.05; if (q > (t ? 7 : 5.4) || q < 2.1) continue; const l = -u - v; g.p(x, y, R.st[q > 4.6 && l > 2 ? 0 : l > -3 ? 1 : 2]); if (q < 3.2) g.p(x, y, R.st[3]); } },
  sound: (g) => { g.s(1, 3, HORN, R.pa); g.l(9, 6, 9, 9, R.bl[1]).l(11, 4, 12, 6, R.bl[1]).l(12, 6, 12, 9, R.bl[1]).l(12, 9, 11, 11, R.bl[2]); },
  sound_off: (g) => { g.s(1, 3, HORN, ['#d8ccb4', '#b8a88c', '#94826a', '#6a5a4a']); kors(g); },
  music: (g) => g.s(2, 2, NOTE, ['#d6b4f0', '#a07cd0', '#7450a4', '#4c3478']),
  music_off: (g) => { g.s(1, 2, NOTE, ['#d8ccb4', '#b8a88c', '#94826a', '#6a5a4a']); kors(g); },
  bell: (g) => bell(g, R.gu),
  bell_off: (g) => { bell(g, ['#d8ccb4', '#b8a88c', '#94826a', '#6a5a4a']); kors(g); },
  lock: (g) => { g.f(5, 1, 6, 2, R.st[1]).f(5, 1, 6, 1, R.st[0]).f(4, 2, 2, 5, R.st[1]).f(10, 2, 2, 5, R.st[2]); g.b(2, 7, 12, 8, R.gu).f(2, 13, 12, 1, R.gu[2]).f(7, 9, 2, 2, R.dk[2]).f(7, 11, 2, 2, R.dk[2]).p(6, 9, R.gu[3]); },
  calendar: (g) => { g.b(1, 3, 14, 12, R.pa).b(1, 3, 14, 4, R.rd); g.f(4, 1, 2, 4, R.st[1]).f(10, 1, 2, 4, R.st[2]); for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) g.f(3 + i * 3, 8 + j * 2, 2, 1, R.pa[3]); g.f(9, 10, 3, 3, R.gu[1]).p(9, 10, R.gu[0]).p(11, 12, R.gu[2]); },
  hammer: (g) => { g.l(8, 7, 3, 13, R.wd[1], 2).l(9, 8, 4, 14, R.wd[2]); g.m(4, 1, ['...ab.....', '..aabb....', '.aabbbbb..', '..bbbbbbb.', '...bbcccbb', '....ccccbb', '......cccc', '.......cc.'], { a: R.st[0], b: R.st[1], c: R.st[2] }); },
  leaf: (g) => { g.s(3, 1, ['........###', '.....######', '...########', '..#########', '.##########', '.#########.', '##########.', '#########..', '########...', '######.....', '###........'], R.gr); g.l(12, 3, 2, 13, R.gr[3]).l(8, 7, 8, 4, R.gr[2]); },
  info: (g) => { g.d(8, 8, 7, 7, R.bl); g.f(7, 4, 2, 2, '#fffbee').f(6, 7, 3, 1, '#fffbee').f(7, 7, 2, 5, '#fffbee').f(6, 11, 4, 1, '#fffbee'); },
  guide: (g) => { g.d(8, 8, 7, 7, R.gr); g.m(5, 4, ['.wwww.', 'ww..ww', '....ww', '..www.', '..ww..', '......', '..ww..'], { w: '#fffbee' }); },
  rate: (g) => g.s(1, 1, STAR, R.gu),
  more: (g) => { tarning(g, 1, 1, R.gr); tarning(g, 9, 1, R.gu); tarning(g, 1, 9, R.bl); tarning(g, 9, 9, R.rd); },
  ghost: (g) => { const r = ['#ffffff', '#ece8ff', '#bcb2ec', '#8c80c8']; g.s(2, 1, ['...######...', '..########..', '.##########.', '.##########.', '############', '############', '############', '############', '############', '############', '############', '############', '##.###.###.#'], r); g.f(5, 5, 2, 3, INK).f(9, 5, 2, 3, INK).p(5, 5, '#fff').p(9, 5, '#fff').f(7, 9, 2, 1, '#8c80c8'); },
  ball: (g) => g.d(8, 8, 5.5, 5.5, ['#ffffff', '#f4f2e4', '#c8cac0', '#949a9c']),
  cup: (g) => g.d(8, 8, 6, 4, R.dk),
  // de fyra klubborna: skaftet och huvudet skiljer dem åt
  putter: (g) => klubba(g, R.st).b(2, 11, 7, 4, R.st),
  kvist: (g) => { klubba(g, R.wd).b(2, 11, 6, 3, R.wd); g.l(9, 5, 6, 3, R.wd[2]); g.d(5, 3, 2.4, 1.8, R.gr).d(13, 7, 2, 1.6, R.gr); g.p(3, 12, R.rd[1]).p(4, 12, R.rd[1]); },
  rot: (g) => { klubba(g, R.wd); g.l(6, 10, 7, 13, R.wd[1], 2).l(7, 13, 3, 14, R.wd[2], 1).l(3, 13, 1, 11, R.wd[1], 2).p(1, 11, R.wd[0]).l(5, 12, 3, 13, R.wd[0]); g.d(10, 7, 1.8, 1.8, R.gr); },
  sten: (g) => { klubba(g, R.wd); g.s(1, 9, ['.#######.', '#########', '#########', '#########', '#########', '.#######.'], ['#e2ded0', '#a8a89e', '#767a80', '#4e5464']); g.l(4, 10, 5, 12, '#5c6274').f(1, 9, 3, 1, R.gr[1]).p(1, 10, R.gr[2]); },
};
ICO.club = ICO.putter;

const cache = new Map();
const cached = (k, f) => { let v = cache.get(k); if (v === undefined) { v = f(); cache.set(k, v); } return v; };
export const harIkon = (n) => !!ICO[n];
export const ikon = (name) => cached('i' + name, () => { const g = new Buf(16, 16); ICO[name](g); return g.bild(); });
// rader med 1 px luft runt om: ikonens yta är 14×14 i mitten, konturen fyller kanten

// ---------- stora ikoner 26×26 (butiken och belöningsrutan) ----------
const STOR = {
  kotte: (g) => { kotte(g, 13, 4, 19, 21); g.f(9, 3, 8, 2, R.ko[2]).f(10, 3, 5, 1, R.ko[1]).f(12, 1, 3, 3, R.ko[1]).f(14, 1, 1, 3, R.ko[2]); g.l(14, 3, 23, 1, R.gr[1]).l(15, 3, 23, 4, R.gr[2]).l(15, 2, 19, 0, R.gr[0]); },
  shop: (g) => { g.f(8, 2, 10, 2, R.wd[1]).f(8, 2, 10, 1, R.wd[0]).f(7, 3, 2, 6, R.wd[1]).f(17, 3, 2, 6, R.wd[3]); g.b(2, 9, 22, 15, R.wd).f(3, 21, 20, 2, R.wd[2]).b(2, 8, 22, 8, ['#f6cc92', '#d88e50', '#a85e34', '#643222']).f(3, 16, 20, 1, R.wd[3]).b(10, 12, 6, 7, R.gu).f(12, 15, 2, 2, R.gu[3]); for (let i = 4; i < 23; i += 3) if (i < 9 || i > 16) g.p(i, 14, '#f6cc92'); g.b(4, 18, 4, 4, R.gr); },
  calendar: (g) => { g.b(2, 4, 22, 20, R.pa).b(2, 4, 22, 7, R.rd); g.b(6, 1, 3, 6, R.st).b(17, 1, 3, 6, R.st); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) g.f(4 + i * 3, 13 + j * 3, 2, 1, R.pa[2]); g.d(17.5, 18.5, 5.4, 5.4, R.gu); g.m(15, 16, ['..#..', '#####', '.###.', '.#.#.'], { '#': '#fffbe6' }); },
  hammer: (g) => { g.l(13, 11, 5, 21, R.wd[1], 3).l(15, 12, 7, 23, R.wd[2], 1).l(12, 11, 4, 21, R.wd[0], 1); g.m(6, 2, ['.....aab........', '....aaabb.......', '...aaabbbb......', '..aaabbbbbbbb...', '..abbbbbbbbbbb..', '...bbbbbbbbcccb.', '....bbbbccccccbb', '.....bbccccccccb', '......ccccccdccc', '........cc..ddcc', '.............dd.'], { a: R.st[0], b: R.st[1], c: R.st[2], d: R.st[3] }); },
  trophy: (g) => { g.f(2, 4, 3, 1, R.gu[0]).f(2, 5, 1, 6, R.gu[1]).f(3, 11, 2, 1, R.gu[2]).f(5, 12, 2, 1, R.gu[2]).f(21, 4, 3, 1, R.gu[1]).f(23, 5, 1, 6, R.gu[2]).f(21, 11, 2, 1, R.gu[3]).f(19, 12, 2, 1, R.gu[3]); g.s(5, 2, ['################', '################', '################', '################', '################', '################', '################', '################', '.##############.', '.##############.', '..############..', '...##########...', '.....######.....', '......####......', '......####......', '......####......'], R.gu); g.f(7, 3, 3, 8, R.gu[0]).f(17, 3, 3, 8, R.gu[2]).m(11, 5, ['..#..', '#####', '.###.', '##.##'], { '#': '#fffbe6' }); g.b(8, 18, 10, 2, R.gu).b(5, 20, 16, 5, R.wd).b(10, 21, 6, 2, R.gu); },
  flagga: (g) => { g.d(13, 21, 11, 4, R.gr); g.d(11, 21.5, 3, 1.4, R.dk); g.f(10, 2, 1, 19, '#fffbee').f(11, 2, 1, 19, R.pa[2]); g.s(12, 3, ['##..........', '#####...####', '############', '############', '############', '############', '############', '####...#####', '.........###'], R.gu); g.m(15, 4, ['..#..', '.###.', '.###.', '#####', '..#..'], { '#': R.gr[2] }); },
  star: (g) => g.s(1, 2, ['...........##...........', '...........##...........', '..........####..........', '..........####..........', '.........######.........', '.........######.........', '........########........', '########################', '.######################.', '..####################..', '...##################...', '....################....', '.....##############.....', '.....##############.....', '.....##############.....', '....################....', '....################....', '....#######..#######....', '...######......######...', '...####..........####...', '...##..............##...'], R.gu),
  gift: (g) => { g.d(8, 5, 5, 3.6, R.rd).d(18, 5, 5, 3.6, R.rd).f(7, 5, 3, 1, R.rd[3]).f(16, 5, 3, 1, R.rd[3]); g.b(1, 8, 24, 6, R.gu).b(3, 14, 20, 11, R.gu).f(4, 14, 18, 1, R.gu[2]).b(10, 8, 6, 17, R.rd); },
};
export const storIkon = (n) => cached('s' + n, () => { const g = new Buf(26, 26); if (STOR[n]) STOR[n](g); else return null; return g.bild(); });

// ---------- bollarna: en rund boll i valfri udda storlek, med eget mönster per utseende ----------
const MONSTER = {
  vit: (u, v, x, y, d) => (d >= 11 && (x + (y & 2)) % 4 === 1 && y % 2 === 1 && u + v > -0.5 ? 2 : null),
  kotte: (u, v, x, y) => (y % 3 === 2 || (x + (Math.floor(y / 3) & 1) * 2) % 4 === 0 ? 3 : null),
  mossa: (u, v, x, y) => ((x * 7 + y * 5) % 11 === 0 ? 0 : (x * 3 + y * 7) % 13 === 0 ? 3 : null),
  glod: (u, v) => (Math.abs(v - Math.sin(u * 4) * 0.35) < 0.13 || Math.abs(u - 0.2 + v * 0.5) < 0.1 ? '#fff2a0' : null),
  guld: (u, v, x, y, d) => (d >= 9 && Math.abs(u) + Math.abs(v) < 0.42 ? '#fffbe0' : null),
  is: (u, v) => (Math.abs(u + v * 0.6 - 0.15) < 0.12 || Math.abs(u * 0.7 - v - 0.3) < 0.1 ? '#f2fdff' : null),
  run: (u, v) => ((Math.abs(u) < 0.13 && Math.abs(v) < 0.6) || (Math.abs(u - v * 0.9 - 0.32) < 0.14 && u > 0 && u < 0.45) || (Math.abs(u + v * 0.9 + 0.32) < 0.14 && u < 0 && u > -0.45) ? 'dots' : null),
  dimma: (u, v) => (Math.abs(v + 0.3 + Math.sin(u * 5) * 0.1) < 0.12 || Math.abs(v - 0.35 + Math.sin(u * 5 + 2) * 0.1) < 0.12 ? 'dots' : null),
  topp: (u, v) => (v > 0.15 + Math.abs(u) * 0.5 - (Math.abs(u) < 0.1 ? 0.2 : 0) && v > -0.1 ? 'dots' : v < -0.35 ? '#ffffff' : null),
  spok: (u, v) => (Math.abs(Math.abs(u) - 0.33) < 0.16 && v > -0.3 && v < 0.18 ? '#2e2650' : Math.abs(u) < 0.14 && Math.abs(v - 0.45) < 0.13 ? '#6a5cae' : null),
  svamp: (u, v) => ([[-0.35, -0.45, 0.24], [0.4, -0.2, 0.22], [-0.45, 0.3, 0.2], [0.15, 0.45, 0.24]].some(([a, b, r]) => Math.hypot(u - a, v - b) < r) ? 'dots' : null),
  natt: (u, v, x, y, d) => (d >= 9 && Math.hypot(u + 0.2, v + 0.15) < 0.42 && Math.hypot(u - 0.02, v + 0.28) > 0.36 ? 'dots' : [[0.5, -0.3], [0.35, 0.45], [-0.4, 0.55]].some(([a, b]) => Math.hypot(u - a, v - b) < 0.12) ? 'dots' : null),
};
for (const k of ['lyktgul', 'lysmask', 'manljus', 'rosen']) MONSTER[k] = (u, v) => (Math.hypot(u, v) < 0.38 ? '#fffdf0' : Math.abs(Math.abs(u) - 0.62) < 0.1 ? 3 : null);
export const bollBild = (skin, B, d) => cached(`b${skin}:${d}`, () => {
  const g = new Buf(d, d), r = d / 2, ramp = [mix(B.a, '#ffffff', 0.45), B.a, mix(B.a, B.b, 0.6), mix(B.b, B.o, 0.25)], M = MONSTER[skin];
  for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
    const u = (x + 0.5 - r) / (r - 0.9), v = (y + 0.5 - r) / (r - 0.9), q = u * u + v * v; if (q > 1.02) continue;
    const l = -0.55 * u - 0.7 * v + 0.45 * Math.sqrt(Math.max(0, 1 - q)); let i = l > 0.72 ? 0 : l > 0.08 ? 1 : l > -0.42 ? 2 : 3, c = ramp[i];
    const mm = d >= 9 && q < 0.9 && M ? M(u, v, x, y, d) : null;
    if (mm != null) { c = mm === 'dots' ? B.dots : typeof mm === 'number' ? ramp[mm] : mm; if (typeof mm !== 'number' && i >= 2) c = mix(c, B.o, i === 2 ? 0.14 : 0.32); }
    g.p(x, y, c);
  }
  if (d >= 9) { const h = Math.max(1, Math.floor(d / 8)); g.f(Math.round(d * 0.27), Math.round(d * 0.25), h + 1, h, '#ffffff'); } else g.p(1, 1, '#ffffff');
  if (typeof document === 'undefined') return null;
  const k = document.createElement('canvas'); k.width = k.height = d; const c = k.getContext('2d');
  for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) { const p = g.at(x, y); if (p) { c.fillStyle = p; c.fillRect(x, y, 1, 1); } else if (g.at(x + 1, y) || g.at(x - 1, y) || g.at(x, y + 1) || g.at(x, y - 1)) { c.fillStyle = B.o; c.fillRect(x, y, 1, 1); } }
  return k;
});
