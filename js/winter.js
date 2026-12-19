// Vinterparken (24 dec–6 jan): dagens hål ligger i snö. Banans bakade bild färgas om (grönt → snö och frostgran,
// sand → blå is), isen är hal (golf.js: C.ice), det snöar och snölyktor står vid banans hörn. Ren färgomläggning
// i spelets egen ramp-stil: varje ton byts mot en ton ur en fast ramp, inga övertoningar.
export const WINTER = { from: '12-24', to: '01-06' };
export function isWinter(dateStr) {
  const md = String(dateStr || '').slice(5);
  return md >= WINTER.from || md <= WINTER.to;
}

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const SNOW = ['#7d8fa6', '#9fb2c6', '#c2d1df', '#dfe8f0', '#f4f8fb'].map(hex);   // ljuset uppifrån vänster: ljusast överst
const FROST = ['#16302b', '#1f3d36', '#2b4f45', '#3d6558', '#56806f'].map(hex);   // granar och skogsbotten med frost
const ICE = ['#5f9cc0', '#83bcd8', '#a9d8ec', '#d2f0fa', '#f2fcff'].map(hex);
const pick = (ramp, l) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(l * ramp.length)))];

// färgar om en bakad bana på plats (canvas från course.js bake)
export function winterize(canvas) {
  const c = canvas.getContext('2d'), { width: w, height: h } = canvas;
  const im = c.getImageData(0, 0, w, h), d = im.data, memo = new Map();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    let out = memo.get(key);
    if (!out) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, s = mx - mn;
      let hue = 0;
      if (s > 0.001) hue = mx === r ? ((g - b) / s) % 6 : mx === g ? (b - r) / s + 2 : (r - g) / s + 4;
      hue = (hue * 60 + 360) % 360;
      if (s < 0.06) out = null;                                            // grått (sten, räcken i skugga): orört
      else if (hue >= 65 && hue < 175) out = l > 0.28 ? pick(SNOW, (l - 0.28) / 0.42) : pick(FROST, l / 0.28);   // gräs → snö, mörk skog → frostgran
      else if (hue >= 30 && hue < 65 && l > 0.45 && s < 0.5) out = pick(ICE, (l - 0.45) / 0.4);                   // sand → is
      else out = null;                                                     // trä, vatten, blommor: orört
      memo.set(key, out || 0);
    }
    if (out) { d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2]; }
  }
  c.putImageData(im, 0, 0);
}

// snöflingor över banan (skärmens koordinater, W × H bildpunkter)
export function drawSnow(c, W, H, t) {
  for (let i = 0; i < 46; i++) {
    const sp = 10 + (i * 7) % 13, x = ((i * 97 + Math.sin(t * 0.9 + i) * 6 + t * 4) % (W + 8) + W + 8) % (W + 8) - 4, y = ((i * 53 + t * sp) % (H + 8)) - 4;
    c.fillStyle = i % 5 ? '#f4f8fb' : '#c2d1df';
    c.fillRect(Math.round(x), Math.round(y), i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
  }
}

// en snölykta: tre snöbollar med ett ljus i (fötterna vid x, y), z = zoom
export function drawLantern(c, x, y, t, z = 1) {
  const S = (dx, dy, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x + dx * z), Math.round(y + dy * z), w * z, h * z); };
  const flick = Math.sin(t * 9 + x) > 0.2;
  S(-5, -1, 11, 2, 'rgba(30,40,60,0.35)');                               // markskugga
  S(-4, -6, 9, 6, '#c2d1df'); S(-3, -6, 7, 1, '#f4f8fb'); S(-4, -5, 1, 4, '#dfe8f0'); S(4, -5, 1, 4, '#9fb2c6');
  S(-3, -11, 7, 5, '#c2d1df'); S(-2, -11, 5, 1, '#f4f8fb'); S(3, -10, 1, 3, '#9fb2c6');
  S(-2, -9, 3, 2, flick ? '#ffd86b' : '#f2b23c');                         // ljuset i gluggen
  S(-2, -15, 5, 4, '#dfe8f0'); S(-1, -15, 3, 1, '#f4f8fb'); S(2, -14, 1, 2, '#9fb2c6');
  c.save(); c.globalAlpha = flick ? 0.22 : 0.16; S(-6, -13, 11, 8, '#ffd86b'); c.restore();
}
