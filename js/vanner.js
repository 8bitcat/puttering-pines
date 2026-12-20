// Puttering Pines – kompisar, dagens hål och veckoturneringen mot putteringpines.8bitcat.io (kontraktet: server/README.md).
// Inga beroenden utöver fetch och localStorage (nycklar med prefixet «pines.»). Ritar ingenting.
// Varje anrop har 4 s tidsgräns och kastar aldrig: utan nät blir svaret null eller { ok:false, fel:'nat' },
// och spelet fungerar som vanligt.
//
//   vanner.id()                      installationens id (slumpat uuid, skapas första gången)
//   vanner.kod()                     min sexsiffriga kod, eller null innan första lyckade reg()
//   await vanner.reg(extra)          { namn, sprak, token, rang, streak } → { kod } | null. Det som skickats en gång
//                                    kommer med nästa gång, så reg() utan argument räcker som «jag är här».
//                                    token: null = notiserna avstängda.
//   await vanner.laggTill(kod)       → { ok:true, vanner } | { ok:false, fel:'kod'|'egen'|'full'|'id'|'nat' }
//   await vanner.taBort(kod)         → { ok }
//   await vanner.lista(dag?)         → { kod, vanner:[{ kod, namn, rang, streak, idag, inne }], t, cachad } | null
//                                    idag = { slag, par, poang, spok, t } om kompisen spelat dagens hål, annars null
//                                    (utan nät: senast hämtade listan med cachad:true, eller null om ingen finns)
//   vanner.cachad()                  samma lista direkt ur localStorage, utan nätanrop (eller null)
//   await vanner.rapportera({ dag, slag, par, poang, spok, streak, rang }) → { ok }
//                                    slag 1–20, par 2–6, poang 0–9 (turneringspoäng), spok = «vinkelMilli,kraftMilli;…»
//                                    Första resultatet per dag gäller. (Utan nät sparas det och skickas vid nästa reg().)
//   await vanner.liga(vecka?)        veckoturneringen (ligor om 30): → { vecka, grupp, slut, rader:[{ kod, namn, poang,
//                                    dagar, jag }], plats, cachad } | null. Utan vecka = innevarande vecka i min tidszon.
//                                    grupp/plats = null om jag inte spelat den veckan. slut = söndag 20:00 UTC (ms).
//                                    (utan nät: senast hämtade svaret för samma vecka med cachad:true, eller null)
//   await vanner.hal({ hal, slag, spok, hn })  mitt bästa på ett av parkens hål (hal = 'm3', hn = [en, sv]-namnet) → { ok, rekord }
//                                    Servern sparar bara en förbättring och pushar kompisar vars rekord just slogs.
//   await vanner.rekord(hal)         kompisarnas bästa på hålet: → { kod, namn, slag, spok } (den bästa) | null
//   vanner.rekordCachad(hal)         samma sak ur localStorage, utan nätanrop (eller null)
//   await vanner.banaSpara({ karta, slag }) → { ok, kod }   ett eget hål (s8): samma karta ger samma kod
//   await vanner.banaHamta(kod)      → { ok, kod, karta, slag, namn } | { ok:false, fel:'kod'|'nat' }
//   await vanner.banaAnmal(kod)      → { ok }   anmäl ett delat hål: servern tar bort det
//   vanner.vecka(dag?, bak?)         ISO-veckan «2026-W51» för ett datum (i dag om utelämnat), bak = veckor bakåt
//   vanner.delaLank()                https://putteringpines.8bitcat.io/v/<kod>, eller null utan kod
//   vanner.kodUrLank(text)           sex siffror ur «putteringpines://v/123456», en https-länk eller inskriven text, annars null
export const SERVER = 'https://putteringpines.8bitcat.io';
const P = 'pines.', TID = 4000;

// localStorage kan saknas eller vara spärrat: då lever värdena bara i minnet
const minne = {};
const las = (k) => { try { const v = localStorage.getItem(P + k); return v == null ? (minne[k] ?? null) : v; } catch { return minne[k] ?? null; } };
const skriv = (k, v) => { minne[k] = v; try { localStorage.setItem(P + k, v); } catch { /* fullt eller spärrat */ } };
const ta = (k) => { delete minne[k]; try { localStorage.removeItem(P + k); } catch { /* spärrat */ } };
const lasJson = (k) => { try { return JSON.parse(las(k) || 'null'); } catch { return null; } };

function uuid() {
  try { if (crypto.randomUUID) return crypto.randomUUID(); } catch { /* äldre webbvy */ }
  const b = new Uint8Array(16);
  try { crypto.getRandomValues(b); } catch { for (let i = 0; i < 16; i++) b[i] = (Math.random() * 256) | 0; }
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
const tidszon = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || new Date().getTimezoneOffset(); } catch { return new Date().getTimezoneOffset(); } };
const sprakNu = () => { try { return String(navigator.language || 'en').toLowerCase().startsWith('sv') ? 'sv' : 'en'; } catch { return 'en'; } };
const idagLokalt = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const siffror = (v) => String(v ?? '').replace(/\D/g, '');
const VECKA_RE = /^\d{4}-W\d{2}$/;
// ISO-vecka (samma räkning som servern): veckan hör till året där dess torsdag ligger
function isoVecka(dag) {
  const d = Date.parse(dag + 'T00:00:00Z'), tor = d + (3 - (new Date(d).getUTCDay() + 6) % 7) * 864e5, ar = new Date(tor).getUTCFullYear();
  return `${ar}-W${String(Math.floor((tor - Date.UTC(ar, 0, 1)) / 864e5 / 7) + 1).padStart(2, '0')}`;
}

// ett anrop: svarets JSON, eller null om servern inte nåddes inom 4 s. Kastar aldrig.
async function anrop(metod, vag, body) {
  let ac = null, to = null;
  try {
    ac = typeof AbortController === 'function' ? new AbortController() : null;
    const hamta = fetch(SERVER + vag, {
      method: metod, signal: ac?.signal, cache: 'no-store',
      ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
    }).then((r) => r.json());
    const grans = new Promise((_, nej) => { to = setTimeout(() => { try { ac?.abort(); } catch { /* redan klar */ } nej(new Error('tid')); }, TID); });
    const j = await Promise.race([hamta, grans]);
    return j && typeof j === 'object' ? j : null;
  } catch { return null; } finally { clearTimeout(to); }
}

function sparaLista(j) {
  const l = { kod: j.kod || vanner.kod(), vanner: Array.isArray(j.vanner) ? j.vanner : [], t: Date.now() };
  skriv('vanner', JSON.stringify(l));
  return l;
}
// ett resultat som inte gick fram skickas igen (servern godtar bara dagens datum ± 1, äldre släpps)
async function skickaVantande() {
  const v = lasJson('vantar');
  if (!v || !v.dag) return;
  const j = await anrop('POST', '/dag', { id: vanner.id(), ...v });
  if (j && (j.ok || j.fel === 'dag' || j.fel === 'slag')) ta('vantar');
}

export const vanner = {
  id() {
    let v = las('id');
    if (!v) { v = uuid(); skriv('id', v); }
    return v;
  },
  kod() { const k = las('kod'); return /^\d{6}$/.test(k || '') ? k : null; },

  async reg(extra) {
    try {
      const minns = { ...(lasJson('reg') || {}) };
      for (const k of ['namn', 'sprak', 'token', 'rang', 'streak']) if (extra && extra[k] !== undefined) minns[k] = extra[k];
      skriv('reg', JSON.stringify(minns));
      const j = await anrop('POST', '/reg', { ...minns, id: this.id(), sprak: minns.sprak || sprakNu(), tz: tidszon() });
      if (!j || !/^\d{6}$/.test(j.kod || '')) return null;
      skriv('kod', j.kod);
      await skickaVantande();
      return { kod: j.kod };
    } catch { return null; }
  },

  async laggTill(kod) {
    try {
      kod = siffror(kod);
      if (kod.length !== 6) return { ok: false, fel: 'kod' };
      if (kod === this.kod()) return { ok: false, fel: 'egen' };
      let j = await anrop('POST', '/van', { id: this.id(), kod });
      if (j && j.fel === 'id' && (await this.reg())) j = await anrop('POST', '/van', { id: this.id(), kod }); // inte registrerad än
      if (!j) return { ok: false, fel: 'nat' };
      if (!j.ok) return { ok: false, fel: String(j.fel || 'kod') };
      return { ok: true, vanner: sparaLista(j).vanner };
    } catch { return { ok: false, fel: 'nat' }; }
  },

  // tar bort allt om installationen på servern (kod, kompisar, resultat, pushkod) och ger ett nytt id och en ny kod
  async nollstall() {
    try {
      const j = await anrop('POST', '/bort', { id: this.id() });
      if (!j || !j.ok) return { ok: false, fel: 'nat' };
      const reg = lasJson('reg') || {};
      for (const k of ['id', 'kod', 'vanner', 'vantar', 'liga', 'rekord']) ta(k);
      skriv('reg', JSON.stringify(reg));
      const r = await this.reg();
      return { ok: true, kod: r?.kod || null };
    } catch { return { ok: false, fel: 'nat' }; }
  },

  // ---- rekord på parkens hål (kompisarnas spökbollar) ----
  async hal({ hal, slag, spok, hn }) {
    try {
      if (!this.kod()) return { ok: false, fel: 'id' };
      const body = { id: this.id(), hal, slag, spok, hn };
      let j = await anrop('POST', '/hal', body);
      if (j && j.fel === 'id' && (await this.reg())) j = await anrop('POST', '/hal', body);
      return j && j.ok ? { ok: true, rekord: !!j.rekord } : { ok: false, fel: j ? String(j.fel || 'hal') : 'nat' };
    } catch { return { ok: false, fel: 'nat' }; }
  },
  async rekord(hal) {
    try {
      if (!this.kod() || !(this.cachad()?.vanner?.length)) return null;   // inga kompisar: inget att hämta
      const j = await anrop('GET', `/rekord?id=${encodeURIComponent(this.id())}&hal=${encodeURIComponent(hal)}`);
      if (!j || !j.ok || !Array.isArray(j.rader)) return this.rekordCachad(hal);
      const b = j.rader.filter((r) => r && r.spok).sort((x, y) => x.slag - y.slag)[0] || null;
      const c = lasJson('rekord') || {};
      if (b) c[hal] = { kod: b.kod, namn: b.namn, slag: b.slag, spok: b.spok }; else delete c[hal];
      skriv('rekord', JSON.stringify(c));
      return b;
    } catch { return null; }
  },
  // ---- egna hål (s8): spara kartan → sexsiffrig kod, hämta en väns hål med koden
  async banaSpara({ karta, slag }) {
    try {
      let j = await anrop('POST', '/bana', { id: this.id(), karta, slag });
      if (j && j.fel === 'id' && (await this.reg())) j = await anrop('POST', '/bana', { id: this.id(), karta, slag });
      return j && j.ok ? { ok: true, kod: j.kod } : { ok: false, fel: j ? String(j.fel || 'karta') : 'nat' };
    } catch { return { ok: false, fel: 'nat' }; }
  },
  async banaAnmal(kod) {
    try { const j = await anrop('POST', '/bana/anmal', { id: this.id(), kod: siffror(kod) }); return { ok: !!j?.ok }; } catch { return { ok: false }; }
  },
  async banaHamta(kod) {
    try {
      kod = siffror(kod);
      if (kod.length !== 6) return { ok: false, fel: 'kod' };
      const j = await anrop('GET', `/bana?kod=${kod}`);
      return j && j.ok && Array.isArray(j.karta) ? { ok: true, kod, karta: j.karta, slag: j.slag, namn: String(j.namn || 'Ranger') } : { ok: false, fel: j ? String(j.fel || 'kod') : 'nat' };
    } catch { return { ok: false, fel: 'nat' }; }
  },
  rekordCachad(hal) { const c = lasJson('rekord'); return (c && c[hal]) || null; },

  async taBort(kod) {
    try {
      kod = siffror(kod);
      const j = await anrop('POST', '/van/bort', { id: this.id(), kod });
      if (!j || !j.ok) return { ok: false, fel: j ? String(j.fel || 'kod') : 'nat' };
      const c = lasJson('vanner');
      if (c && Array.isArray(c.vanner)) { c.vanner = c.vanner.filter((v) => v.kod !== kod); skriv('vanner', JSON.stringify(c)); }
      return { ok: true };
    } catch { return { ok: false, fel: 'nat' }; }
  },

  async lista(dag) {
    try {
      const d = /^\d{4}-\d{2}-\d{2}$/.test(dag || '') ? dag : idagLokalt();
      let j = await anrop('GET', `/vanner?id=${encodeURIComponent(this.id())}&dag=${d}`);
      if (j && j.fel === 'id' && (await this.reg())) j = await anrop('GET', `/vanner?id=${encodeURIComponent(this.id())}&dag=${d}`);
      if (j && j.kod && Array.isArray(j.vanner)) { skriv('kod', j.kod); return { ...sparaLista(j), cachad: false }; }
      return this.cachad();
    } catch { return this.cachad(); }
  },
  cachad() {
    const c = lasJson('vanner');
    return c && Array.isArray(c.vanner) ? { kod: c.kod || this.kod(), vanner: c.vanner, t: c.t || 0, cachad: true } : null;
  },

  async rapportera(r) {
    try {
      const v = { dag: String(r?.dag || idagLokalt()), slag: Math.round(+r?.slag), par: r?.par == null ? null : Math.round(+r.par), poang: Math.round(+r?.poang) || 0 };
      if (typeof r?.spok === 'string' && /^[0-9,;]{1,400}$/.test(r.spok)) v.spok = r.spok;
      if (r?.streak != null) v.streak = r.streak;
      if (r?.rang != null) v.rang = r.rang;
      let j = await anrop('POST', '/dag', { id: this.id(), ...v });
      if (j && j.fel === 'id' && (await this.reg())) j = await anrop('POST', '/dag', { id: this.id(), ...v });
      if (!j) { skriv('vantar', JSON.stringify(v)); return { ok: false, fel: 'nat' }; }
      const v0 = lasJson('vantar');
      if (v0 && v0.dag <= v.dag) ta('vantar');
      return j.ok ? { ok: true } : { ok: false, fel: String(j.fel || 'dag') };
    } catch { return { ok: false, fel: 'nat' }; }
  },

  async liga(vecka) {
    const v = VECKA_RE.test(vecka || '') ? vecka : '';
    const cache = () => {
      const c = lasJson('liga');
      const j = c && c.veckor ? c.veckor[v || c.nu] : null;
      return j ? { ...j, cachad: true } : null;
    };
    try {
      const q = `/liga?id=${encodeURIComponent(this.id())}${v ? `&vecka=${v}` : ''}`;
      let j = await anrop('GET', q);
      if (j && j.fel === 'id' && (await this.reg())) j = await anrop('GET', q);
      if (!j || j.fel || !VECKA_RE.test(j.vecka || '') || !Array.isArray(j.rader)) return cache();
      // en post per vecka i «pines.liga», högst de tre senaste
      const c = lasJson('liga') || {}, veckor = { ...(c.veckor || {}), [j.vecka]: j };
      for (const k of Object.keys(veckor).sort().slice(0, -3)) delete veckor[k];
      skriv('liga', JSON.stringify({ nu: v ? c.nu || j.vecka : j.vecka, veckor }));
      return { ...j, cachad: false };
    } catch { return cache(); }
  },
  vecka(dag, bak) {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(dag || '') ? dag : idagLokalt();
    return isoVecka(new Date(Date.parse(d + 'T00:00:00Z') - (+bak || 0) * 7 * 864e5).toISOString().slice(0, 10));
  },

  delaLank() { const k = this.kod(); return k ? `${SERVER}/v/${k}` : null; },
  kodUrLank(text) {
    const s = String(text ?? ''), m = s.match(/\/v\/(\d{6})(?!\d)/) || s.trim().match(/^(\d{3})[\s-]?(\d{3})$/);
    return m ? (m[2] ? m[1] + m[2] : m[1]) : null;
  },
};
