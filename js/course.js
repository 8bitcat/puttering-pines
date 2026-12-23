// Ritar en bana: allt fast (skogsbotten, gräset, räckena, murarna, vattnet, bron, sanden, träden och sakerna runt
// banan) bakas en gång per hål till en egen canvas; det rörliga (glitter på vattnet, backarnas pilar, svamparna,
// snurrstockarna, rullstenarna, flaggan, lyktornas sken, fjärilarna) ritas varje bildruta.
// Omritat 2026-12-23: platta toner i kluster i stället för raster och pixelbrus, rundade stränder med skum och
// strandstenar, krattad sand, lugnare klippta ränder, och skogen mörknar i steg bort från banan så att spelytan syns först.
// Allt i 1:1 pixlar, banans koordinater = px. Ljuset kommer uppifrån vänster. Fysiken (golf.js) berörs inte: räckena
// ritas utanför banan, ytorna exakt på rutorna.
import { PAL, rect, hash2, SPR, draw, glow } from './gfx.js';
import { TILE, spinAngle, slidePos, stepDir } from './golf.js';
import * as N from './natur.js';

const { hexc, mulc, mixc, tones, q, rnd, vnoise, place, shadowEll } = N;
const PLAY = (ch) => ch != null && !'#RL'.includes(ch) && !'ABCD'.includes(ch);
const SLOPES = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] };
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const RW = 7;   // träräckets bredd (px utanför banan)

// ---------- material ----------
const RAIL = tones(['#331a14', '#5e3420', '#84502c', '#b87238', '#cc8848', '#f0bc74', '#9c5e32']);
const POST = tones(['#331a14', '#74441f', '#965c2c', '#dca868', '#f6d090', '#b47c44']);
const STONE = tones(['#2c2830', '#4a464c', '#6a665e', '#8a8678', '#aeaa96', '#d6d0b6']);
const LOG = tones(['#24140a', '#3e2412', '#56331b', '#6f4425', '#8c5a32', '#ab7445']);
const GRAIN = N.TONES.grain;
const MOSS = N.TONES.moss;
const SAND = tones(['#fdf2c6', '#f4dfa0', '#e4c880', '#c8a464', '#9e7848']);
const WAT = tones(['#e6faf2', '#a4e4e0', '#68c4d0', '#46a4c0', '#3486ac', '#2a6a94', '#24507a']);
const BANK = tones(['#6b4a2c', '#4a3220']);
const BRIDGE = tones(['#3c2016', '#744626', '#a2683a', '#c4884c', '#e2ac6c', '#f8d296']);
const GRAVEL = tones(['#5e5442', '#7d705a', '#9a8c72', '#b8aa8e', '#d4c9ae']);
const TH = {
  meadow: {
    grass: tones(['#2e5e30', '#3e7a36', '#52963e', '#62aa46', '#74ba4c', '#98d05e', '#c8e886']),
    floor: tones(['#1c3226', '#223c2a', '#2b4a2e', '#365a32', '#4a7038']), needle: tones(['#4a3a22', '#66512f']),
    rough: tones(['#2f5e2e', '#437a34', '#5e9a3e', '#8cc04e']), stripe: 'h', dapple: 1, flowers: 0.55, sp: 8,
  },
  brook: {
    grass: tones(['#2a5a36', '#38743c', '#489044', '#56a44c', '#66b454', '#8cca66', '#bce48c']),
    floor: tones(['#18302c', '#1e3a32', '#274a38', '#31593c', '#457042']), needle: tones(['#3e3a24', '#55502f']),
    rough: tones(['#2b5a34', '#3c763a', '#549444', '#80b850']), stripe: 'd', dapple: 0.8, flowers: 0.3, sp: 8,
  },
  ruins: {
    grass: tones(['#40582c', '#546e32', '#6a863a', '#7c9a42', '#90ac4c', '#b0c85e', '#d4e082']),
    floor: tones(['#2c3026', '#363a2a', '#42482e', '#525a34', '#6a7040']), needle: tones(['#4a4632', '#5e583e']),
    rough: tones(['#40602e', '#567a36', '#749440', '#a0b650']), stripe: 'h', dapple: 0.6, flowers: 0.35, sp: 9,
  },
  marsh: {
    grass: tones(['#28504a', '#346450', '#427a58', '#4e8e5e', '#5ea064', '#84ba74', '#b0d692']),
    floor: tones(['#162a30', '#1c343a', '#244442', '#2e544a', '#426c54']), needle: tones(['#3a4a34', '#4a5c40']),
    rough: tones(['#28544a', '#3a6e50', '#54885a', '#7eac68']), stripe: null, dapple: 0.5, flowers: 0.22, sp: 9,
  },
  peak: {
    grass: tones(['#2c5a40', '#3a7048', '#4a8850', '#5a9c58', '#6cae60', '#92c676', '#c0e09a']),
    floor: tones(['#1e2e36', '#28383e', '#344846', '#425a4e', '#587058']), needle: tones(['#44503e', '#58644e']),
    rough: tones(['#2e5c44', '#427650', '#5c9258', '#8ab46a']), stripe: 'd', dapple: 0.9, flowers: 0.45, sp: 10,
  },
  mine: {
    grass: tones(['#28503a', '#346640', '#427c48', '#508e4e', '#62a056', '#86ba68', '#b4d68c']),
    floor: tones(['#201c22', '#2a2428', '#362e2e', '#443a34', '#5a4c3e']), needle: tones(['#3a3026', '#4e4436']),
    rough: tones(['#2c4a34', '#3c5e3a', '#4e7442', '#70924e']), stripe: null, dapple: 0.35, flowers: 0.04, sp: 10,
  },
};
function areaOf(C) {
  const a = C.hole?.area;
  if (TH[a]) return a;
  const id = C.hole?.id || '';
  if (/^r\d/.test(id)) return 'ruins';
  if (/^d\d/.test(id)) return 'marsh'; if (/^t\d/.test(id)) return 'peak';
  if (/^m\d/.test(id)) return 'meadow'; if (/^b\d/.test(id)) return 'brook'; if (/^g\d/.test(id)) return 'mine';
  let r = 0, w = 0;
  for (const row of C.hole?.map || []) for (const ch of row) { if (ch === 'R') r++; else if (ch === 'w') w++; }
  return r > 70 ? 'mine' : w > 8 ? 'brook' : 'meadow';
}
// avståndskarta (chamfer 1 / √2) från alla källpixlar
function distMap(src, W, H) {
  const d = new Float32Array(W * H), D2 = 1.4142;
  for (let i = 0; i < W * H; i++) d[i] = src(i) ? 0 : 1e4;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let v = d[i]; if (v === 0) continue;
    if (x > 0 && d[i - 1] + 1 < v) v = d[i - 1] + 1;
    if (y > 0) { if (d[i - W] + 1 < v) v = d[i - W] + 1; if (x > 0 && d[i - W - 1] + D2 < v) v = d[i - W - 1] + D2; if (x < W - 1 && d[i - W + 1] + D2 < v) v = d[i - W + 1] + D2; }
    d[i] = v;
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; let v = d[i]; if (v === 0) continue;
    if (x < W - 1 && d[i + 1] + 1 < v) v = d[i + 1] + 1;
    if (y < H - 1) { if (d[i + W] + 1 < v) v = d[i + W] + 1; if (x < W - 1 && d[i + W + 1] + D2 < v) v = d[i + W + 1] + D2; if (x > 0 && d[i + W - 1] + D2 < v) v = d[i + W - 1] + D2; }
    d[i] = v;
  }
  return d;
}
// sprites delas mellan hålen
const SPRC = new Map();
const spr = (key, make) => { let s = SPRC.get(key); if (!s) { s = make(); SPRC.set(key, s); } return s; };
const PINES = [[13, 10], [17, 12], [21, 14], [26, 16], [31, 19], [36, 22]];

// spelytan: rutorna som inte är skog, i banans koordinater (för zoomen i play.js)
export function playBox(C) {
  if (C._box) return C._box;
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < C.rows; y++) for (let x = 0; x < C.cols; x++) if (C.at(x, y) !== '#') { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) { x0 = 0; y0 = 0; x1 = C.cols - 1; y1 = C.rows - 1; }
  return (C._box = { x0: x0 * TILE, y0: y0 * TILE, x1: (x1 + 1) * TILE, y1: (y1 + 1) * TILE });
}
// räckets bredd i px vid zoom z
export const railW = (z) => (z > 1 ? 13 : RW);

// =====================================================================================================
// z = zoom (1 eller 2): en banenhet blir z px, och allt på banan ritas med z gånger så många pixlar (inte uppskalat).
// Sakerna i skogen (träd, skylt, bänk …) har sin vanliga storlek. need = { w, h }: skärmytan som ska täckas (px).
export function bake(C, z = 1, need = null) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  z = z > 1 ? 2 : 1;
  const area = areaOf(C), th = TH[area], mine = area === 'mine', ruins = area === 'ruins';
  const TP = TILE * z, RWZ = railW(z), bb = playBox(C);
  const FF = 4 * z;   // murens framsida (px)
  // stockens ton tvärs över (ljus överkant, mörk underkant)
  const LOGP = z === 1 ? [0, 5, 4, 3, 3, 2, 1, 0] : [0, 4, 5, 5, 4, 4, 3, 3, 3, 3, 2, 2, 2, 1, 1, 0];
  let MX, MY, W, H;
  if (z === 1) {
    MX = Math.max(40, Math.ceil((470 - C.w) / 2 / TILE) * TILE); MY = Math.max(40, Math.ceil((780 - C.h) / 2 / TILE) * TILE);
    W = C.w + MX * 2; H = C.h + MY * 2;
  } else {
    // bara skärmens bit (lika många pixlar som vid zoom 1), centrerad på spelytan
    const nTX = Math.ceil(Math.max(480, (need?.w || 0) + 48) / TP), nTY = Math.ceil(Math.max(800, (need?.h || 0) + 48) / TP);
    MX = -Math.round((bb.x0 + bb.x1) / 2 / TILE - nTX / 2) * TP; MY = -Math.round((bb.y0 + bb.y1) / 2 / TILE - nTY / 2) * TP;
    W = nTX * TP; H = nTY * TP;
  }
  const NP = W * H;
  const at = (tx, ty) => C.at(tx, ty);
  const tileOf = (X, Y) => [Math.floor((X - MX) / TP), Math.floor((Y - MY) / TP)];
  const chAt = (X, Y) => at(Math.floor((X - MX) / TP), Math.floor((Y - MY) / TP));
  const seed = hash2(C.cols, C.rows, (C.hole?.n || 1) * 7 + C.tee.x) % 997;
  const isMouth = (ch) => ch === '1' || ch === '2' || ch === '3' || ch === '4';
  const tMinX = -MX / TP, tMaxX = tMinX + W / TP - 1, tMinY = -MY / TP, tMaxY = tMinY + H / TP - 1;

  // ---- bäcken fortsätter ut i skogen (Bäckbron): vattnet förlängs längs sin egen riktning
  const ext = new Set();
  if (!mine) {
    const seen = new Set();
    for (let ty = 0; ty < C.rows; ty++) for (let tx = 0; tx < C.cols; tx++) {
      if (at(tx, ty) !== 'w' || seen.has(tx + ',' + ty)) continue;
      const reg = [], st = [[tx, ty]]; seen.add(tx + ',' + ty);
      while (st.length) {
        const [x, y] = st.pop(); reg.push([x, y]);
        for (const [dx, dy] of D4) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (nx >= 0 && ny >= 0 && nx < C.cols && ny < C.rows && !seen.has(k) && (at(nx, ny) === 'w' || at(nx, ny) === '=')) { seen.add(k); st.push([nx, ny]); } }
      }
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y] of reg) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const dirs = x1 - x0 >= y1 - y0 ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]];
      for (const [x, y] of reg) for (const [dx, dy] of dirs) {
        if (at(x, y) !== 'w') continue;
        let nx = x + dx, ny = y + dy;
        while (at(nx, ny) === '#' && nx >= tMinX && nx <= tMaxX && ny >= tMinY && ny <= tMaxY) { ext.add(nx + ',' + ny); nx += dx; ny += dy; }
      }
    }
  }

  // ---- vad varje pixel är: 0 skog, 1 gräs, 2 sand, 3 vatten, 4 bro, 5 sten, 6 stock, 7 backe, 9 bäck i skogen
  const K = new Uint8Array(NP);
  for (let j = 0; j < H / TP; j++) for (let i = 0; i < W / TP; i++) {
    const tx = i + tMinX, ty = j + tMinY, ch = at(tx, ty);
    const k = ch === '#' ? (ext.has(tx + ',' + ty) ? 9 : 0) : ch === 'R' ? 5 : ch === 'L' ? (mine ? 5 : 6) : ch === 'w' ? 3 : ch === '=' ? 4 : ch === 's' ? 2 : SLOPES[ch] ? 7 : stepDir(ch) ? 8 : 1;
    const X0 = i * TP, Y0 = j * TP;
    for (let y = 0; y < TP; y++) for (let x = 0; x < TP; x++) {
      const solid = (ch === 'A' && x + y < TP - 1) || (ch === 'B' && x - y > 0) || (ch === 'C' && y - x > 0) || (ch === 'D' && x + y > TP - 1);
      K[(Y0 + y) * W + X0 + x] = solid ? 0 : k;
    }
    // runda av sandens och vattnets yttre hörn mot gräset
    if (ch === 's' || ch === 'w') {
      const r = (ch === 's' ? 4 : 3) * z, grassy = (c) => PLAY(c) && c !== 's' && c !== 'w' && c !== '=';
      for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const sx = cx ? 1 : -1, sy = cy ? 1 : -1;
        if (!grassy(at(tx + sx, ty)) || !grassy(at(tx, ty + sy)) || at(tx + sx, ty + sy) === ch) continue;
        for (let y = 0; y < r; y++) for (let x = 0; x < r; x++) {
          if (Math.hypot(r - x - 0.5, r - y - 0.5) <= r) continue;
          K[(Y0 + (cy ? TP - 1 - y : y)) * W + X0 + (cx ? TP - 1 - x : x)] = 1;
        }
      }
    }
  }
  const dry = (k) => k === 1 || k === 2 || k === 4 || k === 7 || k === 8;
  const wet = (k) => k === 3 || k === 9;
  const dDry = distMap((i) => dry(K[i]), W, H);
  const dLand = distMap((i) => !wet(K[i]) && K[i] !== 4, W, H);

  // ---- områden: backar (för chevronernas mitt) och broar (plankornas riktning)
  const regOf = (want) => {
    const map = new Map();
    for (let ty = 0; ty < C.rows; ty++) for (let tx = 0; tx < C.cols; tx++) {
      const ch = at(tx, ty); if (!want(ch) || map.has(tx + ',' + ty)) continue;
      const reg = { tiles: [], x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, ch }, st = [[tx, ty]]; map.set(tx + ',' + ty, reg);
      while (st.length) {
        const [x, y] = st.pop(); reg.tiles.push([x, y]);
        reg.x0 = Math.min(reg.x0, x); reg.x1 = Math.max(reg.x1, x); reg.y0 = Math.min(reg.y0, y); reg.y1 = Math.max(reg.y1, y);
        for (const [dx, dy] of D4) { const k = (x + dx) + ',' + (y + dy); if (!map.has(k) && at(x + dx, y + dy) === ch) { map.set(k, reg); st.push([x + dx, y + dy]); } }
      }
      reg.mx = ((reg.x0 + reg.x1 + 1) * TILE) / 2; reg.my = ((reg.y0 + reg.y1 + 1) * TILE) / 2;
      if (ch === '=') {
        let lr = 0, tb = 0;
        for (const [x, y] of reg.tiles) { if (at(x - 1, y) === 'w') lr++; if (at(x + 1, y) === 'w') lr++; if (at(x, y - 1) === 'w') tb++; if (at(x, y + 1) === 'w') tb++; }
        reg.vert = lr >= tb;   // vatten till vänster/höger: man går över bron uppifrån och ner, plankorna ligger tvärs
      }
    }
    return map;
  };
  const slopeReg = regOf((ch) => !!SLOPES[ch]), bridgeReg = regOf((ch) => ch === '=');

  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), img = g.createImageData(W, H), d = new Uint32Array(img.data.buffer);
  const B = { w: W, h: H, d };

  // ---- 1. skogsbotten: mossa, barr, solfläckar (gruvan: grus och småsten)
  const F = th.floor, ND = th.needle, nA = N.field(W, H, 17 * z, 11), nB = N.field(W, H, 5 * z, 12), nC = N.field(W, H, 23 * z, 13);
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const i = Y * W + X; if (K[i] !== 0) continue;
    const v = nA[i] * 0.7 + nB[i] * 0.3;
    d[i] = F[nC[i] > 0.66 && v > 0.4 ? (nC[i] > 0.78 && v > 0.5 ? 3 : 2) : v > 0.6 ? 2 : v > 0.36 ? 1 : 0];
  }
  // små kluster på marken: tuvor, barr och löv (gruvan: småsten)
  for (let Y = 3; Y < H - 3; Y += 9) for (let X = 3; X < W - 4; X += 9) {
    const h = hash2(X, Y, 9), x = X + (h % 7), y = Y + ((h >>> 4) % 6), i = y * W + x; if (K[i] !== 0 || K[i + 2] !== 0 || h % 5 > 2) continue;
    if (mine) { d[i] = F[4]; d[i + 1] = F[3]; d[i + W] = F[2]; d[i + W + 1] = F[0]; }
    else if (h % 5 === 0) { d[i] = ND[1]; d[i + 1] = ND[1]; d[i + W + 1] = ND[0]; d[i + W + 2] = ND[0]; }
    else { d[i - W] = F[4]; d[i] = F[3]; d[i + 1] = F[3]; d[i + 2 - W] = F[4]; d[i + 2] = F[3]; d[i + 1 + W] = F[0]; }
  }
  // ---- 2. ruggen: högt gräs i en remsa utanför räcket
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const i = Y * W + X; if (K[i] !== 0) continue;
    const dd = dDry[i]; if (dd <= RWZ || dd > RWZ + 15 * z) continue;
    const fw = (5 + vnoise(X, Y, 11 * z, 14) * 8) * z, bl = hash2(X >> 1, 0, 16) % 4;   // strån två pixlar breda ger kanten
    const t = dd - RWZ + bl * 0.9; if (t > fw) continue;
    d[i] = th.rough[t > fw - 1.6 ? 0 : t > fw * 0.55 ? 1 : 2];
  }
  // stråtoppar i ruggen: små ljusa v
  for (let Y = 3; Y < H - 3; Y += 5) for (let X = 3; X < W - 4; X += 5) {
    const h = hash2(X, Y, 17), x = X + (h % 4), y = Y + ((h >>> 4) % 4), i = y * W + x;
    if (h % 3 === 0 || d[i] !== th.rough[2] || d[i + 2] !== th.rough[2]) continue;
    d[i - W] = th.rough[3]; d[i] = th.rough[3]; d[i + 1] = th.rough[1]; d[i + 2] = th.rough[3];
  }

  // ---- 3. banans ytor
  const G = th.grass, cup = C.cup;
  const grassL = (X, Y) => {
    const cx = X - MX, cy = Y - MY;
    const eg = hash2((cx - cy) >> 1, 0, 25) % 4 === 0 ? z : 0;   // enstaka strån sticker över randens kant
    let L = th.stripe === 'h' ? (Math.floor((cy + eg) / (16 * z)) & 1 ? 2.8 : 3.6) : th.stripe === 'd' ? (Math.floor((cx + cy + eg) / (14 * z)) & 1 ? 2.8 : 3.6) : vnoise(X, Y, 15 * z, 21) > 0.52 ? 3.4 : 2.8;
    if (chAt(X, Y) === 'k') L -= 1;   // vassen: mörkare
    // grästuvor: glesa kluster (ljus topp, skugga under) i ett ryckigt rutnät
    const gs = 9 * z, gx = Math.floor(cx / gs), gy = Math.floor(cy / gs), h = hash2(gx, gy, 23);
    if (h % 5 < 2) {
      const lx = cx - gx * gs - 1 - ((h >>> 4) % (gs - 5)), ly = cy - gy * gs - 1 - ((h >>> 9) % (gs - 4));
      if (ly === 0 && (lx === 0 || lx === 2)) L += 1.4; else if (ly === 1 && lx >= 0 && lx <= 2) L += lx === 1 ? -0.8 : 1; else if (ly === 2 && lx >= 0 && lx <= 2) L -= 0.9;
    }
    return L;
  };
  // banans pixelyta (+ marginal), klämd innanför bilden
  const PADR = RWZ + 4 * z + 2;
  const x0c = Math.max(PADR, MX - 2), x1c = Math.min(W - PADR, MX + C.w * z + 2), y0c = Math.max(PADR, MY - 2), y1c = Math.min(H - PADR, MY + C.h * z + 2);
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const i = Y * W + X, k = K[i];
    if (k === 0 || k === 5 || k === 6) continue;
    if (k === 8) { d[i] = stairPx(X, Y); continue; }
    if (k === 1 || k === 7) {
      let L;
      if (k === 7) {
        const [tx, ty] = tileOf(X, Y), me = at(tx, ty), sl = SLOPES[me], rg = slopeReg.get(tx + ',' + ty);
        const along = sl[0] ? (X - MX) * sl[0] : (Y - MY) * sl[1], across = sl[0] ? Math.abs(Y - MY - rg.my * z + 0.5) : Math.abs(X - MX - rg.mx * z + 0.5);
        L = 3 + (sl[0] < 0 || sl[1] < 0 ? 0.3 : -0.3) + (Math.floor((along + across * 0.9) / (4 * z)) & 1 ? 0.7 : -0.4);
                if (chAt(X - sl[0], Y - sl[1]) !== me) L += 1.5; else if (chAt(X + sl[0], Y + sl[1]) !== me) L -= 1.5;
        else if (z > 1 && chAt(X - 2 * sl[0], Y - 2 * sl[1]) !== me) L += 0.7; else if (z > 1 && chAt(X + 2 * sl[0], Y + 2 * sl[1]) !== me) L -= 0.6;
      } else L = grassL(X, Y);
      // hålets green: finklippt rutmönster
      const dc = Math.hypot((X - MX + 0.5) / z - cup.x, (Y - MY + 0.5) / z - cup.y);
      if (dc < 11.5) L = dc > 9 ? 4 : 5;
      if (K[i - 1] === 2 || K[i + 1] === 2 || K[i - W] === 2 || K[i + W] === 2) L -= 1.4;
      else if (z > 1 && (K[i - 2] === 2 || K[i + 2] === 2 || K[i - 2 * W] === 2 || K[i + 2 * W] === 2)) L -= 0.6;
      d[i] = G[q(L, X, Y, 7)];
    } else if (k === 2) {
      const cx = X - MX, cy = Y - MY, per = 4 * z, wv = Math.round(Math.sin((cx * 0.33) / z + Math.floor(cy / per) * 1.9) * 1.1 * z), r = (((cy + wv) % per) + per) % per;
      let L = 1 + (z === 1 ? (r === 0 ? 1 : r === 1 ? -1 : 0) : [1, 1, -1, 0, 0, 0, 0, 0][r]) ;
      if (z === 1) {
        if (K[i - W] !== 2) L = 3.8; else if (K[i - 2 * W] !== 2) L = 3.0; else if (K[i + W] !== 2) L = 0.1;
        else { if (K[i - 1] !== 2) L += 0.9; if (K[i + 1] !== 2) L -= 0.7; }
      } else {
        if (K[i - W] !== 2) L = 3.8; else if (K[i - 2 * W] !== 2) L = 3.3; else if (K[i - 3 * W] !== 2) L = 2.7;
        else if (K[i + W] !== 2) L = 0.1; else if (K[i + 2 * W] !== 2) L = 0.7;
        else {
          if (K[i - 1] !== 2) L += 0.9; else if (K[i - 2] !== 2) L += 0.45;
          if (K[i + 1] !== 2) L -= 0.7; else if (K[i + 2] !== 2) L -= 0.35;
        }
      }
      d[i] = SAND[q(L, X, Y, 5)];
    } else if (k === 3 || k === 9) {
      const land = (j) => !wet(K[j]) && K[j] !== 4;
      if (land(i - W) || (z > 1 && land(i - 2 * W))) { d[i] = BANK[0]; continue; }
      if (land(i - 2 * z * W) || (z > 1 && land(i - 3 * W))) { d[i] = BANK[1]; continue; }
      const dd = dLand[i];
      const wob = Math.sin((X - MX) / (5 * z) + Math.sin((Y - MY) / (7 * z)) * 1.6) * 0.9 * z, e = dd + wob;
      let L = e < 3 * z ? 2 : e < 6.5 * z ? 3 : e < 12 * z ? 4 : 5;                 // djupet i plana band med böljande kant
      if (land(i - (2 * z + 1) * W) || (z > 1 && land(i - 6 * W))) L = 6;                 // bankens skugga
      else if (dd <= 1.2 * z) L = (hash2((X + Y) >> z, 3, 34) % 4) ? 0 : 1;               // skum mot land, bruten linje
      else {   // små vågkrön
        const ws = 14 * z, vx = Math.floor((X - MX) / ws), vy = Math.floor((Y - MY) / (7 * z)), wh = hash2(vx, vy, 33);
        const wx = X - MX - vx * ws - (wh % (6 * z)), wy = Y - MY - vy * 7 * z - z * 2, wl = 5 * z;
        if (wh % 3 && wx >= 0 && wx < wl && wy === (wx < z || wx >= wl - z ? 1 : 0)) L -= 1.4; else if (wh % 3 && wx >= z && wx < wl - z && wy === 1) L += 1;
      }
      d[i] = WAT[q(L, X, Y, 7)];
    } else if (k === 4) {
      const [tx, ty] = tileOf(X, Y), rg = bridgeReg.get(tx + ',' + ty), cx = X - MX, cy = Y - MY;
      const a = rg.vert ? cy - rg.y0 * TP : cx - rg.x0 * TP, b = rg.vert ? cx - rg.x0 * TP : cy - rg.y0 * TP;
      const span = rg.vert ? (rg.x1 - rg.x0 + 1) * TP : (rg.y1 - rg.y0 + 1) * TP;
      const pw = 4 * z, pk = Math.floor(a / pw), r = a % pw;
      let L = 3 + (hash2(pk, 0, 41) % 3 === 0 ? -0.6 : 0);
      if (z === 1 ? r === 2 && (b + pk * 5) % 11 < 4 : r === 5 && (b + pk * 7) % 19 < 8) L -= 0.8;   // ådring
      if (r === pw - 1) L = 0.7; else if (r === 0) L += 0.9;
      else if (z > 1 && r === 4 && hash2(pk, Math.floor(b / 6), 44) % 3 === 0) L -= 0.7;   // ådring i plankan
      if (b === 0 || b === span - 1) L = 0.6; else if (b === 1) L = 4.6; else if (b === span - 2) L = 2.0;
      else if (z > 1 && b === 2) L = 3.9; else if (z > 1 && b === span - 3) L = 2.3;
      let c = BRIDGE[q(L, X, Y, 6)];
      if (r === 1 && (z === 1 ? b === 3 || b === span - 4 : b === 5 || b === span - 6)) c = hexc('#3a3530');
      d[i] = c;
    }
  }
  // brons framsida, pålar och skugga på vattnet
  for (let Y = y0c; Y < y1c; Y++) for (let X = x0c; X < x1c; X++) {
    const i = Y * W + X; if (!wet(K[i])) continue;
    let kb = 0; for (let j = 1; j <= 4 * z; j++) if (K[i - j * W] === 4) { kb = j; break; }
    if (kb && kb <= z) d[i] = BRIDGE[2];
    else if (kb && kb <= 2 * z) d[i] = BRIDGE[1];
    else if (kb && ((X - MX) % (8 * z)) < 2 * z) d[i] = (X & 1) ? BRIDGE[1] : BRIDGE[2];
    else if (kb || K[i - 1] === 4 || K[i - 2] === 4 || (z > 1 && (K[i - 3] === 4 || K[i - 4] === 4))) d[i] = mulc(d[i], 0.72);
  }

  // ---- 4. grusgången till utslaget
  const blocked = new Uint8Array(NP);
  for (let i = 0; i < NP; i++) if (K[i] !== 0 || dDry[i] <= RWZ + 1) blocked[i] = 1;
  const pathStart = gravelPath();
  function gravelPath() {
    const TX = Math.round(MX + C.tee.x * z), TY = Math.round(MY + C.tee.y * z);
    let best = null;
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
      let x = TX, y = TY, n = 0;
      while (n < 400 * z && x > 0 && y > 0 && x < W - 1 && y < H - 1 && (K[y * W + x] !== 0 || dDry[y * W + x] <= RWZ + 1)) { x += dx; y += dy; n++; }
      let free = 0; for (let m = 0; m < 30 * z; m++) { const xx = x + dx * m, yy = y + dy * m; if (xx > 0 && yy > 0 && xx < W && yy < H && K[yy * W + xx] === 0) free++; }
      const score = n / z + (free < 25 * z ? 500 : 0) + (dy === 1 ? -6 : dy === -1 ? 8 : 0);
      if (!best || score < best.score) best = { score, x, y, dx, dy };
    }
    if (!best || best.score > 300) return null;
    const { dx, dy } = best, px = -dy, py = dx;
    for (let s = 0; s < 400 * z; s++) {
      const off = (Math.sin((s * 0.045) / z + seed) * 6 + Math.sin((s * 0.13) / z + seed * 2) * 1.5) * z;
      const cx = best.x + dx * s + px * off, cy = best.y + dy * s + py * off;
      if (cx < -6 * z || cy < -6 * z || cx > W + 6 * z || cy > H + 6 * z) break;
      const ci = Math.round(cy) * W + Math.round(cx);
      if (s > 4 * z && ci >= 0 && ci < NP && K[ci] !== 0) break;
      const r = (4.6 + Math.sin((s * 0.2) / z) * 0.6) * z;
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const i = y * W + x, t = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (t > r || K[i] !== 0 || dDry[i] <= RWZ || blocked[i] === 2) continue;
        if (t > r - 1 && hash2(x >> 1, y >> 1, 90) % 3 === 0) continue;
        let L = t > r - 1.6 ? (y + 0.5 > cy ? 1 : 2) : 3;
        const gh = hash2(x >> 1, y >> 1, 92) % 13; if (gh === 0) L = (x & 1) + (y & 1) === 0 ? 4 : (x & 1) + (y & 1) === 2 ? 1 : 2; else if (gh < 3) L -= 1;   // småsten 2×2 med ljus och skugga
        d[i] = GRAVEL[q(L, x, y, 5)]; blocked[i] = 2;
      }
    }
    return { x: best.x, y: best.y, dx, dy };
  }

  // ---- 5. stenmurar och stockar
  for (let Y = y0c; Y < y1c; Y++) for (let X = x0c; X < x1c; X++) {
    const i = Y * W + X, k = K[i];
    if (k === 5) d[i] = stonePx(X, Y, i);
    else if (k === 6) d[i] = logPx(X, Y);
  }
  function stonePx(X, Y, i) {
    let bd = 0; while (bd < FF + 2 && K[i + (bd + 1) * W] === 5) bd++;
    const top = K[i - W] !== 5, lf = K[i - 1] !== 5, rt = K[i + 1] !== 5;
    if (bd === 0) return STONE[0];
    if (bd <= FF) {
      if (lf || rt) return STONE[0];
      if (mine && bd < FF) {   // gruvans stöttor
        const bx = (X - MX + 6 * z) % (40 * z);
        if (bx < 2 * z) return bd === FF - 1 ? RAIL[5] : z === 1 ? (X & 1 ? RAIL[2] : RAIL[3]) : [RAIL[4], RAIL[3], RAIL[2], RAIL[1]][bx];
      }
      if (bd === FF) return top ? STONE[0] : STONE[5];
      if (z === 1) {
        const off = ((Y >> 2) & 1) * 4 + (hash2(X >> 4, Y >> 3, 57) % 3);
        if ((X + off) % 9 === 0) return STONE[1];
        return STONE[bd === 3 ? 4 : bd === 2 ? 3 : 2];
      }
      // två skift stenar med fog emellan, översta raden i varje skift ljusast
      if (bd === 4) return STONE[1];
      const sk = bd > 4 ? 1 : 0, off = sk * 7 + (hash2(X >> 5, sk + (Y >> 4) * 2, 57) % 4);
      if ((X + off) % 14 === 0) return STONE[1];
      let sh = sk ? (bd === 7 ? 4 : 3) : bd === 3 ? 3 : 2;
            return STONE[sh];
    }
    if (top || lf || rt) return STONE[0];
    const sx = 6 * z, sy = 5 * z, gx = X / sx, gy = Y / sy, ix = Math.floor(gx), iy = Math.floor(gy);
    let f1 = 99, f2 = 99, cid = 0, cpx = 0, cpy = 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const px = (ix + ox + 0.2 + rnd(ix + ox, iy + oy, 51) * 0.6) * sx, py = (iy + oy + 0.2 + rnd(ix + ox, iy + oy, 52) * 0.6) * sy;
      const dd = Math.hypot(X + 0.5 - px, Y + 0.5 - py);
      if (dd < f1) { f2 = f1; f1 = dd; cid = hash2(ix + ox, iy + oy, 53); cpx = px; cpy = py; } else if (dd < f2) f2 = dd;
    }
    if (f2 - f1 < 1.0) return STONE[1];
    if (vnoise(X, Y, 7 * z, 55) > (mine ? 0.72 : 0.64)) return MOSS[vnoise(X, Y, 7 * z, 55) > 0.82 ? 2 : 1];
    let L = 2 + ((cid % 3) - 1) * 0.7;
    if (f2 - f1 < 1 + 1.1 * z) L += (X + 0.5 - cpx) + (Y + 0.5 - cpy) < 0 ? 1 : -1;   // stenens kant: ljus uppe till vänster
    return STONE[2 + q(L - 1, X, Y, 4)];
  }
  function logVert(tx, ty) {
    const L = (x, y) => at(x, y) === 'L' || isMouth(at(x, y));
    return (L(tx, ty - 1) || L(tx, ty + 1)) && !(L(tx - 1, ty) || L(tx + 1, ty));
  }
  function logPx(X, Y) {
    const [tx, ty] = tileOf(X, Y), lx = (X - MX) - tx * TP, ly = (Y - MY) - ty * TP, vert = logVert(tx, ty), E = TP - 1;
    const a = vert ? lx : ly, lb = vert ? ly : lx, b = vert ? Y : X;
    const cont = (x, y) => at(x, y) === 'L' || isMouth(at(x, y));
    const s0 = !(vert ? cont(tx, ty - 1) : cont(tx - 1, ty)), s1 = !(vert ? cont(tx, ty + 1) : cont(tx + 1, ty)), cw = 3 * z;
    if ((s0 && lb < cw) || (s1 && lb > E - cw)) {
      const e = s0 && lb < cw ? lb : E - lb;
      if (e === 0 || a === 0 || a === E) return LOG[0];
      if (z === 1) return GRAIN[a === 1 || a === 6 ? 0 : e === 1 ? 2 : (a === 3 || a === 4) ? 1 : 3];
      const rr = Math.abs(a - E / 2);   // årsringar
      return GRAIN[rr > 6 ? 0 : e === 1 ? 2 : rr < 1.5 ? 1 : Math.round(rr) === 4 ? 2 : 3];
    }
    let ci = LOGP[a];
    if (ci >= 2 && ci <= 4 && hash2(Math.floor(b / (3 * z)), a, 81) % 4 === 0) ci--;
    if (a >= 1 && a <= 2 * z && vnoise(X, Y, 4 * z, 82) > 0.7) return MOSS[a <= z ? 2 : 1];
    return LOG[ci];
  }

  // ruinens studssteg: trappsteg i sten som stiger åt trappans håll (ljus ovansida, mörk sättning mot den lägre sidan)
  function stairPx(X, Y) {
    const [tx, ty] = tileOf(X, Y), dr = stepDir(at(tx, ty)), lx = (X - MX) - tx * TP, ly = (Y - MY) - ty * TP;
    const al = dr[0] ? (dr[0] > 0 ? lx : TP - 1 - lx) : (dr[1] > 0 ? ly : TP - 1 - ly);   // 0 = lägre sidan
    const ac = dr[0] ? ly : lx, per = 4 * z, r = al % per;
    // längs trappan: stegets framkant (ljus), steget, och sättningen upp till nästa steg (mörk)
    let L = r < z ? 4.7 : r >= per - z ? -0.2 : r >= per - 2 * z && z > 1 ? 1.0 : 3.0;
    L += (hash2(Math.floor((ac + Math.floor(al / per) * 3) / (5 * z)), Math.floor(al / per), 122) % 4 === 0 ? -0.5 : 0);
    if ((ac + Math.floor(al / per) * 3 * z) % (6 * z) === 0 && r >= z && r < per - z) L -= 1.1;   // fogar mellan stenarna
    let c = STONE[Math.max(0, Math.min(5, Math.round(L + 1)))];
    if (r >= z && r < per - z && vnoise(X, Y, 3 * z, 123) > 0.78) c = MOSS[1 + (hash2(X, Y, 124) & 1)];
    return c;
  }

  // ---- 6. träräcket: ljus ovansida, mörkare framsida, fogar och spikar
  const RB = new Uint8Array(NP);
  for (let Y = y0c - RWZ; Y < y1c + RWZ; Y++) for (let X = x0c - RWZ; X < x1c + RWZ; X++) { const i = Y * W + X; if (K[i] === 0 && dDry[i] <= RWZ) RB[i] = 1; }
  for (let Y = y0c - RWZ; Y < y1c + RWZ; Y++) for (let X = x0c - RWZ; X < x1c + RWZ; X++) {
    const i = Y * W + X; if (!RB[i]) continue;
    const horiz = Math.abs(dDry[i + W] - dDry[i - W]) >= Math.abs(dDry[i + 1] - dDry[i - 1]), along = horiz ? X : Y;
    let c, topFace = false;
    if (!RB[i + W]) c = RAIL[0];
    else if (!RB[i + 2 * W]) c = RAIL[1];
    else if (z > 1 && !RB[i + 3 * W]) c = RAIL[1];
    else if (!RB[i + (z + 2) * W]) c = RAIL[2];
    else if (z > 1 && !RB[i + 5 * W]) c = RAIL[2];
    else if (!RB[i - W] || !RB[i - 1] || !RB[i + 1]) c = RAIL[0];
    else if (!RB[i - 2 * W] || (!horiz && !RB[i - 2])) c = RAIL[5];
    else if (z > 1 && (!RB[i - 3 * W] || (!horiz && !RB[i - 3]))) c = RAIL[4];
    else if (!horiz && (!RB[i + 2] || (z > 1 && !RB[i + 3]))) c = RAIL[2];
    else {
      topFace = true;
      // ådring: långa lugna streck, ett par per planka
      const pl = Math.floor((along + 3 + seed) / (26 * z)), la = (along + 3 + seed) - pl * 26 * z, ac = horiz ? Y : X, gh = hash2(pl, ac % (RWZ * 3), 61);
      const st = la > (gh >>> 3) % (10 * z) + 2 * z && la < (gh >>> 3) % (10 * z) + (8 + (gh % 7)) * z ? gh % 4 : 9;
      c = st === 0 ? RAIL[6] : st === 1 ? RAIL[4] : RAIL[3];
    }
    const m = (along + 3 + seed) % (26 * z);
    if (m === 0) c = c === RAIL[1] || c === RAIL[2] ? RAIL[0] : c === RAIL[0] ? c : RAIL[6];
    else if (z > 1 && m === 1 && topFace) c = RAIL[5];
    else if (topFace && (m === 2 * z || m === 26 * z - 2 * z) && ((horiz ? Y : X) + seed) % 3 === 0) c = hexc('#3a3530');
    d[i] = c;
  }
  // stolpar i hörnen och var 40:e px
  const posts = new Map();
  for (const s of C.segs) {
    if (s.mat !== 'wood') continue;
    const mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2;
    let nx = -(s.y2 - s.y1), ny = s.x2 - s.x1; const nl = Math.hypot(nx, ny); nx /= nl; ny /= nl;
    if (PLAY(C.at(Math.floor((mx + nx * 2) / TILE), Math.floor((my + ny * 2) / TILE)))) { nx = -nx; ny = -ny; }
    const sol = C.at(Math.floor((mx + nx * 2) / TILE), Math.floor((my + ny * 2) / TILE));
    if (sol === 'L') continue;
    const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1), n = Math.max(1, Math.round(len / 40));
    for (let k = 0; k <= n; k++) {
      const px = s.x1 + ((s.x2 - s.x1) * k) / n, py = s.y1 + ((s.y2 - s.y1) * k) / n, key = Math.round(px) + ',' + Math.round(py);
      const p = posts.get(key) || { x: px, y: py, nx: 0, ny: 0 }; p.nx += nx; p.ny += ny; posts.set(key, p);
    }
  }
  const PO = z === 1 ? { hx: 3, top: -5, bot: 3, off: 3.6, cy: -2.5, r1: 1.2, r2: 2.2 } : { hx: 5, top: -9, bot: 6, off: 6.6, cy: -4.5, r1: 1.3, r2: 2.4 };
  for (const p of posts.values()) {
    const l = Math.hypot(p.nx, p.ny) || 1, cx = Math.round(MX + p.x * z + (p.nx / l) * PO.off), cy = Math.round(MY + p.y * z + (p.ny / l) * PO.off);
    if (cx < 0 || cy < 0 || cx >= W || cy >= H || !RB[cy * W + cx]) continue;
    for (let y = PO.top; y <= PO.bot; y++) for (let x = -PO.hx; x <= PO.hx; x++) {
      const X = cx + x, Y = cy + y, i = Y * W + X; if (K[i] !== 0) continue;
      const sideE = x === -PO.hx || x === PO.hx, edge = sideE || y === PO.top || y === PO.bot;
      if (edge && sideE && (y === PO.top || y === PO.bot)) continue;
      let c;
      if (edge) c = POST[0];
      else if (y <= -1) {   // ändträet ovanpå: årsringar
        const t = Math.hypot(x, (y - PO.cy) * 1.3);
        c = y === PO.top + 1 ? POST[4] : t < PO.r1 ? POST[5] : t < PO.r2 ? POST[3] : z > 1 && t < 3.4 ? POST[5] : POST[4];
      } else if (z === 1) c = y === 0 ? POST[2] : POST[1];
      else c = y === 0 ? POST[3] : x === -PO.hx + 1 ? POST[2] : x === PO.hx - 1 || y === PO.bot - 1 ? POST[0] : y <= 1 ? POST[2] : (x + 7) % 3 === 0 ? POST[0] : POST[1];
      d[i] = c; RB[i] = 1;
    }
  }

  // ---- 7. skuggor från räcken, murar och stockar (nere till höger)
  const RZ = (j) => RB[j] || K[j] === 5 || K[j] === 6;
  const SH1 = [], SH2 = [];   // skuggans kärna (z px) och mjuka kant (2z px) nere till höger
  for (let a = 0; a <= 2 * z; a++) for (let b = 0; b <= 2 * z; b++) if (a || b) (a <= z && b <= z ? SH1 : SH2).push(a * W + b);
  for (let Y = y0c - RWZ; Y < y1c + RWZ + 2 * z + 1; Y++) for (let X = x0c - RWZ; X < x1c + RWZ + 2 * z + 1; X++) {
    const i = Y * W + X; if (RZ(i)) continue;
    if (SH1.some((o) => RZ(i - o))) d[i] = mulc(d[i], 0.66);
    else if (SH2.some((o) => RZ(i - o))) d[i] = mulc(d[i], 0.84);
  }

  // ---- 8. det som står på banan: hålet, utslaget, stenar, granar, mynningar, svampskuggor, rullstenarnas spår
  const SP = new Set();   // rullstenarnas nötta spår: en jämn jordton
  for (const s of C.slides) {
    const n = Math.ceil(Math.hypot(s.dx, s.dy) * z), R4 = 4 * z;
    for (let k = 0; k <= n; k++) {
      const cx = MX + (s.x + (s.dx * k) / Math.max(1, n)) * z, cy = MY + (s.y + (s.dy * k) / Math.max(1, n)) * z;
      for (let y = -R4; y <= R4; y++) for (let x = -R4; x <= R4; x++) {
        const X = Math.round(cx + x), Y = Math.round(cy + y), i = Y * W + X;
        if (x * x + y * y > 18 * z * z || X < 0 || X >= W || !dry(K[i]) ) continue;
        SP.add(i);
      }
    }
  }
  for (const i of SP) d[i] = mixc(d[i], hexc('#a07a48'), SP.has(i - z * W) && SP.has(i + z * W) ? 0.5 : 0.28);
  const putB = (X, Y, c) => { if (X >= 0 && Y >= 0 && X < W && Y < H) d[Y * W + X] = c; };
  cupAndTee();
  function cupAndTee() {
    // utslaget: en upphöjd matta, finklippt, med två röda markörer
    const tx = MX + C.tee.x * z, ty = MY + C.tee.y * z;
    const T0 = { x0: -7 * z, x1: 7 * z - 1, y0: -4 * z, y1: 5 * z };
    for (let y = T0.y0; y <= T0.y1; y++) for (let x = T0.x0; x <= T0.x1; x++) {
      const X = tx + x, Y = ty + y, i = Y * W + X;
      if (!dry(K[i])) continue;
      let c;
      if (y > T0.y1 - z) c = mulc(d[i], z > 1 && y === T0.y1 ? 0.82 : 0.7);
      else if (y > T0.y1 - 2 * z) c = z > 1 && y === T0.y1 - 2 * z + 1 ? mulc(G[0], 1.15) : G[0];
      else if (x === T0.x0 || x === T0.x1 || y === T0.y0) c = G[1];
      else if (z > 1 && (y === T0.y0 + 1 || x === T0.x0 + 1)) c = G[5];
      else c = G[((x >> 1) + (y >> 1)) & 1 ? 5 : 4];
      if (y === T0.y0 + 1 && x === T0.x0 + 1) c = G[6];
      d[i] = c;
    }
    if (z === 1) {
      for (const mx of [tx - 6, tx + 4]) {
        const m = [[0, 0, '#6e1f1c'], [1, 0, '#a8342a'], [0, -1, '#f49a7a'], [1, -1, '#e0563f'], [0, -2, '#6e1f1c'], [1, -2, '#6e1f1c'], [-1, -1, '#6e1f1c'], [2, -1, '#6e1f1c'], [2, 0, '#6e1f1c'], [-1, 0, '#6e1f1c']];
        for (const [x, y, c] of m) N.put(B, mx + x, ty - 2 + y, hexc(c));
        N.darken(B, mx + 2, ty - 1, 0.7); N.darken(B, mx + 3, ty - 1, 0.8);
      }
    } else {
      const MK = ['.kkkk.', 'kLlrrk', 'klrrRk', 'krrRRk', '.kkkk.'], MP = { k: '#6e1f1c', L: '#f49a7a', l: '#e0563f', r: '#c23a2c', R: '#a8342a' };
      for (const mx of [tx - 12, tx + 7]) {
        MK.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (MP[r[x]]) putB(mx + x - 3, ty - 5 + y, hexc(MP[r[x]])); });
        for (const [x, y, f] of [[3, -1, 0.7], [3, 0, 0.7], [4, 0, 0.8], [2, 0, 0.8]]) N.darken(B, mx + x, ty + y, f);
      }
    }
    // hålet: mörkt med en vit kopp i bakkanten och en ljus läpp framtill
    const P = { k: hexc('#24401f'), L: hexc('#e4e1cc'), l: hexc('#a8a48c'), d: hexc('#1a221a'), D: hexc('#0a0f0b') };
    if (z === 1) {
      const rows = ['..kkkkk..', '.kLLLLLk.', 'kLlllllLk', 'kdddddddk', 'kDDDDDDDk', 'kDDDDDDDk', '.kDDDDDk.', '..kkkkk..', '...hhh...'];
      const cx = MX + cup.x - 4, cy = MY + cup.y - 4;
      rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const i = (cy + y) * W + cx + x; if (r[x] === 'h') d[i] = G[6]; else if (P[r[x]]) d[i] = P[r[x]]; } });
    } else {
      const cx = MX + cup.x * 2, cy = MY + cup.y * 2;
      for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) {
        const u = x + 0.5, v = y + 0.5, r = Math.hypot(u, v);
        let c = null;
        if (r > 8.6) { if (r < 9.8 && v > 5.5 && Math.abs(u) < 4) c = G[6]; else if (r < 9.8 && v > 3) c = G[5]; }
        else if (r > 7.5) c = P.k;
        else if (Math.hypot(u, v - 3.4) > 7.4) c = v < -4.6 ? P.L : P.l;   // koppens bakre vägg
        else c = v < 0.5 ? P.d : P.D;
        if (c != null) putB(cx + x, cy + y, c);
      }
    }
  }
  for (let ty = 0; ty < C.rows; ty++) for (let tx = 0; tx < C.cols; tx++) {
    const ch = at(tx, ty), X = MX + tx * TP + 4 * z, Y = MY + ty * TP + 4 * z;
    if (ch === 'o') { const v = hash2(tx, ty, 1) % 3; shadowEll(B, X + 2 * z, Y + 3.5 * z, 5.5 * z, 2.3 * z, 0.62); place(B, spr('boulder' + (mine ? 'm' : '') + v + 'z' + z, () => N.boulder(v, mine, z)), X, Y + 5 * z); }
    if (ch === 'm') shadowEll(B, X + 1.5 * z, Y + 3.5 * z, 5.5 * z, 2.2 * z, 0.62);
    if (isMouth(ch) && C.mouths[ch]) mouth(C.mouths[ch]);
  }
  for (const p of C.portals || []) portalRing(p);
  function portalRing(p) {
    // portalen: en ring av runstenar i marken med två små pelare på sidorna, mitten är mörk (ljuset ritas i drawLive)
    const cx = MX + p.x * z, cy = MY + p.y * z, Ro = 6.5 * z, Ri = 4.6 * z, glowc = hexc(p.ch === 'P' || p.ch === 'Q' ? '#5fd0c0' : '#b98ae0');
    shadowEll(B, cx + 1 * z, cy + 1.5 * z, Ro + 1, Ro * 0.8, 0.7);
    for (let y = -Math.ceil(Ro); y <= Ro; y++) for (let x = -Math.ceil(Ro); x <= Ro; x++) {
      const t = Math.hypot(x + 0.5, y + 0.5); if (t > Ro) continue;
      let c;
      if (t > Ro - 1) c = STONE[0];
      else if (t > Ri) { const a = Math.atan2(y + 0.5, x + 0.5), seg = Math.floor(((a + Math.PI) / (2 * Math.PI)) * 8); c = (Math.floor(((a + Math.PI) / (2 * Math.PI)) * 8 * 3) % 3 === 0) ? STONE[1] : STONE[(x + y < 0 ? 4 : 3) - (seg & 1)]; if (t < Ri + 1 && x + y > 0) c = STONE[1]; }
      else if (t > Ri - z) c = mixc(hexc('#141020'), glowc, 0.5);
      else c = mixc(hexc('#141020'), glowc, 0.18 + (1 - t / Ri) * 0.25);
      putB(cx + x, cy + y, c);
    }
    // runorna i ringen
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4, rx = Math.round(cx + Math.cos(a) * (Ro + Ri) / 2), ry = Math.round(cy + Math.sin(a) * (Ro + Ri) / 2); putB(rx, ry, glowc); if (z > 1) { putB(rx + 1, ry, glowc); putB(rx, ry + 1, mulc(glowc, 0.7)); } }
    // två korta pelare bredvid ringen (utanför bollens väg om grannrutan är mur)
    for (const sx of [-1, 1]) {
      const px0 = cx + sx * (Ro + 2 * z), w = 3 * z, hgt = 9 * z;
      if (!PLAY(C.at(p.tx + sx, p.ty)) || z > 1) {
        for (let y = -hgt; y <= 1; y++) for (let x = 0; x < w; x++) {
          const X = Math.round(px0 + (sx < 0 ? -w : 0) + x), Y = Math.round(cy + y);
          putB(X, Y, x === 0 || y === -hgt ? STONE[0] : y === -hgt + 1 ? STONE[5] : x === w - 1 ? STONE[1] : y > -z ? STONE[2] : STONE[3 + (x === 1 ? 1 : 0)]);
        }
      }
    }
  }
  for (let ty = 0; ty < C.rows; ty++) for (let tx = 0; tx < C.cols; tx++) {
    if (at(tx, ty) !== 'T') continue;
    const X = MX + tx * TP + 4 * z, Y = MY + ty * TP + 4 * z, h = hash2(tx, ty, 3);
    shadowEll(B, X + 5 * z, Y + 3.5 * z, 8 * z, 3 * z, 0.6);
    place(B, spr('tpine' + (h % 3) + 'z' + z, () => N.pine(24 * z, 16 * z, h % 3, N.TONES.pine, undefined, 6.2 * (z > 1 ? 1.55 : 1))), X, Y + 5 * z);
  }
  function mouth(m) {
    const cx = MX + m.x * z, cy = MY + m.y * z, put = (x, y, c) => putB(cx + x, cy + y, c);
    if (mine) {
      for (let y = -5 * z; y < 5 * z; y++) for (let x = -5 * z; x < 5 * z; x++) {
        const u = x + 0.5, v = y + 0.5, e = Math.max(Math.abs(u), Math.abs(v)), b = 2.6 * z;
        let c;
        if (e > 5 * z - 1) c = POST[0];
        else if (e > b) c = v < -b ? POST[4] : v > b ? POST[1] : u < 0 ? POST[3] : POST[2];
        else c = e > 1.6 * z ? hexc('#17120d') : hexc('#070504');
        if (e <= b && (z === 1 ? y === -1 || y === 1 : y === -3 || y === 2) && Math.abs(u) < 2.4 * z) c = hexc('#3a2a1a');
        put(x, y, c);
      }
      return;
    }
    const bx = -m.out[0], by = -m.out[1];
    for (let y = -4 * z; y < 4 * z; y++) for (let x = -4 * z; x < 4 * z; x++) {
      if ((x + 0.5) * bx + (y + 0.5) * by < 0) continue;
      const a = bx ? y + 4 * z : x + 4 * z;
      put(x, y, LOG[LOGP[a]]);
    }
    const R5 = 5 * z, ro = 4.7 * z, rk = z === 1 ? 3.8 : ro - 1.1;
    for (let y = -R5; y <= R5; y++) for (let x = -R5; x <= R5; x++) {
      const t = Math.hypot(x + 0.5, y + 0.5); if (t > ro) continue;
      let c = t > rk ? LOG[0] : t > 2.8 * z ? GRAIN[(Math.round((t * 2) / z) & 1) ? 2 : 3] : t > 2.1 * z ? hexc('#1e130a') : hexc('#090604');
      if (t > 2.8 * z && t <= rk && x + y < -3 * z) c = GRAIN[3];
      put(x, y, c);
    }
  }

  // ---- 9. platser runt banan: skylt, bänk, bolltvätt, lyktor, gruvvagn; åskådarnas platser hålls fria
  for (const s of spectators(C)) reserve(MX + s.x * z - 8, MY + (s.ty + 1) * TP + 2 - 17, 16, 18);
  const objs = [], lanterns = [];
  function reserve(x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < W && j < H) blocked[j * W + i] = blocked[j * W + i] || 3; }
  function freeAt(s, X, Y) {
    const x0 = X - s.ax, y0 = Y - s.ay;
    if (x0 < 2 || y0 < 2 || x0 + s.w > W - 2 || y0 + s.h > H - 2) return false;
    for (let y = y0; y < y0 + s.h; y++) for (let x = x0; x < x0 + s.w; x++) if (blocked[y * W + x] && s.d[(y - y0) * s.w + (x - x0)]) return false;
    return true;
  }
  function findSpot(s, tx, ty, dMin, dMax, rMax = 70) {
    for (let r = 0; r <= rMax; r += 2) {
      const n = Math.max(1, Math.round(r * 1.6));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + seed, X = Math.round(tx + Math.cos(a) * r), Y = Math.round(ty + Math.sin(a) * r);
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const i = Y * W + X; if (K[i] !== 0 || dDry[i] < dMin || dDry[i] > dMax) continue;
        if (freeAt(s, X, Y)) return [X, Y];
      }
    }
    return null;
  }
  function addProp(s, X, Y, sh = true, flip = false) {
    objs.push({ s, x: X, y: Y, flip, sh });
    reserve(X - s.ax - 1, Y - s.ay - 1, s.w + 2, s.h + 2);
  }
  const num = C.hole?.n ?? 1;
  if (pathStart) {
    const ps = pathStart, sg = spr('sign' + num, () => N.sign(num)), side = [-ps.dy, ps.dx];
    for (const sd of [1, -1]) {
      const p = findSpot(sg, ps.x + side[0] * 10 * sd + ps.dx * 6, ps.y + side[1] * 10 * sd + ps.dy * 6, RWZ + 2, 40, 24);
      if (p) { addProp(sg, p[0], p[1]); break; }
    }
    if (area === 'meadow') { const ws = spr('washer', N.washer), p = findSpot(ws, ps.x - side[0] * 11 + ps.dx * 4, ps.y - side[1] * 11 + ps.dy * 4, RWZ + 2, 40, 30); if (p) addProp(ws, p[0], p[1]); }
  }
  if (area !== 'mine') {
    const bs = spr('bench', N.bench), p = findSpot(bs, MX + cup.x * z, MY + cup.y * z, RWZ + 3, 30, 90 * z);
    if (p) addProp(bs, p[0], p[1]);
  }
  // banans yttre ram i banenheter: hela rutnätet vid zoom 1, spelytan vid zoom 2
  const FR = z === 1 ? { x0: 0, y0: 0, x1: C.w, y1: C.h } : bb;
  {
    const ls = spr('lantern', N.lantern), want = mine ? 5 : area === 'marsh' ? 3 : area === 'brook' || ruins ? 2 : 1;
    const mx = (FR.x0 + FR.x1) / 2, my = (FR.y0 + FR.y1) / 2;
    const spots = mine ? [[FR.x0, FR.y0], [FR.x1, FR.y0], [FR.x0, FR.y1], [FR.x1, FR.y1], [mx, my], [FR.x0, my], [FR.x1, my]] : [[cup.x, cup.y], [C.tee.x, C.tee.y], [FR.x1, my]];
    for (const [sx, sy] of spots) {
      if (lanterns.length >= want) break;
      const p = findSpot(ls, MX + sx * z, MY + sy * z, mine ? 4 : RWZ + 2, mine ? 40 : 26, 60);
      if (p) { addProp(ls, p[0], p[1]); lanterns.push({ x: p[0] - MX, y: p[1] - MY - 11 }); }   // px från banans hörn (ingen zoom)
    }
  }
  if (mine) mineTrack();
  function mineTrack() {
    // en gruvräls genom skogen ovanför eller nedanför banan, med en vagn och några lådor
    for (const ty of [MY + FR.y0 * z - 34, MY + FR.y1 * z + 30]) {
      if (ty < 10 || ty > H - 12) continue;
      let drawn = 0;
      for (let X = 0; X < W; X++) {
        let ok = true;
        for (let y = -2; y <= 7 && ok; y++) { const i = (ty + y) * W + X; if (K[i] !== 0 || blocked[i]) ok = false; }
        if (!ok) continue;
        drawn++;
        for (let y = -2; y <= 7; y++) {
          const i = (ty + y) * W + X;
          if ((X & 3) < 2 && y >= -1 && y <= 6) d[i] = (X & 3) === 0 ? hexc('#6b4a2e') : hexc('#4e341f');
          if (y === 0 || y === 5) d[i] = hexc('#b9b5a4');
          if (y === 1 || y === 6) d[i] = hexc('#4a4841');
          if (y === -1 || y === 4) { if ((X & 3) >= 2) d[i] = mulc(d[i], 0.8); }
          blocked[i] = 2;
        }
      }
      if (drawn > 60) {
        const cs = spr('cart', N.cart);
        for (let k = 0; k < 20; k++) { const X = Math.round(W / 2 + (rnd(k, ty, 7) - 0.5) * 200); if (blocked[(ty + 2) * W + X] === 2 && blocked[(ty + 2) * W + X - 6] === 2 && blocked[(ty + 2) * W + X + 6] === 2) { objs.push({ s: cs, x: X, y: ty + 7, sh: true }); reserve(X - cs.ax, ty + 7 - cs.ay, cs.w, cs.h); const cr = spr('crate0', () => N.crate(0)), p = findSpot(cr, X + 14, ty + 14, 9, 200, 20); if (p) addProp(cr, p[0], p[1]); const ba = spr('barrel', N.barrel), p2 = findSpot(ba, X - 14, ty + 15, 9, 200, 20); if (p2) addProp(ba, p2[0], p2[1]); break; } }
        break;
      }
    }
  }

  // ---- 10. blommor och småsten i ruggen och gläntorna (målas direkt i marken)
  const FL = area === 'mine' ? [] : area === 'marsh' ? ['#f4f1e0', '#c9a0e8', '#f4c0d0'] : area === 'peak' ? ['#8fb4f0', '#f4f1e0', '#f2d34b', '#e88aa8'] : area === 'brook' ? ['#8fb4f0', '#f4f1e0', '#c9a0e8'] : ruins ? ['#f4f1e0', '#c9a0e8', '#f2d34b'] : ['#f4f1e0', '#f2d34b', '#e88aa8', '#f4f1e0', '#9fc0f0'];
  for (let Y = 2; Y < H - 2; Y += 4) for (let X = 2; X < W - 2; X += 4) {
    const x = X + (hash2(X, Y, 101) & 3), y = Y + ((hash2(X, Y, 102) >> 3) & 3), i = y * W + x;
    if (K[i] !== 0 || blocked[i] === 2 || dDry[i] <= RWZ + 1) continue;
    const near = dDry[i] < RWZ + 16 * z, p = rnd(x, y, 103) * (near ? 1 : 3.5);
    if (mine) { if (p < 0.08) { d[i] = hexc('#8a8478'); d[i - W] = hexc('#b4ae9e'); d[i + 1] = hexc('#3a3630'); } continue; }
    if (p < th.flowers * 0.18) {
      const c = hexc(FL[hash2(x, y, 104) % FL.length]);
      if (hash2(x, y, 105) % 3 === 0) { d[i] = hexc('#f2c23b'); d[i - 1] = c; d[i + 1] = c; d[i - W] = c; d[i + W] = mulc(c, 0.75); }
      else { d[i] = c; d[i + W] = th.rough[1]; d[i + 2 * W] = th.rough[0]; }
    } else if (p < th.flowers * 0.3) { d[i] = th.rough[3]; d[i + 1] = th.rough[2]; d[i - W] = th.rough[3]; }
  }

  // ---- 11. vass och näckrosor vid bäcken i skogen
  if (ext.size) {
    const dWet = distMap((i) => wet(K[i]), W, H);
    for (let Y = 4; Y < H - 4; Y += 5) for (let X = 4; X < W - 4; X += 5) {
      const x = X + (hash2(X, Y, 111) % 5), y = Y + (hash2(X, Y, 112) % 5), i = y * W + x;
      if (K[i] === 0 && dWet[i] < 2.5 && dDry[i] > RWZ + 6 && blocked[i] !== 2 && rnd(x, y, 113) < 0.45) objs.push({ s: spr('reeds' + (hash2(x, y, 1) % 3), () => N.reeds(hash2(x, y, 1) % 3)), x, y: y + 1, sh: false, flip: !!(hash2(x, y, 2) & 1) });
      if (K[i] === 9 && dLand[i] > 4 && rnd(x, y, 114) < 0.12) lily(x, y);
    }
  }
  // ---- 11b. vassen på banan (Dimkärret: k bromsar bollen)
  for (let ty = 0; ty < C.rows; ty++) for (let tx = 0; tx < C.cols; tx++) {
    if (at(tx, ty) !== 'k') continue;
    for (let n = 0; n < 2 + z; n++) {
      const h = hash2(tx, ty, 120 + n), x = MX + tx * TP + 1 + (h % (TP - 2)), y = MY + ty * TP + 2 + ((h >>> 5) % (TP - 2));
      objs.push({ s: spr('reeds' + (h % 3), () => N.reeds(h % 3)), x, y, sh: false, flip: !!(h & 64) });
    }
  }
  function lily(x, y) {
    for (let j = -2; j <= 2; j++) for (let k = -3; k <= 3; k++) {
      if ((k * k) / 10 + (j * j) / 4.5 > 1 || (k > 0 && j === 0)) continue;
      const c = j < 0 ? hexc('#6aab49') : j > 0 ? hexc('#3c722e') : hexc('#58983f');
      d[(y + j) * W + x + k] = c;
    }
    if (hash2(x, y, 3) % 3 === 0) { d[(y - 1) * W + x - 1] = hexc('#f4c0d0'); d[(y - 1) * W + x] = hexc('#fbe8ee'); d[(y - 2) * W + x - 1] = hexc('#e88aa8'); }
  }

  // ---- 12. skogen: granar, björkar, lövträd, buskar, ormbunkar, stenar, stubbar, stockar, svampar
  const sat = new Int32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += blocked[y * W + x] ? 1 : 0; sat[(y + 1) * (W + 1) + x + 1] = sat[y * (W + 1) + x + 1] + row; } }
  const boxFree = (x0, y0, w, h) => {
    const x1 = Math.min(W, x0 + w), y1 = Math.min(H, y0 + h); x0 = Math.max(0, x0); y0 = Math.max(0, y0);
    if (x1 <= x0 || y1 <= y0) return true;
    return sat[y1 * (W + 1) + x1] - sat[y0 * (W + 1) + x1] - sat[y1 * (W + 1) + x0] + sat[y0 * (W + 1) + x0] === 0;
  };
  const fits = (s, X, Y) => boxFree(X - s.ax + 1, Y - s.ay + 1, s.w - 2, s.h - 2);
  const pineTone = mine ? 'darkpine' : null;
  const mk = {
    pine: (sz, h) => { const tn = pineTone || ['pine', 'pine', 'spruce', 'young'][h % 4], [ph, pw] = PINES[sz]; return spr(`pine${sz}:${h % 3}:${tn}`, () => N.pine(ph, pw, h % 3, N.TONES[tn])); },
    oak: (sz, h) => spr(`oak${sz}:${h % 2}`, () => N.leafy([20, 25, 30][sz], [16, 20, 24][sz], h % 2 + 4, 'oak')),
    autumn: (sz, h) => spr(`aut${sz}:${h % 2}`, () => N.leafy([20, 25][sz % 2], [16, 20][sz % 2], h % 2 + 8, 'oak', N.TONES.autumn)),
    birch: (sz, h) => spr(`birch${sz}:${h % 2}`, () => N.leafy([22, 27, 32][sz], [12, 14, 16][sz], h % 2 + 2, 'birch')),
    bush: (sz, h) => spr(`bush${sz}:${h % 3}`, () => N.leafy([7, 9, 11][sz], [10, 13, 16][sz], h % 3 + 12, 'bush')),
    fern: (sz, h) => spr('fern' + (h % 3), () => N.fern(h % 3)),
    rock: (sz, h) => spr(`rock${sz}:${h % 3}:${mine}`, () => N.rock([7, 10, 14][sz], [5, 7, 10][sz], h % 3 + 20, mine ? N.TONES.mrock : N.TONES.rock, !mine || h % 3 === 0)),
    stump: (sz, h) => spr('stump' + (h % 2), () => N.stump(h % 2)),
    log: (sz, h) => spr('flog' + (h % 2), () => N.fallenLog(18 + (h % 2) * 5, h % 2)),
    shrooms: (sz, h) => spr('shr' + (h % 3), () => N.shrooms(h % 3)),
    pillar: (sz, h) => spr('pillar' + Math.min(sz, 2) + ':' + (h % 3), () => N.pillar(h % 3, Math.min(sz, 2))),
    flowers: (sz, h) => spr('flw' + (h % 3), () => N.flowers(h % 3, FL[h % Math.max(1, FL.length)] || '#f4f1e0')),
  };
  const MIX = {
    meadow: { open: [['bush', 0.1], ['flowers', 0.22], ['rock', 0.26], ['stump', 0.29], ['fern', 0.35], ['shrooms', 0.37]], dense: [['pine', 0.5], ['oak', 0.58], ['birch', 0.63], ['autumn', 0.66], ['bush', 0.76], ['fern', 0.84], ['rock', 0.87], ['stump', 0.89], ['log', 0.9], ['shrooms', 0.91]] },
    brook: { open: [['fern', 0.14], ['rock', 0.22], ['bush', 0.29], ['flowers', 0.33], ['log', 0.35]], dense: [['pine', 0.4], ['birch', 0.56], ['oak', 0.6], ['bush', 0.7], ['fern', 0.82], ['rock', 0.88], ['log', 0.9], ['stump', 0.91], ['shrooms', 0.92]] },
    ruins: { open: [['pillar', 0.08], ['rock', 0.2], ['fern', 0.28], ['bush', 0.33], ['flowers', 0.36]], dense: [['pine', 0.38], ['oak', 0.46], ['pillar', 0.52], ['bush', 0.64], ['fern', 0.76], ['rock', 0.86], ['stump', 0.88], ['shrooms', 0.9]] },
    marsh: { open: [['fern', 0.16], ['bush', 0.24], ['log', 0.28], ['shrooms', 0.32], ['rock', 0.34]], dense: [['birch', 0.3], ['pine', 0.42], ['bush', 0.6], ['fern', 0.78], ['log', 0.84], ['stump', 0.88], ['shrooms', 0.9]] },
    peak: { open: [['rock', 0.22], ['fern', 0.26], ['flowers', 0.34], ['bush', 0.38]], dense: [['pine', 0.6], ['rock', 0.75], ['bush', 0.8], ['stump', 0.84], ['fern', 0.88]] },
    mine: { open: [['rock', 0.28], ['stump', 0.31], ['shrooms', 0.33]], dense: [['pine', 0.4], ['rock', 0.66], ['bush', 0.72], ['stump', 0.78], ['fern', 0.82], ['shrooms', 0.84]] },
  }[area];
  const SMALLER = { pillar: 'rock', pine: 'bush', oak: 'bush', autumn: 'bush', birch: 'bush', bush: 'fern', log: 'rock', rock: 'fern' };
  const sp = th.sp;
  for (let gy = -sp; gy < H + 30; gy += sp) for (let gx = -sp; gx < W + sp; gx += sp) {
    const X = gx + Math.floor(rnd(gx, gy, 71) * sp), Y = gy + Math.floor(rnd(gx, gy, 72) * sp);
    if (X < 0 || X >= W) continue;
    const inside = Y < H, i = Y * W + X;
    if (inside && (K[i] !== 0 || blocked[i])) continue;
    const dens = vnoise(X, Y, 38, 73 + seed), r = rnd(X, Y, 74), h = hash2(X, Y, 75);
    const list = dens < (mine ? 0.4 : 0.3) ? MIX.open : MIX.dense;
    let kind = null; for (const [kk, p] of list) if (r < p) { kind = kk; break; }
    if (!kind) continue;
    // närmast banan en glänta: bara småsaker, så att räcket och ruggen syns
    if (inside && dDry[i] < RWZ + 13 && (kind === 'pine' || kind === 'oak' || kind === 'birch' || kind === 'autumn')) { if (rnd(X, Y, 77) < 0.6) continue; kind = 'bush'; }
    const far = inside ? Math.min(1, (dDry[i] - RWZ) / 60) : 1;
    let sz = Math.max(0, Math.min(5, Math.floor(rnd(X, Y, 76) * 2.8 + dens * 2.6 + far * 2.2 - 0.4)));
    for (let tries = 0; tries < 6 && kind; tries++) {
      const cap = kind === 'pine' ? 5 : kind === 'rock' || kind === 'bush' || kind === 'birch' || kind === 'oak' || kind === 'pillar' ? 2 : 0;
      const s = mk[kind](Math.min(sz, cap), h);
      if (fits(s, X, Y)) { objs.push({ s, x: X, y: Y, flip: !!(h & 16), sh: kind !== 'flowers' && kind !== 'shrooms' }); break; }
      if (sz > 0 && (kind === 'pine' || cap > 0)) sz--; else kind = SMALLER[kind] || null;
    }
  }
  // skuggor först (bara på marken), sedan allt bakifrån och fram
  for (const o of objs) if (o.sh) { const w = o.s.w, hh = o.s.h; shadowEll(B, o.x + 1 + hh * 0.12, o.y - 1, Math.max(3, w * 0.42 + hh * 0.08), Math.max(1.6, w * 0.16), 0.68); }
  objs.sort((a, b) => a.y - b.y || a.x - b.x);
  const deep = th.floor[0], far = (dd) => (dd > 74 * z ? 0.42 : dd > 52 * z ? 0.3 : dd > 32 * z ? 0.16 : 0);
  for (let i = 0; i < NP; i++) if (K[i] === 0) { const a = far(dDry[i] - RWZ); if (a) d[i] = mixc(d[i], deep, a); }
  for (const o of objs) place(B, dim(o), o.x, o.y, o.flip);
  function dim(o) {   // en tonad kopia per djupsteg, delas mellan alla likadana träd
    const Y = Math.min(H - 1, Math.max(0, o.y)), X = Math.min(W - 1, Math.max(0, o.x)), a = K[Y * W + X] === 0 ? far(dDry[Y * W + X] - RWZ) : 0;
    if (!a) return o.s;
    const D = (o.s.dim ||= {}), k = area + a; if (D[k]) return D[k];
    const n = new Uint32Array(o.s.d.length); for (let i = 0; i < n.length; i++) if (o.s.d[i]) n[i] = mixc(o.s.d[i], deep, a);
    return (D[k] = { ...o.s, d: n });
  }
  // lyktorna lyser upp marken
  for (const l of lanterns) {
    const lx = MX + l.x, ly = MY + l.y + 9, warm = hexc('#ffd27a');
    for (let y = -18; y <= 18; y++) for (let x = -18; x <= 18; x++) {
      const t = Math.hypot(x, y * 1.25) / 18; if (t >= 1) continue;
      const X = lx + x, Y = ly + y, a = t < 0.36 ? 0.3 : t < 0.66 ? 0.17 : 0.08;
      if (a > 0 && X >= 0 && Y >= 0 && X < W && Y < H) d[Y * W + X] = mixc(d[Y * W + X], warm, a);
    }
  }
  if (mine) {   // gruvan: mörkare ju längre från banan
    for (let i = 0; i < NP; i++) { const dd = dDry[i]; if (dd > 30 * z && K[i] === 0) d[i] = mulc(d[i], Math.max(0.62, 1 - (dd - 30 * z) / 300)); }
  }
  g.putImageData(img, 0, 0);

  // det rörliga behöver några listor
  const water = [], slopes = [];
  for (let ty = tMinY; ty <= tMaxY; ty++) for (let tx = tMinX; tx <= tMaxX; tx++) {
    const ch = at(tx, ty);
    if (ch === 'w' || ext.has(tx + ',' + ty)) water.push({ x: tx * TILE, y: ty * TILE, h: hash2(tx, ty, 9) });
    if (SLOPES[ch] && ((tx + ty) & 1) === 0) slopes.push({ x: tx * TILE + 4, y: ty * TILE + 4, s: SLOPES[ch], p: (tx * 0.37 + ty * 0.21) % 1 });
    if (stepDir(ch) && ((tx + ty) & 1) === 0) slopes.push({ x: tx * TILE + 4, y: ty * TILE + 4, s: stepDir(ch), p: (tx * 0.37 + ty * 0.21) % 1, st: 1 });
  }
  C._art = { area, z, box: FR, water, slopes, lanterns, ms: Math.round((typeof performance !== 'undefined' ? performance.now() : 0) - t0) };
  return { canvas: cv, ox: MX, oy: MY };
}

// ---------- det rörliga ----------
// mossgubbarna står på skogsrutor nära hålet
export function spectators(C) {
  const out = [], cx = Math.floor(C.cup.x / TILE), cy = Math.floor(C.cup.y / TILE);
  for (let r = 1; r <= 5 && out.length < 2; r++) for (let dy = -r; dy <= r && out.length < 2; dy++) for (let dx = -r; dx <= r && out.length < 2; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = cx + dx, y = cy + dy;
    if (C.at(x, y) !== '#' || C.at(x, y - 1) !== '#') continue;
    if (!PLAY(C.at(x, y + 1)) && !PLAY(C.at(x + 1, y)) && !PLAY(C.at(x - 1, y))) continue;
    if (out.some((o) => Math.abs(o.tx - x) < 2 && Math.abs(o.ty - y) < 2)) continue;
    out.push({ tx: x, ty: y, x: x * TILE + 4, y: y * TILE + 2, flip: dx > 0 });
  }
  return out;
}
const CAN = new Map();
const can = (key, make) => { let c = CAN.get(key); if (!c && typeof document !== 'undefined') { const s = make(); c = { k: N.toCanvas(s), ax: s.ax, ay: s.ay }; CAN.set(key, c); } return c; };
const SPIN = tones(['#2e170a', '#5a3219', '#7c4824', '#a8662f', '#c98a4c', '#e8bb80']).map(N.css);
const DARK = 'rgba(8,16,10,0.32)';
// ---------- väder ovanpå bollen: dimbankar (Dimkärret) och vindstrimmor (Grantoppen) ----------
const FOGC = new Map();
function fogImg(r, z) {
  const key = r + ':' + z; if (FOGC.has(key)) return FOGC.get(key);
  if (typeof document === 'undefined') return null;
  const R = Math.round(r * TILE * z), S2 = R * 2 + 1, cv = document.createElement('canvas'); cv.width = S2; cv.height = S2;
  const g = cv.getContext('2d');
  // en molnbank av runda klungor: mjuk ytterkant, tät mitt och ljus ovansida, i tre plana toner
  const P = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3, k = 0.6 + (hash2(i, r, 5) % 5) * 0.04; P.push([Math.cos(a) * k * 0.92, Math.sin(a) * k * 0.62, 0.3 + (hash2(i, r, 6) % 4) * 0.03]); } P.push([0, 0, 0.62]);
  const inn = (nx, ny, g2) => P.some(([px, py, pr]) => Math.hypot(nx - px, (ny - py) * 1.15) < pr - g2);
  for (let y = 0; y < S2; y++) for (let x = 0; x < S2; x++) {
    const nx = (x - R) / R, ny = (y - R) / R;
    if (!inn(nx, ny, 0)) continue;
    const core = inn(nx, ny, 0.1), lit = core && !inn(nx, ny - 0.09, 0.1);
    g.fillStyle = lit ? 'rgba(250,253,244,0.95)' : core ? 'rgba(222,234,226,0.86)' : 'rgba(206,222,216,0.45)'; g.fillRect(x, y, 1, 1);
  }
  FOGC.set(key, cv); return cv;
}
// b = bollen (dimman tunnas ut när bollen kommer nära), W/H = skärmytan
export function drawWeather(c, C, ox, oy, z, t, b, W, H) {
  if (C.fog) C.fog.forEach(([fx, fy, r], i) => {
    const im = fogImg(r, z); if (!im) return;
    const cx = (fx + 0.5) * TILE, cy = (fy + 0.5) * TILE, R = r * TILE, d = b ? Math.hypot(b.x - cx, b.y - cy) : 1e9;
    const near = Math.max(0, Math.min(1, (d - R * 0.3) / (R * 0.9)));
    c.globalAlpha = 0.2 + 0.52 * near;
    c.drawImage(im, Math.round(ox + cx * z - im.width / 2 + Math.sin(t * 0.25 + i * 1.7) * 3 * z), Math.round(oy + cy * z - im.height / 2 + Math.cos(t * 0.2 + i) * 1.5 * z));
    c.globalAlpha = 1;
  });
  if (C.wind) {
    const ca = Math.cos(C.wind.a), sa = Math.sin(C.wind.a), sp = 40 + C.wind.s * 1.5;
    for (let i = 0; i < 18; i++) {
      const h = hash2(i, 7, 3), ph = (t * 0.45 + (h % 1000) / 1000) % 1; if (ph > 0.75) continue;
      const f = t * sp * (1 + (i % 3) * 0.25), wrap = (v, m) => ((v % m) + m) % m;
      const x = Math.round(wrap((h >>> 3) % W + ca * f, W)), y = Math.round(wrap((h >>> 6) % H + sa * f, H));
      const len = (3 + (h % 4)) * z;
      c.globalAlpha = ph < 0.15 ? ph / 0.15 * 0.55 : ph > 0.6 ? (0.75 - ph) / 0.15 * 0.55 : 0.55;
      for (let j = 0; j < len; j++) rect(c, x + ca * j, y + sa * j, 1, 1, '#f6f8e6');
      c.globalAlpha = 1;
    }
  }
}
export function drawLive(c, C, ox, oy, t, simT, st) {
  const A = C._art || { water: [], slopes: [], lanterns: [] }, z = A.z || 1;
  // vattnet glittrar och krusar sig
  for (const w of A.water) {
    const X = ox + w.x * z, Y = oy + w.y * z, h = w.h;
    if (X < -8 * z || Y < -8 * z || X > 600 || Y > 1000) continue;
    for (let n = 0; n < z; n++) {   // zoom 2: två glimtar per ruta
      const hh = n ? hash2(h, 7, 5) : h;
      const p = (t * 0.5 + ((hh & 1023) / 1023) * 3) % 3;
      if (p < 0.5) {
        const gx = X + z + ((hh >> 10) % (6 * z)), gy = Y + 3 * z + ((hh >> 13) % (4 * z));
        rect(c, gx, gy, 1, 1, PAL.white);
        if (p > 0.12 && p < 0.38) { rect(c, gx - 1, gy, 1, 1, PAL.wa0); rect(c, gx + 1, gy, 1, 1, PAL.wa0); rect(c, gx, gy - 1, 1, 1, PAL.wa0); rect(c, gx, gy + 1, 1, 1, PAL.wa0); }
      }
    }
    if ((h >> 16) % 3 === 0) { const k = (t * 0.3 + (h & 255) / 255) % 1; rect(c, X + Math.floor(k * 7 * z), Y + 4 * z + ((h >> 20) & 2) * z, (2 + ((h >> 22) & 1)) * z, 1, 'rgba(214,241,238,0.45)'); }
  }
  // backarna: chevroner som glider åt backens håll
  for (const s of A.slopes) {
    const ph = (t * 0.75 + s.p) % 1; if (ph > 0.8) continue;
    const off = Math.round(ph * 6 * z) - 3 * z, [sx, sy] = s.s, cx = ox + s.x * z + sx * off, cy = oy + s.y * z + sy * off, px = -sy, py = sx;
    const pts = [];
    for (let k = 0; k <= 2 * z; k++) { pts.push([sx * (z - k) + px * k, sy * (z - k) + py * k]); if (k) pts.push([sx * (z - k) - px * k, sy * (z - k) - py * k]); }
    for (const [x, y] of pts) rect(c, cx + x, cy + y + 1, 1, 1, DARK);
    for (const [x, y] of pts) rect(c, cx + x, cy + y, 1, 1, s.st ? '#ffe9a8' : '#e8f6c0');
  }
  // svampar (trycks ihop när bollen studsar)
  const m0 = can('mush0z' + z, () => N.mushroomBumper(false, z)), m1 = can('mush1z' + z, () => N.mushroomBumper(true, z));
  for (const ci of C.circles) if (ci.mat === 'mush') {
    const sq = st?.squish?.get(ci) || 0, im = sq - t > 0 ? m1 : m0;
    if (im) c.drawImage(im.k, Math.round(ox + ci.x * z - im.ax), Math.round(oy + (ci.y + 4) * z - im.ay));
  }
  // snurrstockar: en stock som vrids runt en järnnav, med skugga
  for (const s of C.spins) {
    const a = spinAngle(s, simT), ca = Math.cos(a), sa = Math.sin(a), hl = (s.len / 2) * z, R0 = Math.ceil(hl) + 3 * z, vw = 2.3 * z;
    const X0 = Math.round(ox + s.x * z), Y0 = Math.round(oy + s.y * z), lit = Math.sign(-sa * -0.6 + ca * -0.8) || 1;
    c.fillStyle = DARK;
    for (let y = -R0; y <= R0 + 3 * z; y++) for (let x = -R0; x <= R0 + 3 * z; x++) {
      const u = (x - 2 * z) * ca + (y - 3 * z) * sa, v = -(x - 2 * z) * sa + (y - 3 * z) * ca;
      if (Math.abs(u) <= hl && Math.abs(v) <= 2 * z) c.fillRect(X0 + x, Y0 + y, 1, 1);
    }
    for (let y = -R0; y <= R0; y++) for (let x = -R0; x <= R0; x++) {
      const u = (x + 0.5) * ca + (y + 0.5) * sa, v = -(x + 0.5) * sa + (y + 0.5) * ca;
      if (Math.abs(u) > hl || Math.abs(v) > vw) continue;
      let k;
      if (z === 1 ? Math.abs(v) > 1.6 || Math.abs(u) > hl - 0.8 : Math.abs(v) > vw - 1 || Math.abs(u) > hl - 1) k = 0;
      else if (Math.abs(u) > hl - 2.6 * z) k = z > 1 && Math.abs(u) > hl - 2.6 * z + 1.2 && Math.abs(v) < 1.2 ? 4 : 5;
      else { k = 3 + Math.round((v / (2 * z)) * lit * 1.4); if (hash2(Math.floor((u + 40 * z) / (3 * z)), z > 1 ? Math.round(v) : 0, 7) % 3 === 0) k = Math.max(1, k - 1); }
      c.fillStyle = SPIN[Math.max(0, Math.min(5, k))]; c.fillRect(X0 + x, Y0 + y, 1, 1);
    }
    if (z === 1) { rect(c, X0 - 2, Y0 - 2, 4, 4, PAL.st4); rect(c, X0 - 1, Y0 - 1, 2, 2, PAL.st2); rect(c, X0 - 1, Y0 - 1, 1, 1, PAL.st0); }
    else { rect(c, X0 - 3, Y0 - 4, 6, 8, PAL.st4); rect(c, X0 - 4, Y0 - 3, 8, 6, PAL.st4); rect(c, X0 - 3, Y0 - 3, 6, 6, PAL.st2); rect(c, X0 - 2, Y0 - 2, 2, 2, PAL.st0); rect(c, X0 + 1, Y0 + 1, 2, 2, PAL.st4); }
  }
  // rullstenar
  const bs = can('slide' + (A.area === 'mine' ? 'm' : '') + 'z' + z, () => N.rock(14 * z, 11 * z, 5, A.area === 'mine' ? N.TONES.mrock : N.TONES.rock, A.area !== 'mine'));
  for (const s of C.slides) {
    const p = slidePos(s, simT), X = Math.round(ox + p.x * z), Y = Math.round(oy + p.y * z);
    rect(c, X - 5 * z, Y + 3 * z, 13 * z, 3 * z, DARK); rect(c, X - 3 * z, Y + 6 * z, 9 * z, z, DARK);
    if (bs) c.drawImage(bs.k, X - bs.ax, Y + 5 * z - bs.ay);
  }
  // portalerna: ljuset virvlar i mitten
  for (const p of C.portals || []) {
    const X = Math.round(ox + p.x * z), Y = Math.round(oy + p.y * z), col = p.ch === 'P' || p.ch === 'Q' ? '#7fe8d8' : '#d0a8f0';
    glow(c, X, Y, 6 * z, col, 0.8 + Math.sin(t * 3 + p.x) * 0.2);
    for (let k = 0; k < 3; k++) { const a = t * 2.4 + (k * Math.PI * 2) / 3 + (p.ch === 'Q' || p.ch === 'Y' ? Math.PI : 0), r = (2 + ((t * 1.5 + k) % 1) * 2.4) * z; rect(c, Math.round(X + Math.cos(a) * r), Math.round(Y + Math.sin(a) * r), 1, 1, col); }
    rect(c, X, Y, 1, 1, '#ffffff');
  }
  // lyktorna flämtar (lyktorna står i px från banans hörn)
  A.lanterns.forEach((l, i) => glow(c, ox + l.x, oy + l.y, 10 + Math.round(Math.sin(t * 3 + i) * 1.5), '#ffd27a', 0.9 + Math.sin(t * 7.3 + i * 2) * 0.25));
  // fjärilar på ängen, trollsländor vid bäcken
  const FR = A.box && z > 1 ? A.box : { x0: 0, y0: 0, x1: C.w, y1: C.h };
  const fx0 = ox + FR.x0 * z - 18, fy0 = oy + FR.y0 * z - 10, fw = (FR.x1 - FR.x0) * z + 36, fh = (FR.y1 - FR.y0) * z + 20;
  if (A.area !== 'mine') for (let i = 0; i < 3; i++) {
    const x = fx0 + ((Math.sin(t * 0.17 + i * 2.1) + Math.sin(t * 0.41 + i)) / 4 + 0.5) * fw;
    const y = fy0 + ((Math.sin(t * 0.13 + i * 1.3) + Math.sin(t * 0.37 + i * 3)) / 4 + 0.5) * fh + Math.sin(t * 6 + i) * 1.5;
    if (A.area === 'brook') { rect(c, x, y, 4, 1, i % 2 ? '#4fb8d8' : '#7fd0a0'); rect(c, x + 1, y - 1, 1, 1, '#d6f1ee'); rect(c, x + 2, y - 1, 1, 1, '#d6f1ee'); }
    else { const up = Math.sin(t * 14 + i * 2) > 0, col = ['#f4f1e0', '#f2d34b', '#e88aa8'][i]; rect(c, x, y + 1, 1, 1, DARK); rect(c, x - 1, y - (up ? 1 : 0), 1, 1, col); rect(c, x + 1, y - (up ? 1 : 0), 1, 1, col); rect(c, x, y, 1, 1, '#3a2a1a'); }
  }
  // flaggan: skuggad stång, duken vajar (dras upp när bollen sänks)
  const X = Math.round(ox + C.cup.x * z), Y = Math.round(oy + C.cup.y * z);
  const F = z === 1 ? { ph: 19, n: 10, hgt: 6, amp: 1.2, lift: 10 } : { ph: 34, n: 17, hgt: 10, amp: 2, lift: 16 };
  const lift = st?.flagUp ? Math.round(Math.min(1, (t - st.flagUp) * 2) * F.lift) : 0, top = Y - F.ph - lift, bot = Y - 1;
  if (!lift) {
    if (z === 1) { for (let i = 1; i <= 9; i++) rect(c, X + i, Y - 1 + Math.ceil(i * 0.45), 1, 1, DARK); rect(c, X + 8, Y + 3, 5, 2, DARK); }
    else { for (let i = 1; i <= 16; i++) rect(c, X + i, bot + Math.ceil(i * 0.45), 1, 1, DARK); rect(c, X + 14, bot + 6, 9, 3, DARK); }
  }
  rect(c, X, top, 1, bot - top, PAL.cr0); rect(c, X + 1, top, 1, bot - top, PAL.cr4);
  if (z === 1) { rect(c, X, top - 1, 2, 1, PAL.au2); rect(c, X, top - 2, 2, 1, PAL.au1); }
  else { rect(c, X - 1, top - 3, 4, 3, PAL.au2); rect(c, X, top - 4, 2, 1, PAL.au1); rect(c, X - 1, top - 3, 2, 2, PAL.au1); rect(c, X - 1, top - 3, 1, 1, PAL.au0); }
  for (let i = 0; i < F.n; i++) {
    const ph = t * 4.2 - i * (z === 1 ? 0.65 : 0.38), yo = Math.round(Math.sin(ph) * (i / (F.n - 1)) * F.amp), sl = Math.cos(ph), hgt = F.hgt;
    const col = sl > 0.4 ? '#fff0a0' : sl < -0.4 ? '#d9a32a' : '#f2d34b';
    rect(c, X + 2 + i, top + 1 + yo, 1, hgt, col);
    rect(c, X + 2 + i, top + yo, 1, 1, PAL.au3); rect(c, X + 2 + i, top + 1 + yo + hgt, 1, 1, PAL.au3);
    if (i === F.n - 1) rect(c, X + 3 + i, top + 1 + yo, 1, hgt, PAL.au3);
    if (z === 1) { if (i === 4 || i === 5) rect(c, X + 2 + i, top + 3 + yo, 1, 2, i === 4 ? PAL.wd1 : PAL.wd2); }
    else {   // en liten gran på duken
      const e = [[5, 7, 1], [6, 5, 3], [7, 3, 5], [8, 1, 7], [9, 3, 5], [10, 5, 3], [11, 7, 1]].find((r) => r[0] === i);
      if (e) { rect(c, X + 2 + i, top + yo + e[1], 1, e[2], i < 8 ? '#4f8a3c' : '#2f5a2a'); if (i === 8) rect(c, X + 2 + i, top + yo + 8, 1, 2, PAL.wd2); }
    }
  }
}
export function drawSpectators(c, list, ox, oy, t, cheer) {
  const a = SPR.mossa(), b = SPR.mossaHopp();
  for (const [i, s] of list.entries()) {
    const hop = cheer && Math.floor((t * 6 + i) % 2) === 0;
    const bob = cheer ? (hop ? -3 : 0) : (Math.floor(t * 1.5 + i) % 4 === 0 ? -1 : 0);
    rect(c, ox + s.x - 5, oy + s.y + 6, 10, 2, PAL.shadow);
    draw(c, hop ? b : a, ox + s.x - 8, oy + s.y - 8 + bob, s.flip);
  }
}
export { glow };
