// Banarket: ritar banorna som PNG (enkla färger, inga beroenden) med botens slag inritade, för att granska formerna.
//   node tools/banark.mjs                  alla banor, ett ark per område (shots/banark/<område>.png)
//   node tools/banark.mjs m3 b5            bara de här (ett ark)
//   node tools/banark.mjs --dagens 12      dagens hål för 12 dagar framåt (från i dag)
//   node tools/banark.mjs --utan-bot ...   utan botens slag (snabbare)
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { compile, newBall, runShot, TILE } from '../js/golf.js';
import { solve } from './bot.mjs';

const S = 2; // skala
const COL = {
  '#': [38, 70, 44], '.': [112, 178, 82], S: [150, 200, 120], O: [112, 178, 82], s: [222, 200, 130], w: [60, 120, 200], '=': [150, 105, 60],
  '>': [140, 196, 96], '<': [140, 196, 96], '^': [140, 196, 96], v: [140, 196, 96], R: [120, 120, 130], L: [130, 85, 45],
  T: [112, 178, 82], o: [112, 178, 82], m: [112, 178, 82], 1: [112, 178, 82], 2: [112, 178, 82], 3: [112, 178, 82], 4: [112, 178, 82],
};
const SHOT = [[255, 255, 255], [255, 230, 0], [255, 120, 200], [0, 255, 255], [255, 140, 0]];

function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function draw(hole, withBot) {
  const C = compile(hole);
  const W = 24 * TILE * S, H = 36 * TILE * S, img = Buffer.alloc(W * H * 3, 20);
  const px = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2]; };
  const disk = (cx, cy, r, c) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) px(cx + x, cy + y, c); };
  const line = (x1, y1, x2, y2, c) => { const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1)) + 1; for (let i = 0; i <= n; i++) px(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, c); };
  for (let ty = 0; ty < C.rows; ty++) for (let tx = 0; tx < C.cols; tx++) {
    const ch = C.at(tx, ty);
    for (let y = 0; y < TILE * S; y++) for (let x = 0; x < TILE * S; x++) {
      let c = COL[ch] || [255, 0, 255];
      const u = x / (TILE * S), v = y / (TILE * S);
      if (ch === 'A' && u + v < 1) c = COL['#']; else if (ch === 'B' && u > v) c = COL['#']; else if (ch === 'C' && u < v) c = COL['#']; else if (ch === 'D' && u + v > 1) c = COL['#'];
      else if ('ABCD'.includes(ch)) c = COL['.'];
      if ('><^v'.includes(ch)) { const k = ch === '>' ? u : ch === '<' ? 1 - u : ch === '^' ? 1 - v : v; if (((k * 4) % 1) < 0.25) c = [90, 150, 70]; }
      if ('#RL'.includes(ch) && (x === 0 || y === 0)) c = c.map((q) => q - 10);
      px(tx * TILE * S + x, ty * TILE * S + y, c);
    }
    const cx = (tx + 0.5) * TILE * S, cy = (ty + 0.5) * TILE * S;
    if (ch === 'T') disk(cx, cy, 4.5 * S, [20, 100, 40]);
    if (ch === 'o') disk(cx, cy, 4.5 * S, [150, 150, 150]);
    if (ch === 'm') disk(cx, cy, 4 * S, [220, 40, 40]);
    if ('1234'.includes(ch)) disk(cx, cy, 3.5 * S, [60, 30, 10]);
  }
  disk(C.cup.x * S, C.cup.y * S, 4 * S, [0, 0, 0]);
  disk(C.tee.x * S, C.tee.y * S, 2 * S, [255, 255, 255]);
  for (const t of C.tunnels) { const m = t.a, n = t.b; line(m.x * S, m.y * S, (m.x + m.out[0] * 10) * S, (m.y + m.out[1] * 10) * S, [255, 0, 0]); line(n.x * S, n.y * S, (n.x + n.out[0] * 10) * S, (n.y + n.out[1] * 10) * S, [255, 0, 0]); }
  for (const s of C.spins) { line((s.x - s.len / 2) * S, s.y * S, (s.x + s.len / 2) * S, s.y * S, [90, 50, 20]); disk(s.x * S, s.y * S, 3, [255, 0, 0]); }
  for (const s of C.slides) { line(s.x * S, s.y * S, (s.x + s.dx) * S, (s.y + s.dy) * S, [200, 200, 200]); disk(s.x * S, s.y * S, s.r * S, [100, 100, 110]); }
  let strokes = null;
  if (withBot) {
    const r = solve(hole); strokes = r.strokes;
    if (r.shots) {
      const b = newBall(C);
      r.shots.forEach(([a, p], i) => { const { path } = runShot(C, b, a, p, {}, true); for (let k = 2; k < path.length; k += 2) line(path[k - 2] * S, path[k - 1] * S, path[k] * S, path[k + 1] * S, SHOT[i % SHOT.length]); });
    }
  }
  return { img, W, H, strokes };
}

function sheet(holes, file, withBot) {
  const per = Math.min(holes.length, 5), rowsN = Math.ceil(holes.length / per), gap = 8;
  const cw = 24 * TILE * S, ch = 36 * TILE * S, W = per * cw + (per - 1) * gap, H = rowsN * ch + (rowsN - 1) * gap;
  const out = Buffer.alloc(W * H * 3, 0);
  holes.forEach((h, i) => {
    const { img, strokes } = draw(h, withBot);
    const ox = (i % per) * (cw + gap), oy = Math.floor(i / per) * (ch + gap);
    for (let y = 0; y < ch; y++) img.copy(out, ((oy + y) * W + ox) * 3, y * cw * 3, (y + 1) * cw * 3);
    console.log(`${h.id.padEnd(12)} ${h.name?.[0] ?? ''}  par ${h.par}  ${withBot ? 'bot ' + (strokes ?? 'KLARAR INTE') : ''}  rader ${h.map.length}`);
  });
  writeFileSync(file, png(W, H, out));
  console.log('→', file);
}

const args = process.argv.slice(2);
const withBot = !args.includes('--utan-bot');
const rest = args.filter((a) => a !== '--utan-bot');
mkdirSync('shots/banark', { recursive: true });
if (rest[0] === '--dagens') {
  const { dailyHole } = await import('../js/daily.js');
  const n = +rest[1] || 10, d0 = rest[2] ? new Date(rest[2]) : new Date();
  const list = Array.from({ length: n }, (_, i) => { const d = new Date(d0); d.setDate(d.getDate() + i); return dailyHole(d.toISOString().slice(0, 10)); });
  for (let i = 0; i < list.length; i += 10) sheet(list.slice(i, i + 10), `shots/banark/dagens-${i / 10 + 1}.png`, withBot);
} else {
  const { HOLES } = await import('../js/holes.js');
  if (rest.length) sheet(HOLES.filter((h) => rest.includes(h.id)), 'shots/banark/urval.png', withBot);
  else for (const a of [...new Set(HOLES.map((h) => h.area))]) sheet(HOLES.filter((h) => h.area === a), `shots/banark/${a}.png`, withBot);
}
