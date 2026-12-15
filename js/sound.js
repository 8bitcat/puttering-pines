// Ljudet. Filerna i audio/sfx och audio/music görs av vår lokala AI (ACE-Step + Stable Audio, ai-ljud/pines_kedja.sh).
// Saknas en fil spelas en enkel syntton i stället, så att varje tryck alltid hörs. Musik och ljud slås av var för sig.
const KEY = 'pines.ljud';
const S = (() => { try { return { music: true, sfx: true, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { music: true, sfx: true }; } })();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* ok */ } };
export const soundOn = () => S.sfx, musicOn = () => S.music;

let ac = null, master = null, musicGain = null, ambGain = null;
const bufs = new Map(), missing = new Set();
const SFX = ['klick', 'oppna', 'stang', 'fel', 'slag', 'slag_hard', 'studs_tra', 'studs_sten', 'plopp', 'vatten', 'sand', 'stam', 'bro', 'studsplatta', 'poang', 'birdie', 'hio', 'bogey', 'jubel', 'mossa_glad', 'mossa_oj', 'kotte', 'kop', 'gava', 'laga', 'upplast', 'streak', 'trofe', 'amb_skog', 'amb_back'];
const MUSIC = ['meny', 'bana'];

function ctxOk() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
      musicGain = ac.createGain(); musicGain.gain.value = 0; musicGain.connect(ac.destination);
      ambGain = ac.createGain(); ambGain.gain.value = 0; ambGain.connect(ac.destination);
    } catch { return false; }
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return true;
}
async function loadBuf(path) {
  if (bufs.has(path)) return bufs.get(path);
  if (missing.has(path)) return null;
  try {
    const r = await fetch(path);
    // iPhone: Capacitors filserver svarar ljudfiler med status 0 (ok = false) fast filen kom (APPLE-FEL.md, Beacon Beat 5c97e93).
    if ((!r.ok && r.status !== 0)) throw 0;
    const b = await ac.decodeAudioData(await r.arrayBuffer());
    bufs.set(path, b);
    return b;
  } catch { missing.add(path); return null; }
}
export function preload() { if (!ctxOk()) return; for (const n of SFX) loadBuf(`audio/sfx/${n}.m4a`); }

// reservljud: korta synttoner. [vågform, frekvenser, längd per ton, styrka]
const SYN = {
  klick: ['square', [900], 0.03, 0.05], oppna: ['triangle', [330, 440], 0.05, 0.08], stang: ['triangle', [440, 330], 0.05, 0.08], fel: ['square', [140], 0.12, 0.08],
  slag: ['square', [520], 0.03, 0.1], slag_hard: ['square', [700, 300], 0.03, 0.12], studs_tra: ['triangle', [180], 0.05, 0.12], studs_sten: ['square', [900], 0.025, 0.07],
  plopp: ['triangle', [660, 330, 220], 0.06, 0.14], vatten: ['sawtooth', [200, 120, 80], 0.08, 0.06], sand: ['square', [90], 0.08, 0.06], stam: ['triangle', [120, 100, 140], 0.1, 0.08],
  bro: ['square', [220, 0, 220, 0, 220], 0.03, 0.05], studsplatta: ['sine', [300, 600], 0.06, 0.12], poang: ['triangle', [880, 1175], 0.07, 0.09],
  birdie: ['triangle', [523, 659, 784, 1047, 1319], 0.1, 0.12], hio: ['triangle', [392, 523, 659, 784, 1047, 1319, 1568], 0.1, 0.13], bogey: ['triangle', [392, 330, 262], 0.14, 0.08],
  jubel: ['square', [880, 990, 1100, 990, 1175], 0.05, 0.05], mossa_glad: ['square', [990, 1320], 0.05, 0.05], mossa_oj: ['triangle', [660, 440], 0.09, 0.06],
  kotte: ['triangle', [1047, 1319], 0.05, 0.08], kop: ['triangle', [1047, 1319, 1568], 0.08, 0.1], gava: ['triangle', [523, 784, 1047, 1568], 0.08, 0.11],
  laga: ['square', [160, 0, 160, 0, 200], 0.06, 0.1], upplast: ['sine', [880, 1175, 1568, 2093], 0.07, 0.1], streak: ['sawtooth', [220, 330, 494], 0.09, 0.07], trofe: ['triangle', [784, 1047, 1568], 0.1, 0.1],
};
function synth(name, vol) {
  const d = SYN[name]; if (!d) return;
  const [type, freqs, len, gain] = d;
  freqs.forEach((f, i) => {
    if (!f) return;
    const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + i * len;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain * vol, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t0 + len * 1.8);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + len * 2);
  });
}
export function play(name, vol = 1, rate = 1) {
  if (!S.sfx || !ctxOk()) return;
  const b = bufs.get(`audio/sfx/${name}.m4a`);
  if (!b) { loadBuf(`audio/sfx/${name}.m4a`); synth(name, vol); return; }
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = b; src.playbackRate.value = rate; g.gain.value = vol;
  src.connect(g); g.connect(master); src.start();
}

// musik och bakgrundsljud: en slinga i taget av varje, mjuk övergång
const loops = { music: { name: null, src: null, gain: () => musicGain, vol: 0.32 }, amb: { name: null, src: null, gain: () => ambGain, vol: 0.28 } };
async function setLoop(kind, name, path) {
  const L = loops[kind];
  if (L.name === name) return;
  L.name = name;
  if (!ctxOk()) return;
  const g = L.gain(), t = ac.currentTime;
  g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.25);
  const old = L.src; L.src = null;
  if (old) setTimeout(() => { try { old.stop(); } catch { /* ok */ } }, 900);
  if (!name) return;
  const b = await loadBuf(path);
  if (!b || L.name !== name) return;
  const src = ac.createBufferSource(); src.buffer = b; src.loop = true; src.connect(g);
  src.start(ac.currentTime + 0.6); L.src = src;
  const on = kind === 'music' ? S.music : S.sfx;
  g.gain.setTargetAtTime(on ? L.vol : 0, ac.currentTime + 0.6, 0.5);
}
export const music = (name) => setLoop('music', name, `audio/music/${name}.m4a`);
export const ambience = (name) => setLoop('amb', name, `audio/sfx/${name}.m4a`);
export function setMusic(on) { S.music = !!on; persist(); if (ac) musicGain.gain.setTargetAtTime(on && loops.music.src ? loops.music.vol : 0, ac.currentTime, 0.2); }
export function setSfx(on) { S.sfx = !!on; persist(); if (ac) ambGain.gain.setTargetAtTime(on && loops.amb.src ? loops.amb.vol : 0, ac.currentTime, 0.2); }
// iOS: ljudet får starta först efter ett tryck
export function unlock() { if (ctxOk()) preload(); }
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); });
export const _sound = { SFX, MUSIC };
