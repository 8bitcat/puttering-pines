// Ritar en bana: det fasta (mark, kanter, hinder) en gång till en egen canvas, det rörliga (vatten, backarnas pilar,
// snurrstockar, flaggan, mossgubbarna) varje bildruta. Allt i 1:1 pixlar, banans koordinater = px.
import { PAL, rect, hash2, dither, SPR, draw, glow } from './gfx.js';
import { TILE, spinAngle, slidePos } from './golf.js';

const PLAY = (ch) => ch != null && !'#RL'.includes(ch) && !'ABCD'.includes(ch);
const isWater = (ch) => ch === 'w';
const MARGIN = 40;   // skog runt banan (syns när skärmen är bredare än banan)

export function bake(C) {
  // skogen räcker till hela skärmen även när banan är kort (iPhone hög, iPad bred), i hela rutor
  const M = Math.max(MARGIN, Math.ceil(Math.max((760 - C.h) / 2, (460 - C.w) / 2) / TILE) * TILE);
  const W = C.w + M * 2, H = C.h + M * 2;
  const k = document.createElement('canvas'); k.width = W; k.height = H;
  const g = k.getContext('2d');
  const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const at = (x, y) => C.at(x, y);
  // skogsbotten överallt (ImageData: en halv miljon punkter går fort så)
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const F = [rgb(PAL.for1), rgb(PAL.for2), rgb(PAL.for0), rgb(PAL.for3)];
  const id = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const h = hash2(x, y, 3), f = F[h % 9 === 0 ? 1 : h % 37 === 0 ? 2 : h % 53 === 0 ? 3 : 0], i = (y * W + x) * 4;
    id.data[i] = f[0]; id.data[i + 1] = f[1]; id.data[i + 2] = f[2]; id.data[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  const O = M;
  // marken ruta för ruta
  for (let ty = 0; ty < C.rows; ty++) for (let tx = 0; tx < C.cols; tx++) {
    const ch = at(tx, ty), X = O + tx * TILE, Y = O + ty * TILE;
    if (ch === '#') continue;
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const gx = X + x, gy = Y + y, h = hash2(gx, gy, 1);
      // sneda hörn: den solida halvan förblir skog
      if (ch === 'A' && x + y < TILE - 1) continue;
      if (ch === 'B' && x - y > 0) continue;
      if (ch === 'C' && y - x > 0) continue;
      if (ch === 'D' && x + y > TILE - 1) continue;
      let col;
      if (ch === 's') col = h % 7 === 0 ? PAL.sa2 : h % 5 === 0 ? PAL.sa0 : PAL.sa1;
      else if (ch === 'w') col = PAL.wa2;
      else if (ch === 'R') col = null;
      else if (ch === 'L') col = null;
      else {
        // klippt gräs i breda ränder, lite ljusare toppar
        const stripe = Math.floor((gy - O) / 16) % 2 === 0;
        col = stripe ? PAL.gr1 : PAL.gr2;
        if (h % 23 === 0) col = PAL.gr3; else if (h % 29 === 0) col = PAL.gr0;
      }
      if (col) px(gx, gy, col);
    }
    // vattnets strand: mörk kant mot land
    if (ch === 'w') {
      for (const [dx, dy, s] of [[0, -1, 't'], [0, 1, 'b'], [-1, 0, 'l'], [1, 0, 'r']]) {
        const n = at(tx + dx, ty + dy);
        if (isWater(n) || n === '=') continue;
        for (let i = 0; i < TILE; i++) {
          const [x, y] = s === 't' ? [i, 0] : s === 'b' ? [i, TILE - 1] : s === 'l' ? [0, i] : [TILE - 1, i];
          px(X + x, Y + y, PAL.wa4);
          const [x2, y2] = s === 't' ? [i, 1] : s === 'b' ? [i, TILE - 2] : s === 'l' ? [1, i] : [TILE - 2, i];
          px(X + x2, Y + y2, PAL.wa3);
        }
      }
    }
    // sandens kant
    if (ch === 's') for (const [dx, dy, s] of [[0, -1, 't'], [0, 1, 'b'], [-1, 0, 'l'], [1, 0, 'r']]) {
      const n = at(tx + dx, ty + dy); if (n === 's' || !PLAY(n)) continue;
      for (let i = 0; i < TILE; i++) { const [x, y] = s === 't' ? [i, 0] : s === 'b' ? [i, TILE - 1] : s === 'l' ? [0, i] : [TILE - 1, i]; px(X + x, Y + y, PAL.sa3); }
    }
    // bron: plankor tvärs över gångriktningen
    if (ch === '=') {
      const horiz = isWater(at(tx, ty - 1)) || isWater(at(tx, ty + 1)) ? true : !(isWater(at(tx - 1, ty)) || isWater(at(tx + 1, ty)));
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const along = horiz ? x : y, across = horiz ? y : x;
        let col = PAL.wd1;
        if (along % 4 === 3) col = PAL.wd3; else if (along % 4 === 0) col = PAL.wd0;
        if (hash2(X + x, Y + y, 4) % 17 === 0) col = PAL.wd2;
        px(X + x, Y + y, col);
        if (across === 0 || across === TILE - 1) { const n = horiz ? at(tx, ty + (across === 0 ? -1 : 1)) : at(tx + (across === 0 ? -1 : 1), ty); if (isWater(n)) px(X + x, Y + y, PAL.wd3); }
      }
    }
    // stenmur
    if (ch === 'R') {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const row = Math.floor((Y + y) / 4), off = row % 2 ? 2 : 0, bx = (X + x + off) % 6;
        let col = PAL.st1;
        if ((Y + y) % 4 === 3 || bx === 5) col = PAL.st3;
        else if ((Y + y) % 4 === 0 || bx === 0) col = PAL.st0;
        else if (hash2(X + x, Y + y, 8) % 11 === 0) col = PAL.st2;
        px(X + x, Y + y, col);
      }
    }
    // stockhög (L som inte är en ihålig stam)
    if (ch === 'L') {
      const vert = at(tx, ty - 1) === 'L' || at(tx, ty + 1) === 'L' || '1234'.includes(at(tx, ty - 1)) || '1234'.includes(at(tx, ty + 1));
      const horz = at(tx - 1, ty) === 'L' || at(tx + 1, ty) === 'L' || '1234'.includes(at(tx - 1, ty)) || '1234'.includes(at(tx + 1, ty));
      const v = vert && !horz;
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const a = v ? x : y, b = v ? y : x;
        let col = a === 0 || a === TILE - 1 ? PAL.wd4 : a === 1 ? PAL.wd0 : a === TILE - 2 ? PAL.wd3 : PAL.wd2;
        if (col === PAL.wd2 && (hash2(X + x, Y + y, 6) % 5 === 0 || (b + a * 3) % 7 === 0)) col = PAL.wd3;
        px(X + x, Y + y, col);
      }
    }
  }
  // stockräcken längs skogskanten och stenkanter
  for (const s of C.segs) {
    const x1 = O + s.x1, y1 = O + s.y1, x2 = O + s.x2, y2 = O + s.y2;
    if (s.mat === 'stone') continue;
    const len = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
    // normalen in mot banan: mitten av kanten ± ett steg, åt det håll där banan är
    const mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2;
    let nx = -(s.y2 - s.y1), ny = s.x2 - s.x1; const nl = Math.hypot(nx, ny); nx /= nl; ny /= nl;
    if (!PLAY(C.at(Math.floor((mx + nx * 2) / TILE), Math.floor((my + ny * 2) / TILE)))) { nx = -nx; ny = -ny; }
    for (let i = 0; i <= len; i++) {
      const fx = x1 + ((x2 - x1) * i) / len, fy = y1 + ((y2 - y1) * i) / len;
      // tre px stock ut i skogen, en px skugga in på gräset
      const cols = [PAL.wd0, PAL.wd1, PAL.wd2, PAL.wd4];
      for (let d = 0; d < 4; d++) {
        const qx = Math.round(fx - nx * (d + (nx > 0 || ny > 0 ? 1 : 0))), qy = Math.round(fy - ny * (d + (nx > 0 || ny > 0 ? 1 : 0)));
        let col = cols[d];
        if (d === 1 && (i % 11 === 5 || hash2(qx, qy, 2) % 9 === 0)) col = PAL.wd2;
        px(qx, qy, col);
      }
      const sx = Math.round(fx + nx * (nx > 0 || ny > 0 ? 0 : 1) - (nx < 0 || ny < 0 ? 0 : 0)), sy = Math.round(fy + ny * (nx > 0 || ny > 0 ? 0 : 1));
      if (i % 2 === 0) px(sx, sy, PAL.gr0);
    }
  }
  // stenkanter: ljus överkant, mörk underkant
  for (const s of C.segs) {
    if (s.mat !== 'stone') continue;
    const x1 = O + s.x1, y1 = O + s.y1, x2 = O + s.x2, y2 = O + s.y2, len = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
    for (let i = 0; i < len; i++) { const fx = Math.round(x1 + ((x2 - x1) * i) / len), fy = Math.round(y1 + ((y2 - y1) * i) / len); px(fx - (x1 === x2 && C.at(Math.floor((s.x1 - 1) / TILE), Math.floor((s.y1 + i) / TILE)) === 'R' ? 1 : 0), fy - (y1 === y2 && C.at(Math.floor((s.x1 + i) / TILE), Math.floor((s.y1 - 1) / TILE)) === 'R' ? 1 : 0), PAL.st4); }
  }
  // utslaget: en liten matta med två markörer
  { const X = O + C.tee.x, Y = O + C.tee.y; rect(g, X - 6, Y - 4, 12, 9, PAL.gr0); rect(g, X - 5, Y - 3, 10, 7, PAL.for4); rect(g, X - 6, Y - 4, 2, 2, PAL.cr1); rect(g, X + 4, Y - 4, 2, 2, PAL.cr1); }
  // hålet
  { const X = O + C.cup.x, Y = O + C.cup.y; rect(g, X - 3, Y - 4, 6, 8, PAL.gr0); rect(g, X - 4, Y - 3, 8, 6, PAL.gr0); rect(g, X - 2, Y - 3, 4, 6, PAL.for0); rect(g, X - 3, Y - 2, 6, 4, PAL.for0); rect(g, X - 2, Y - 3, 4, 1, PAL.st4); }
  // granar, stenar, svampar och mynningar
  for (let ty = 0; ty < C.rows; ty++) for (let tx = 0; tx < C.cols; tx++) {
    const ch = at(tx, ty), X = O + tx * TILE + 4, Y = O + ty * TILE + 4;
    if (ch === 'o') boulder(g, X, Y, hash2(tx, ty, 1));
    if ('1234'.includes(ch)) mouth(g, X, Y, C.mouths[ch]);
  }
  // skogen runt banan: granar på skogsrutor som inte gränsar till banan
  const trees = [];
  const MT = M / TILE + 1;
  for (let ty = -MT; ty < C.rows + MT; ty++) for (let tx = -MT; tx < C.cols + MT; tx++) {
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1 && ok; dx++) if (C.at(tx + dx, ty + dy) !== '#' || (tx + dx >= 0 && ty + dy >= 0 && tx + dx < C.cols && ty + dy < C.rows && C.at(tx + dx, ty + dy) !== '#')) ok = C.at(tx + dx, ty + dy) === '#';
    if (!ok) continue;
    const h = hash2(tx, ty, 77);
    if (h % 3 !== 0) continue;
    trees.push([O + tx * TILE + (h >> 4) % 6 - 3, O + ty * TILE + (h >> 8) % 6 - 3, h]);
  }
  trees.sort((a, b) => a[1] - b[1]);
  const gran = SPR.gran();
  for (const [x, y, h] of trees) { if (h % 5 === 0) fern(g, x + 4, y + 8); else if (gran) draw(g, gran, x - 4, y - 8, h % 2 === 0); }
  return { canvas: k, ox: M, oy: M };
}
function boulder(g, x, y, h) {
  const rows = ['..kkkkk...', '.kSssssk..', 'kSsssssSk.', 'kssSsssSk.', 'kssssssSSk', 'kSsssSSSSk', '.kSSSSSSk.', '..kkkkkk..'];
  const P = { k: PAL.st4, s: PAL.st1, S: PAL.st2 };
  g.fillStyle = PAL.shadow; g.fillRect(x - 4, y + 2, 9, 3);
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (P[r[i]]) { g.fillStyle = P[r[i]]; g.fillRect(x - 5 + i, y - 4 + j, 1, 1); } });
  g.fillStyle = PAL.st0; g.fillRect(x - 2, y - 2, 2, 1);
  if (h % 2) { g.fillStyle = PAL.gr2; g.fillRect(x - 3, y - 4, 3, 1); g.fillRect(x - 4, y - 3, 1, 1); }
}
function mouth(g, x, y, m) {
  // ihålig stamände: ring av trä runt ett mörkt hål
  g.fillStyle = PAL.wd4; g.fillRect(x - 4, y - 3, 8, 6); g.fillRect(x - 3, y - 4, 6, 8);
  g.fillStyle = PAL.wd0; g.fillRect(x - 3, y - 3, 6, 6);
  g.fillStyle = PAL.wd2; g.fillRect(x - 2, y - 3, 4, 6); g.fillRect(x - 3, y - 2, 6, 4);
  g.fillStyle = PAL.for0; g.fillRect(x - 2, y - 2, 4, 4);
  g.fillStyle = PAL.wd4; g.fillRect(x - 1, y - 1, 2, 2);
}
function fern(g, x, y) {
  const P = [PAL.for3, PAL.for4];
  for (let i = 0; i < 5; i++) { g.fillStyle = P[i % 2]; g.fillRect(x - i, y - i, 1, 1); g.fillRect(x + i, y - i, 1, 1); g.fillRect(x, y - i, 1, 1); }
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
export function drawLive(c, C, ox, oy, t, simT, st) {
  // vattnet glittrar
  for (let ty = 0; ty < C.rows; ty++) for (let tx = 0; tx < C.cols; tx++) {
    const ch = C.at(tx, ty);
    if (ch === 'w') {
      const X = ox + tx * TILE, Y = oy + ty * TILE, h = hash2(tx, ty, 9);
      const p = (t * 1.6 + (h % 100) / 100) % 2;
      if (p < 1) { const yy = Y + 2 + (h % 4), xx = X + Math.floor(p * 6); rect(c, xx, yy, 2, 1, PAL.wa1); if (p > 0.4 && p < 0.7) rect(c, xx + 1, yy, 1, 1, PAL.wa0); }
      if ((h >> 5) % 3 === 0) { const q = (t * 0.9 + (h % 50) / 50) % 1; rect(c, X + 1 + ((h >> 8) % 5), Y + 5, 1 + Math.floor(q * 2), 1, PAL.wa3); }
    }
    // backarna: små pilar som glider åt backens håll
    const SL = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] }[ch];
    if (SL) {
      const X = ox + tx * TILE + 4, Y = oy + ty * TILE + 4, ph = ((t * 0.8 + (tx + ty) * 0.13) % 1) * 4 - 2;
      const cx = X + SL[0] * ph, cy = Y + SL[1] * ph, col = PAL.gr0;
      if (SL[0]) { const d = SL[0]; rect(c, cx + d, cy, 1, 1, col); rect(c, cx, cy - 1, 1, 1, col); rect(c, cx, cy + 1, 1, 1, col); rect(c, cx - d, cy - 2, 1, 1, col); rect(c, cx - d, cy + 2, 1, 1, col); }
      else { const d = SL[1]; rect(c, cx, cy + d, 1, 1, col); rect(c, cx - 1, cy, 1, 1, col); rect(c, cx + 1, cy, 1, 1, col); rect(c, cx - 2, cy - d, 1, 1, col); rect(c, cx + 2, cy - d, 1, 1, col); }
    }
  }
  // svampar (trycks ihop när bollen studsar)
  for (const ci of C.circles) if (ci.mat === 'mush') {
    const sq = st?.squish?.get(ci) || 0, k = Math.max(0, sq - t) > 0 ? 1 : 0;
    mushroom(c, ox + ci.x, oy + ci.y, k);
  }
  // granarna på banan (efter vattnet, före bollen)
  const gran = SPR.gran();
  for (const ci of C.circles) if (ci.mat === 'tree') { rect(c, ox + ci.x - 5, oy + ci.y + 1, 11, 3, PAL.shadow); draw(c, gran, ox + ci.x - 8, oy + ci.y - 12); }
  // snurrstockar
  for (const s of C.spins) {
    const a = spinAngle(s, simT), ca = Math.cos(a), sa = Math.sin(a), n = Math.ceil(s.len);
    for (let i = -n / 2; i <= n / 2; i++) {
      const x = ox + s.x + ca * i, y = oy + s.y + sa * i;
      rect(c, x - 1, y + 1, 3, 2, PAL.shadow);
    }
    for (let i = -n / 2; i <= n / 2; i++) {
      const x = ox + s.x + ca * i, y = oy + s.y + sa * i, end = Math.abs(i) > n / 2 - 1.5;
      rect(c, x - 1.5, y - 1.5, 3, 3, end ? PAL.wd0 : PAL.wd2);
      rect(c, x - 0.5, y - 1.5, 1, 1, PAL.wd0);
    }
    rect(c, ox + s.x - 2, oy + s.y - 2, 4, 4, PAL.st3); rect(c, ox + s.x - 1, oy + s.y - 1, 2, 2, PAL.st0);
  }
  for (const s of C.slides) { const p = slidePos(s, simT); boulder(c, Math.round(ox + p.x), Math.round(oy + p.y), 1); }
  // flaggan med kotten (vajar)
  const fl = SPR.flagga();
  if (fl) {
    const X = ox + C.cup.x, Y = oy + C.cup.y;
    if (!st?.flagUp) { rect(c, X - 1, Y - 14, 1, 14, PAL.shadow); draw(c, fl, X - 4, Y - 15 + (Math.floor(t * 3) % 2 ? 0 : 0), Math.floor(t * 2) % 2 === 0); }
    else { const k = Math.min(1, (t - st.flagUp) * 2); draw(c, fl, X - 4, Y - 15 - Math.round(k * 10)); }
  }
}
function mushroom(c, x, y, squish) {
  x = Math.round(x); y = Math.round(y);
  rect(c, x - 4, y + 1, 9, 3, PAL.shadow);
  const h = squish ? 5 : 7, w = squish ? 11 : 9;
  rect(c, x - 1, y - 1, 3, 4, PAL.cr1);
  rect(c, x - Math.floor(w / 2), y - h + 2, w, h - 2, PAL.rd3);
  rect(c, x - Math.floor(w / 2) + 1, y - h + 1, w - 2, h - 2, PAL.rd1);
  rect(c, x - Math.floor(w / 2) + 1, y - h + 1, w - 2, 1, PAL.rd0);
  rect(c, x - 2, y - h + 3, 1, 1, PAL.white); rect(c, x + 2, y - h + 2, 1, 1, PAL.white); rect(c, x, y - 2, 1, 1, PAL.white);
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
