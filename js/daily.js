// Dagens hål: byggs av datumet (samma bana för alla, ingen server behövs). Fyra bitar staplas uppifrån och ner:
// en toppbit med hålet, två mittbitar och en bottenbit med utslaget, var och en 24 rutor bred (8 + 9 + 9 + 8 = 34 rader).
// Bitarna möts i en "port": två rader med samma öppna kolumner, L (3–9), C (8–15) eller R (14–20).
// En bit kan speglas (vänster ↔ höger): då byter L och R plats, liksom A↔B, C↔D och > ↔ <.
// Par räknas ur bitarnas svårighet (v, slag över/under medel) och kontrolleras med boten: node tools/bot.mjs --dagens 60
// Ren JS utan DOM (körs i node).

import { isWinter } from './winter.js';
const PORT = { L: '###.......##############', C: '########........########', R: '##############.......###' };
const P = PORT;
const N24 = '#'.repeat(24);

// ---------- toppbitar (8 rader, port nederst) ----------
const TOPS = [
  { id: 'glanta', b: 'C', v: -0.16, rows: [
    N24,
    '#####A............B#####',
    '#####..............#####',
    '#####......O.......#####',
    '#####...T......T...#####',
    '#####C............D#####',
    '#######C........D#######',
    P.C] },
  { id: 'stockficka', b: 'L', v: 0.09, rows: [
    N24,
    '##A................B####',
    '##..............O...####',
    '##..................####',
    '##.........LLLLLLLLL####',
    '##C.......D#############',
    P.L,
    P.L] },
  { id: 'sandvakt', b: 'L', v: 0.3, rows: [
    N24,
    '##A.................B###',
    '##..........ss.......###',
    '##..........ss..O....###',
    '##..........ss.......###',
    '##C.................D###',
    '###.......D#############',
    P.L] },
  { id: 'gruvrum', b: 'C', v: -0.18, rows: [
    N24,
    '####RRRRRRRRRRRRRRRR####',
    '####R..............R####',
    '####R......O.......R####',
    '####R..............R####',
    '####R...RR....RR...R####',
    '####RRRR........RRRR####',
    P.C] },
  { id: 'svampvakt', b: 'L', v: -0.05, rows: [
    N24,
    '##A.................B###',
    '##.........m...m.....###',
    '##...........O.......###',
    '##.........m...m.....###',
    '##C.................D###',
    '###.......D#############',
    P.L] },
];

// ---------- mittbitar (9 rader, port överst t och nederst b) ----------
const MIDS = [
  { id: 'stockstaket', t: 'L', b: 'C', v: 0.04, rows: [
    P.L,
    '##A.......B#############',
    '##.................B####',
    '##..................####',
    '##LLLLLLLLLLLL......####',
    '##..................####',
    '##C................D####',
    '#######C........D#######',
    P.C] },
  { id: 'granslalom', t: 'R', b: 'L', v: -0.05, rows: [
    P.R,
    '#############A.......B##',
    '##A...................##',
    '##..........T.........##',
    '##....T...............##',
    '##...............T....##',
    '##........T..........D##',
    '##C.......D#############',
    P.L] },
  { id: 'sandkrok', t: 'C', b: 'L', v: -0.3, rows: [
    P.C,
    '######A..........B######',
    '##A.................B###',
    '##...................###',
    '##...LLLLLL.ssss.....###',
    '##..........ssss.....###',
    '##C.................D###',
    '###.......D#############',
    P.L] },
  { id: 'backband', t: 'C', b: 'C', v: -0.16, rows: [
    P.C,
    '####A..............B####',
    '###A................B###',
    '###..................###',
    '###>>>>>>LLLLLL>>>>>>###',
    '###>>>>>>>>>>>>>>>>>>###',
    '###C................D###',
    '#######C........D#######',
    P.C] },
  { id: 'backbro', t: 'R', b: 'L', v: 0.4, rows: [
    P.R,
    '##A..................B##',
    '##....................##',
    '##wwwwwwww====wwwwwwww##',
    '##wwwwowww====wwwwowww##',
    '##wwwwwwww====wwwwwwww##',
    '##....................##',
    '##C.......D#############',
    P.L] },
  { id: 'tvabroar', t: 'C', b: 'C', v: 0.48, rows: [
    P.C,
    '######A..........B######',
    '###A................B###',
    '###..................###',
    '###===wwwwwwwwwwww===###',
    '###===wwwwwwwwwwww===###',
    '###C................D###',
    '#######C........D#######',
    P.C] },
  { id: 'tjarn', t: 'L', b: 'L', v: 0.21, rows: [
    P.L,
    '##A................B####',
    '##wwwwwwww..........####',
    '##wwwwwwwwww........####',
    '##wwwwwwwwww...o....####',
    '##wwwwwwww..........####',
    '##C................D####',
    '###.......D#############',
    P.L] },
  { id: 'kvarnbro', t: 'L', b: 'C', v: -0.32, spin: [{ x: 11, y: 2, len: 26, w: 1.2 }], rows: [
    P.L,
    '##A.................B###',
    '##...................###',
    '##wwwwwww=====wwwwwww###',
    '##wwwwwww=====wwwwwww###',
    '##wwwwwww=====wwwwwww###',
    '##C.................D###',
    '#######C........D#######',
    P.C] },
  { id: 'schakt', t: 'R', b: 'L', v: 0.11, rows: [
    P.R,
    '##A..................B##',
    '##..............2.....##',
    '##RRRRRRRRRRRRRRLRR...##',
    '##RRRRRRRRRRRRRRLRR...##',
    '##RRRRRRRRRRRRRRLRR...##',
    '##..............1.....##',
    '##C..................D##',
    P.L] },
  { id: 'stenport', t: 'C', b: 'C', v: -0.49, slide: [{ x: 9, y: 4, dx: 5, dy: 0, w: 1.1, r: 6 }], rows: [
    P.C,
    '####A..............B####',
    '###..................###',
    '###RRRRRR......RRRRRR###',
    '###RRRRRR......RRRRRR###',
    '###..................###',
    '###C................D###',
    '#######C........D#######',
    P.C] },
  { id: 'ramp', t: 'R', b: 'L', v: 0.06, rows: [
    P.R,
    '##A..................B##',
    '##....................##',
    '##RRRRRRRRRRRRvvvvvvRR##',
    '##RRRRRRRRRRRRvvvvvvRR##',
    '##RRRRRRRRRRRRvvvvvvRR##',
    '##....................##',
    '##C..................D##',
    P.L] },
  { id: 'snurrsal', t: 'L', b: 'L', v: 0.04, spin: [{ x: 16, y: 4, len: 30, w: 1.4 }], rows: [
    P.L,
    '##A.................B###',
    '##...................###',
    '##...................###',
    '##RRRRRRRRRR.........###',
    '##...................###',
    '##C.................D###',
    '###.......D#############',
    P.L] },
];

// ---------- bottenbitar (8 rader, port överst, utslaget) ----------
const BOTS = [
  { id: 'ute', t: 'C', v: -0.17, rows: [
    P.C,
    '#####A............B#####',
    '#####..............#####',
    '#####....T.........#####',
    '#####..............#####',
    '#####......S.......#####',
    '#####C............D#####',
    N24] },
  { id: 'stubbe', t: 'L', v: 0.33, rows: [
    P.L,
    '##A................B####',
    '##..................####',
    '##.......LLLL.......####',
    '##..................####',
    '##..............S...####',
    '##C................D####',
    N24] },
  { id: 'gruvstart', t: 'C', v: -0.15, rows: [
    P.C,
    '#####RRR........RRR#####',
    '####R..............R####',
    '####R....o....o....R####',
    '####R......S.......R####',
    '####R..............R####',
    '####RRRRRRRRRRRRRRRR####',
    N24] },
  { id: 'damm', t: 'L', v: 0.08, rows: [
    P.L,
    '##A...........wwwwwB####',
    '##...........wwwwww.####',
    '##............wwww..####',
    '##..................####',
    '##..............S...####',
    '##C................D####',
    N24] },
  { id: 'lutning', t: 'L', v: -0.08, rows: [
    P.L,
    '##A................B####',
    '##..ss..............####',
    '##..ss....<<<<<<<<..####',
    '##........<<<<<<<<..####',
    '##...............S..####',
    '##C................D####',
    N24] },
];

// ---------- namn ----------
const ADJ = [['Mossy', 'Mossiga'], ['Whispering', 'Viskande'], ['Sleepy', 'Sömniga'], ['Misty', 'Dimmiga'], ['Golden', 'Gyllene'],
  ['Quiet', 'Tysta'], ['Crooked', 'Krokiga'], ['Sunny', 'Soliga'], ['Hidden', 'Gömda'], ['Frosty', 'Frostiga'], ['Windy', 'Blåsiga'],
  ['Tangled', 'Trassliga'], ['Old', 'Gamla'], ['Little', 'Lilla'], ['Shady', 'Skuggiga'], ['Dewy', 'Daggiga'], ['Wild', 'Vilda'], ['Rustling', 'Prasslande']];
const NOUN = [['Hollow', 'hålan'], ['Bend', 'kröken'], ['Glade', 'gläntan'], ['Path', 'stigen'], ['Brook', 'bäcken'], ['Hill', 'kullen'],
  ['Dell', 'dalen'], ['Loop', 'slingan'], ['Thicket', 'snåret'], ['Grove', 'lunden'], ['Ridge', 'åsen'], ['Stump', 'stubben'],
  ['Trail', 'leden'], ['Nook', 'vrån'], ['Tarn', 'tjärnen'], ['Ravine', 'ravinen'], ['Meadow', 'ängen'], ['Burrow', 'grytet']];

const WADJ = [['Snowy', 'Snöiga'], ['Frosty', 'Frostiga'], ['Icy', 'Isiga'], ['Starry', 'Stjärnklara'], ['Wintry', 'Vintriga'], ['Glittering', 'Glittrande']];

// ---------- datum ----------
const DAY0 = Date.UTC(2026, 11, 14);
const utc = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export function dayNumber(dateStr) { return Math.round((utc(dateStr) - DAY0) / 86400000) + 1; }
export function weekKey(dateStr) {
  const d = new Date(utc(dateStr));
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));          // torsdagen samma ISO-vecka avgör året
  const y = d.getUTCFullYear(), wk = Math.floor((d - Date.UTC(y, 0, 1)) / 86400000 / 7) + 1;
  return `${y}-W${String(wk).padStart(2, '0')}`;
}

// ---------- slump ----------
function hash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- spegling ----------
const SWAP = { A: 'B', B: 'A', C: 'D', D: 'C', '>': '<', '<': '>' };
const FLIP = { L: 'R', R: 'L', C: 'C' };
function place(piece, mirror) {
  const rows = mirror ? piece.rows.map((r) => [...r].reverse().map((c) => SWAP[c] || c).join('')) : piece.rows;
  const mx = (x) => (mirror ? 23 - x : x);
  return {
    id: piece.id + (mirror ? '~' : ''), v: piece.v, rows,
    t: piece.t && (mirror ? FLIP[piece.t] : piece.t), b: piece.b && (mirror ? FLIP[piece.b] : piece.b),
    spin: (piece.spin || []).map((s) => ({ ...s, x: mx(s.x), w: mirror ? -s.w : s.w })),
    slide: (piece.slide || []).map((s) => ({ ...s, x: mx(s.x), dx: mirror ? -s.dx : s.dx })),
  };
}
// alla sätt att lägga en bit (spegelvänd eller inte) så att porten p möter den; side = 't' eller 'b'
function fits(list, side, p) {
  const out = [];
  for (const pc of list) for (const m of [false, true]) { const q = place(pc, m); if (q[side] === p) out.push(q); }
  return out;
}

// ---------- par ----------
export const PAR_BASE = 3.16;   // medelslag för boten; v = bitens avvikelse från medel (anpassat mot boten över 160 dagar)
export function parFor(pieces) {
  const est = PAR_BASE + pieces.reduce((s, p) => s + p.v, 0);   // uppskattat antal slag för en perfekt spelare
  return Math.max(2, Math.min(5, Math.floor(est + 0.45) + 1));   // avrundat lite nedåt: boten hittar oftare en kortare väg än tvärtom
}

export function dailyHole(dateStr) {
  const rnd = mulberry32(hash('pp-' + dateStr));
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const bot = place(pick(BOTS), rnd() < 0.5);
  const m1 = pick(fits(MIDS, 'b', bot.t));
  const m2 = pick(fits(MIDS.filter((p) => p.id !== m1.id.replace('~', '')), 'b', m1.t));
  const top = pick(fits(TOPS, 'b', m2.t));
  const pieces = [top, m2, m1, bot];
  const map = [], spin = [], slide = [];
  let y = 0, tunnels = 0;
  for (const pc of pieces) {
    let rows = pc.rows;
    if (rows.some((r) => /[12]/.test(r))) { if (tunnels) rows = rows.map((r) => r.replace(/1/g, '3').replace(/2/g, '4')); tunnels++; }
    // porten mellan bitarna: översta raden i en bit ska vara samma som nedersta i biten ovanför
    map.push(...rows);
    for (const s of pc.spin) spin.push({ ...s, y: s.y + y });
    for (const s of pc.slide) slide.push({ ...s, y: s.y + y });
    y += rows.length;
  }
  const n = dayNumber(dateStr), winter = isWinter(dateStr);
  const a = (winter ? WADJ : ADJ)[Math.floor(rnd() * (winter ? WADJ : ADJ).length)], w = NOUN[Math.floor(rnd() * NOUN.length)];
  const hole = { id: 'd' + dateStr, area: 'daily', n, par: parFor(pieces), name: [`${a[0]} ${w[0]}`, `${a[1]} ${w[1]}`], map, pieces: pieces.map((p) => p.id) };
  if (winter) hole.winter = true;   // vinterparken: snö, och sanden är hal is (js/winter.js, golf.js C.ice)
  if (spin.length) hole.spin = spin;
  if (slide.length) hole.slide = slide;
  return hole;
}
