// Puttering Pines – servern (Cloudflare Worker + en SQLite-Durable Object + en cron, gratisnivån).
// Kompisar via sexsiffrig kod, dagens hål (resultat + spökboll), veckoturneringen (ligor om 30), kompispush och
// kom tillbaka-push. Inget konto, ingen inloggning.
// Hela kontraktet står i README.md. Kort:
//   POST /reg       {id, namn, sprak, tz, token?, rang?, streak?}            → {kod}
//   POST /van       {id, kod}                                               → {ok, vanner} | {ok:false, fel:'kod'|'egen'|'full'|'id'}
//   POST /van/bort  {id, kod}                                               → {ok}
//   GET  /vanner?id=&dag=                                                   → {kod, vanner:[{kod, namn, rang, streak, idag, inne}]}
//   POST /dag       {id, dag, slag, par, poang, spok, streak?, rang?}       → {ok}   (+ push till kompisarna, + veckoligan)
//   GET  /liga?id=&vecka=                                                   → {vecka, grupp, slut, rader:[{kod, namn, poang, dagar, jag}], plats}
//   POST /hal       {id, hal, slag, spok, hn:[en, sv]}                      → {ok, rekord}  (bästa runda på ett hål i parken,
//                                                                              + push till kompisar vars rekord just slogs)
//   GET  /rekord?id=&hal=                                                   → {ok, rader:[{kod, namn, slag, spok}]}  (kompisarnas bästa)
//   POST /bort      {id}                                                    → {ok}   (tar bort allt om installationen)
//   GET  /v/<kod>   landningssida för en delad kompislänk          GET /   → en rad text
//   POST /test/skicka {nyckel, token} · POST /test/tillbaka {nyckel, nu, koder:[]} · POST /test/varv {nyckel, nu, nollstall?}
//   (bara med TEST_NYCKEL)
// Schemalagda jobbet (kom tillbaka-push + rensning) går utan cron: gratisnivån har bara 5 cron per konto. Vanliga
// anrop startar det högst en gång i timmen (Hubben spärrar, så två samtidiga anrop kör det inte båda).
// Lagras: id, kod, smeknamn, språk, tidszon, pushkod, rang, streak, dagens resultat (med spökbollen), veckans
// poäng per dag och när appen senast hördes av.
// Hemligheter: APNS_KEY (Apples .p8), TEST_NYCKEL. Variabler: TEAM_ID, APNS_KEY_ID, TOPIC.
import { DurableObject } from 'cloudflare:workers';

const APPSTORE = 'https://apps.apple.com/app/id6846880556';
const TILLATNA = new Set(['capacitor://localhost', 'https://putteringpines.8bitcat.io']);
const LOKALT = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/; // utveckling i webbläsaren
function cors(req) {
  const o = req.headers.get('origin') || '';
  const h = { 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' };
  if (TILLATNA.has(o) || LOKALT.test(o)) h['access-control-allow-origin'] = o;
  return h;
}

const ID_RE = /^[0-9A-Za-z-]{16,64}$/;
const KOD_RE = /^[0-9]{6}$/;
const TOKEN_RE = /^[0-9a-f]{64,200}$/i;
const DAG_RE = /^\d{4}-\d{2}-\d{2}$/;
const VECKA_RE = /^(\d{4})-W(\d{2})$/;
const SPOK_RE = /^[0-9,;]{1,400}$/; // spökbollen: «vinkelMilli,kraftMilli;…»
const HAL_RE = /^[a-z][0-9]{1,2}$/;  // ett hål i parken: m1, b4, g9, r3 …
// egna hål (s8): 24 tecken breda, 12–36 rader, bara skog, gräs, sand, vatten, räcke, svamp, sten, utslag och hål
const BANA_RAD = /^[#.swLmoSO]{24}$/;
function banaRen(k) {
  if (!Array.isArray(k) || k.length < 12 || k.length > 36) return null;
  const rader = k.map((r) => String(r ?? ''));
  if (!rader.every((r) => BANA_RAD.test(r))) return null;
  const s = rader.join('');
  if (s.split('S').length !== 2 || s.split('O').length !== 2) return null;
  // kanten runt banan är skog, så att bollen aldrig kan rulla ut
  if (!/^#+$/.test(rader[0]) || !/^#+$/.test(rader[rader.length - 1]) || !rader.every((r) => r[0] === '#' && r[23] === '#')) return null;
  return rader;
}
const MAX_BANOR = 30;  // per installation: den äldsta försvinner när en 31:a delas
const MIN = 60e3, H = 3600e3, DAG = 24 * H;
const MAX_VANNER = 30, INNE = 5 * MIN;
const TB1 = 3 * DAG, TB2 = 7 * DAG, GLOM = 180 * DAG;
const PER_VARV = 40; // gratisnivån: högst 50 utgående anrop per körning
const VARV = 60 * MIN, KOLL = 5 * MIN; // jobbet körs högst en gång i timmen; varje isolat frågar Hubben högst var 5:e minut
let koll = 0;
const LIGA = 30, LIGA_KVAR = 35 * DAG; // ligor om 30; ligadata äldre än ~5 veckor rensas

const TITEL = 'Puttering Pines';
const TEXT = {
  // kompisen har inte spelat dagens hål än
  van: {
    en: (n, s) => `${n} played today's hole in ${s}. Can you beat it?`,
    sv: (n, s) => `${n} klarade dagens hål på ${s} slag. Slår du det?`,
  },
  // kompisen har spelat och fick fler slag
  slagen: {
    en: (n) => `${n} just beat your score on today's hole — race their ghost ball!`,
    sv: (n) => `${n} slog ditt resultat på dagens hål – tävla mot spökbollen!`,
  },
  // en kompis slog ditt rekord på ett hål i parken (h = hålets namn på mottagarens språk)
  rekord: {
    en: (n, s, h) => `${n} just beat your best on ${h} (${s} strokes). Race their ghost ball!`,
    sv: (n, s, h) => `${n} slog ditt rekord på ${h} (${s} slag). Tävla mot spökbollen!`,
  },
  tillbaka: {
    en: (steg) => steg === 2 ? 'The pines are quiet without you. Your putter is waiting by the mossy creek.' : 'The moss folk have a new hole ready for you.',
    sv: (steg) => steg === 2 ? 'Det är tyst bland tallarna utan dig. Puttern väntar vid den mossiga bäcken.' : 'Mossfolket har ett nytt hål redo åt dig.',
  },
};
const text = (typ, sprak, ...a) => (TEXT[typ][sprak] || TEXT[typ].en)(...a);

// ---------- tvätt av indata ----------
const heltal = (v, min, max) => Math.max(min, Math.min(max, Math.round(+v || 0)));
const namnRen = (v) => String(v ?? '').replace(/[^\p{L}\p{N} '.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
function rangRen(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return heltal(v, 0, 9999);
  if (typeof v === 'string') return namnRen(v) || null;
  return null;
}
// tz: IANA-namn («Europe/Stockholm») eller Date.getTimezoneOffset() i minuter (UTC − lokal)
function tzRen(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return String(heltal(v, -840, 720));
  const s = String(v ?? '');
  if (s.length <= 40 && /^[A-Za-z_]+(\/[A-Za-z0-9_+\-]+){0,2}$/.test(s)) {
    try { new Intl.DateTimeFormat('en-CA', { timeZone: s }); return s; } catch { /* okänd zon */ }
  }
  return '0';
}
// mottagarens lokala timme och datum
function lokal(nu, tz) {
  if (!/^-?\d+$/.test(tz || '')) {
    try {
      const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(nu));
      const g = (t) => p.find((x) => x.type === t).value;
      return { h: +g('hour') % 24, dag: `${g('year')}-${g('month')}-${g('day')}` };
    } catch { tz = '0'; }
  }
  const d = new Date(nu - +tz * 60000);
  return { h: d.getUTCHours(), dag: d.toISOString().slice(0, 10) };
}
// dagens hål följer spelarens kalenderdag: godta UTC-dagen ± 1
const dagOk = (dag, nu) => DAG_RE.test(dag) && [-1, 0, 1].some((k) => new Date(nu + k * DAG).toISOString().slice(0, 10) === dag);
// ISO-vecka för ett datum «YYYY-MM-DD» → «2026-W51» (veckan hör till året där dess torsdag ligger)
function isoVecka(dag) {
  const d = Date.parse(dag + 'T00:00:00Z'), tor = d + (3 - (new Date(d).getUTCDay() + 6) % 7) * DAG, ar = new Date(tor).getUTCFullYear();
  return `${ar}-W${String(Math.floor((tor - Date.UTC(ar, 0, 1)) / DAG / 7) + 1).padStart(2, '0')}`;
}
// måndag 00:00 UTC för en vecka, eller null om veckan inte finns
function veckaStart(v) {
  const m = VECKA_RE.exec(v || '');
  if (!m || +m[2] < 1 || +m[2] > 53) return null;
  const j4 = Date.UTC(+m[1], 0, 4), start = j4 - ((new Date(j4).getUTCDay() + 6) % 7) * DAG + (+m[2] - 1) * 7 * DAG;
  return isoVecka(new Date(start).toISOString().slice(0, 10)) === v ? start : null; // W53 bara de år som har en
}
// turneringen slutar söndag 20:00 UTC
const veckaSlut = (v) => veckaStart(v) + 6 * DAG + 20 * H;

// ---------- APNs (samma upplägg som School Tycoon och Earn Your Time) ----------
let jwt = null, jwtT = 0;
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function apnsJwt(env) {
  const s = Math.floor(Date.now() / 1000);
  if (jwt && s - jwtT < 50 * 60) return jwt;
  const pem = String(env.APNS_KEY || '').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const h = enc({ alg: 'ES256', kid: env.APNS_KEY_ID }), k = enc({ iss: env.TEAM_ID, iat: s });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${h}.${k}`));
  jwt = `${h}.${k}.${b64u(sig)}`; jwtT = s;
  return jwt;
}
async function skickaPush(env, token, body, typ, extra = null) {
  if (!env.APNS_KEY) return { status: 0, reason: 'ingen APNS_KEY' };
  try {
    const r = await fetch(`https://api.push.apple.com/3/device/${token}`, {
      method: 'POST',
      headers: {
        authorization: `bearer ${await apnsJwt(env)}`, 'apns-topic': env.TOPIC, 'apns-push-type': 'alert', 'apns-priority': '5',
        'apns-expiration': String(Math.floor(Date.now() / 1000) + 6 * 3600), 'apns-collapse-id': typ, 'content-type': 'application/json',
      },
      body: JSON.stringify({ aps: { alert: { title: TITEL, body }, sound: 'default' }, djup: 'dagens', typ, ...(extra || {}) }),
    });
    if (r.status === 200) return { status: 200 };
    const f = await r.json().catch(() => ({}));
    return { status: r.status, reason: f.reason || '' };
  } catch (e) { return { status: 0, reason: String(e) }; }
}
const borta = (r) => r.status === 410 || /BadDeviceToken|DeviceTokenNotForTopic|Unregistered/.test(r.reason || '');

// rekordpush: en kompis slog mottagarens bästa runda på ett hål (djup: 'hal' öppnar hålet med kompisens spökboll)
async function rekordPush(env, namn, slag, hn, hal, lista) {
  const res = await Promise.all(lista.map((p) => skickaPush(env, p.token, text('rekord', p.sprak, namn, slag, p.sprak === 'sv' ? hn[1] : hn[0]), 'rekord', { djup: 'hal', hal })));
  const bort = lista.filter((p, i) => borta(res[i])).map((p) => p.token);
  if (bort.length) await hubOf(env).glomToken(bort);
  return res;
}
const hubOf = (env) => env.HUB.get(env.HUB.idFromName('hub'));

// kompispush: listan kommer från hubben (som redan bokfört «en per mottagare och dag»)
async function kompisPush(env, namn, slag, lista) {
  const res = await Promise.all(lista.map((p) => skickaPush(env, p.token, text(p.typ, p.sprak, namn, slag), p.typ)));
  const bort = lista.filter((p, i) => borta(res[i])).map((p) => p.token);
  if (bort.length) await hubOf(env).glomToken(bort);
  return res;
}
// kom tillbaka-push (schemalagda jobbet): en gång efter 3 dagar utan besök, en gång efter 7, sedan tyst
async function tillbaka(env, nu) {
  const hub = hubOf(env);
  await hub.rensa(nu);
  const lista = await hub.plan(nu, null);
  const res = await Promise.all(lista.map((p) => skickaPush(env, p.token, text('tillbaka', p.sprak, p.steg), 'tillbaka')));
  await hub.tbKlart(lista.filter((p, i) => res[i].status === 200).map((p) => ({ kod: p.kod, steg: p.steg })), nu);
  const bort = lista.filter((p, i) => borta(res[i])).map((p) => p.token);
  if (bort.length) await hub.glomToken(bort);
}

function landning(kod, bana = false) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="apple-itunes-app" content="app-id=6846880556"><meta name="robots" content="noindex"><meta name="theme-color" content="#1b2a1f"><title>Puttering Pines</title>
<style>html,body{height:100%;margin:0}body{background:#1b2a1f;color:#e9f0d0;font:17px/1.5 ui-rounded,'SF Pro Rounded',system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center}
main{padding:32px 24px;max-width:360px}h1{font-size:30px;margin:0 0 8px;letter-spacing:.5px;color:#e9f0d0}h1 b{color:#4f8a3c}p{margin:0 0 20px;color:#c9d6ad}
.kod{font:700 34px/1 ui-monospace,Menlo,monospace;letter-spacing:6px;color:#f2d34b;margin:0 0 28px;padding:14px 0;border:3px solid #4f8a3c;border-radius:10px;background:#22361f}
a.knapp{display:block;background:#f2d34b;color:#1b2a1f;text-decoration:none;font-weight:800;padding:15px 20px;border-radius:12px;margin:0 0 18px;box-shadow:0 4px 0 #c46a2b}
a.lank{color:#e9f0d0;font-size:15px;text-decoration-color:#c46a2b}</style></head><body><main>
<h1>Puttering <b>Pines</b></h1><p>${bana ? 'Play the mini golf hole I built' : 'Play Puttering Pines with me'}</p>
<div class="kod">${kod}</div>
<a class="knapp" href="putteringpines://${bana ? 'bana' : 'v'}/${kod}">Open Puttering Pines</a>
<a class="lank" href="${APPSTORE}">Don't have the game? Get it on the App Store</a>
</main></body></html>`;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), C = cors(req), sok = url.pathname.replace(/\/+$/, '') || '/';
    const svar = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...C } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: C });
    const hub = hubOf(env), nu = Date.now();
    // schemalagda jobbet utan cron: Hubben svarar true för högst ett anrop i timmen
    if (nu - koll > KOLL) { koll = nu; ctx.waitUntil(hub.varv(nu, 'cron').then((k) => k && tillbaka(env, nu)).catch(() => {})); }

    if (req.method === 'GET' || req.method === 'HEAD') {
      if (sok === '/') return new Response('Puttering Pines – the course is open.\n', { headers: { 'content-type': 'text/plain; charset=utf-8', ...C } });
      if (sok.startsWith('/v/')) {
        const kod = sok.slice(3);
        if (!KOD_RE.test(kod)) return new Response('Not found\n', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
        return new Response(landning(kod), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
      }
      if (sok.startsWith('/b/')) {
        const kod = sok.slice(3);
        if (!KOD_RE.test(kod)) return new Response('Not found\n', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
        return new Response(landning(kod, true), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
      }
      if (sok === '/bana') {
        const kod = url.searchParams.get('kod') || '';
        if (!KOD_RE.test(kod)) return svar({ ok: false, fel: 'kod' }, 400);
        return svar(await hub.banaHamta(kod, nu));
      }
      if (sok === '/vanner') {
        const id = url.searchParams.get('id') || '', dag = url.searchParams.get('dag') || '';
        if (!ID_RE.test(id)) return svar({ ok: false, fel: 'id', kod: null, vanner: [] }, 400);
        return svar(await hub.vanner(id, dagOk(dag, nu) ? dag : null, nu));
      }
      if (sok === '/rekord') {
        const id = url.searchParams.get('id') || '', hal = url.searchParams.get('hal') || '';
        if (!ID_RE.test(id)) return svar({ ok: false, fel: 'id', rader: [] }, 400);
        if (!HAL_RE.test(hal)) return svar({ ok: false, fel: 'hal', rader: [] }, 400);
        return svar(await hub.rekord(id, hal, nu));
      }
      if (sok === '/liga') {
        const id = url.searchParams.get('id') || '', vecka = url.searchParams.get('vecka') || '';
        if (!ID_RE.test(id)) return svar({ ok: false, fel: 'id' }, 400);
        if (vecka && veckaStart(vecka) == null) return svar({ ok: false, fel: 'vecka' }, 400);
        return svar(await hub.liga(id, vecka || null, nu));
      }
      return svar({ ok: false, fel: 'okänd adress' }, 404);
    }
    if (req.method !== 'POST') return svar({ ok: false, fel: 'metod' }, 405);

    let d;
    try { const t = await req.text(); if (t.length > 4000) return svar({ ok: false, fel: 'för stort' }, 413); d = JSON.parse(t); } catch { return svar({ ok: false, fel: 'trasig JSON' }, 400); }
    if (!d || typeof d !== 'object' || Array.isArray(d)) return svar({ ok: false, fel: 'trasig JSON' }, 400);
    const test = !!env.TEST_NYCKEL && typeof d.nyckel === 'string' && d.nyckel === env.TEST_NYCKEL;

    if (sok.startsWith('/test/')) {
      if (!test) return svar({ ok: false, fel: 'fel nyckel' }, 403);
      if (sok === '/test/skicka') {
        const tok = String(d.token || '');
        if (!TOKEN_RE.test(tok)) return svar({ ok: false, fel: 'token' }, 400);
        return svar({ ok: true, apple: await skickaPush(env, tok, text('tillbaka', d.sprak, 1), 'tillbaka') });
      }
      // torrkörning av cronens plan vid tiden `nu`, bara för de uppräknade testkoderna (skickar inget, men bokför)
      if (sok === '/test/tillbaka') {
        const koder = (Array.isArray(d.koder) ? d.koder : []).map(String).filter((k) => KOD_RE.test(k));
        const vid = +d.nu || nu, lista = koder.length ? await hub.plan(vid, koder) : [];
        await hub.tbKlart(lista.map((p) => ({ kod: p.kod, steg: p.steg })), vid);
        return svar({ ok: true, plan: lista.map((p) => ({ kod: p.kod, steg: p.steg, text: text('tillbaka', p.sprak, p.steg) })) });
      }
      // spärren för schemalagda jobbet, provad på en egen nyckel; svarar också när det riktiga jobbet senast kördes
      if (sok === '/test/varv') {
        if (d.nollstall) await hub.varvNoll('test');
        return svar({ ok: true, korde: await hub.varv(+d.nu || nu, 'test'), senast: await hub.varvSenast('cron') });
      }
      return svar({ ok: false, fel: 'okänd adress' }, 404);
    }

    const id = String(d.id || '');
    if (!ID_RE.test(id)) return svar({ ok: false, fel: 'id' }, 400);

    if (sok === '/reg') {
      const p = {
        namn: d.namn == null ? null : namnRen(d.namn) || null,
        sprak: d.sprak == null ? null : String(d.sprak).toLowerCase().startsWith('sv') ? 'sv' : 'en',
        tz: d.tz == null ? null : tzRen(d.tz),
        rang: d.rang == null ? null : rangRen(d.rang),
        streak: d.streak == null ? null : heltal(d.streak, 0, 99999),
      };
      // token: utelämnad = oförändrad, null/'' = notiserna avstängda, annars APNs-koden
      if ('token' in d) {
        const tok = String(d.token || '');
        if (tok && !TOKEN_RE.test(tok)) return svar({ ok: false, fel: 'token' }, 400);
        p.token = tok ? tok.toLowerCase() : '';
      }
      return svar(await hub.reg(id, p, nu));
    }
    if (sok === '/van' || sok === '/van/bort') {
      const kod = String(d.kod ?? '').replace(/\D/g, '');
      if (!KOD_RE.test(kod)) return svar({ ok: false, fel: 'kod' });
      return svar(sok === '/van' ? await hub.van(id, kod, nu) : await hub.vanBort(id, kod, nu));
    }
    if (sok === '/dag') {
      const dag = String(d.dag || '');
      if (!dagOk(dag, nu)) return svar({ ok: false, fel: 'dag' });
      if (d.slag == null || !Number.isFinite(+d.slag)) return svar({ ok: false, fel: 'slag' });
      // gamla fält (stjarnor, tips, ledtradar) godtas men används inte
      const p = {
        dag, slag: heltal(d.slag, 1, 20), par: d.par == null ? null : heltal(d.par, 2, 6), poang: heltal(d.poang, 0, 9),
        spok: typeof d.spok === 'string' && SPOK_RE.test(d.spok) ? d.spok : null,
        streak: d.streak == null ? null : heltal(d.streak, 0, 99999), rang: d.rang == null ? null : rangRen(d.rang),
        vecka: isoVecka(dag),
      };
      p.slut = veckaSlut(p.vecka);
      const r = await hub.dag(id, p, nu);
      if (!r.ok) return svar(r);
      if (test && d.torr) return svar({ ok: true, push: r.push.map((x) => ({ kod: x.kod, typ: x.typ, text: text(x.typ, x.sprak, r.namn, p.slag) })) });
      if (r.push.length) ctx.waitUntil(kompisPush(env, r.namn, p.slag, r.push));
      return svar({ ok: true });
    }
    if (sok === '/hal') {
      const hal = String(d.hal || '');
      if (!HAL_RE.test(hal)) return svar({ ok: false, fel: 'hal' });
      if (d.slag == null || !Number.isFinite(+d.slag)) return svar({ ok: false, fel: 'slag' });
      const hn = (Array.isArray(d.hn) ? d.hn : []).slice(0, 2).map((x) => namnRen(x));
      const p = { hal, slag: heltal(d.slag, 1, 20), spok: typeof d.spok === 'string' && SPOK_RE.test(d.spok) ? d.spok : null, hn: [hn[0] || hal, hn[1] || hn[0] || hal] };
      const r = await hub.hal(id, p, nu);
      if (!r.ok) return svar(r);
      if (test && d.torr) return svar({ ok: true, rekord: r.rekord, push: r.push.map((x) => ({ kod: x.kod, text: text('rekord', x.sprak, r.namn, p.slag, x.sprak === 'sv' ? p.hn[1] : p.hn[0]) })) });
      if (r.push.length) ctx.waitUntil(rekordPush(env, r.namn, p.slag, p.hn, hal, r.push));
      return svar({ ok: true, rekord: r.rekord });
    }
    if (sok === '/bana') {
      const karta = banaRen(d.karta);
      if (!karta) return svar({ ok: false, fel: 'karta' });
      return svar(await hub.banaSpara(id, karta, heltal(d.slag, 1, 20), nu));
    }
    // anmäl ett delat hål (App Review 1.2): hålet tas bort direkt och samma karta kan inte delas igen
    if (sok === '/bana/anmal') {
      const kod = String(d.kod || '');
      if (!/^\d{6}$/.test(kod)) return svar({ ok: false, fel: 'kod' });
      return svar(await hub.banaAnmal(id, kod, nu));
    }
    if (sok === '/bort') return svar(await hub.bort(id));
    return svar({ ok: false, fel: 'okänd adress' }, 404);
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(tillbaka(env, ev.scheduledTime || Date.now())); },
};

// ---------- Hubben: allt i en SQLite-Durable Object ----------
// spelare  id (installationens uuid), kod (sex siffror), namn, sprak, tz, token, rang, streak,
//          sedd (ms, senast hörd), dag + slag/par/poang/spok/dag_t (senaste dagens hål),
//          vpush (lokalt datum för senaste kompispush), tb (0/1/2 = skickade kom tillbaka-push), tb_t
// vanner   (a, b) = två koder, en rad åt varje håll
// liga     (vecka, id, nr) = med i veckans turnering; nr = ordningen man kom in. Grupp = floor(plats i ordningen / 30),
//          räknad bland dem som finns kvar (en borttagen installation lämnar ingen lucka).
// ligadag  (id, dag) → vecka, poang, t: första resultatet per dag. Veckans poäng = summan.
// rekord   (id, hal) → slag, spok, t: bästa resultatet per hål i parken (s5)
// banor    kod (sex siffror) → id, karta (rader med \n), slag (skaparens bästa), t, spelad: egna hål (s8)
export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS spelare (id TEXT PRIMARY KEY, kod TEXT NOT NULL UNIQUE, namn TEXT NOT NULL, sprak TEXT NOT NULL, tz TEXT NOT NULL,
        token TEXT, rang, streak INTEGER NOT NULL DEFAULT 0, sedd INTEGER NOT NULL, dag TEXT, slag INTEGER, par INTEGER, poang INTEGER, spok TEXT, dag_t INTEGER,
        vpush TEXT, tb INTEGER NOT NULL DEFAULT 0, tb_t INTEGER);
      CREATE INDEX IF NOT EXISTS spelare_sedd ON spelare (sedd);
      CREATE INDEX IF NOT EXISTS spelare_token ON spelare (token);
      CREATE TABLE IF NOT EXISTS vanner (a TEXT NOT NULL, b TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (a, b));
      CREATE TABLE IF NOT EXISTS liga (vecka TEXT NOT NULL, id TEXT NOT NULL, nr INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (vecka, id));
      CREATE INDEX IF NOT EXISTS liga_nr ON liga (vecka, nr);
      CREATE TABLE IF NOT EXISTS ligadag (id TEXT NOT NULL, dag TEXT NOT NULL, vecka TEXT NOT NULL, poang INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (id, dag));
      CREATE INDEX IF NOT EXISTS ligadag_vecka ON ligadag (vecka, id);
      CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS rekord (id TEXT NOT NULL, hal TEXT NOT NULL, slag INTEGER NOT NULL, spok TEXT, t INTEGER NOT NULL, PRIMARY KEY (id, hal));
      CREATE TABLE IF NOT EXISTS banor (kod TEXT PRIMARY KEY, id TEXT NOT NULL, karta TEXT NOT NULL, slag INTEGER NOT NULL, t INTEGER NOT NULL, spelad INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS banor_id ON banor (id, t);
      CREATE TABLE IF NOT EXISTS banor_anmald (karta TEXT PRIMARY KEY, kod TEXT NOT NULL, av TEXT NOT NULL, t INTEGER NOT NULL);`);
    // äldre tabell (från Quillmoor-kopian): lägg till kolumnerna som saknas
    const finns = new Set(this.rader('PRAGMA table_info(spelare)').map((c) => c.name));
    for (const [k, typ] of [['slag', 'INTEGER'], ['par', 'INTEGER'], ['poang', 'INTEGER'], ['spok', 'TEXT'], ['rpush', 'TEXT']]) if (!finns.has(k)) this.sql.exec(`ALTER TABLE spelare ADD COLUMN ${k} ${typ}`);
  }
  rader(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  rad(q, ...a) { return this.rader(q, ...a)[0] || null; }
  // den som anropar: slår upp raden och noterar besöket (nollställer kom tillbaka-räknaren)
  jag(id, nu) {
    const r = this.rad('SELECT * FROM spelare WHERE id = ?', id);
    if (r && (nu - r.sedd > MIN || r.tb)) this.sql.exec('UPDATE spelare SET sedd = ?, tb = 0, tb_t = NULL WHERE id = ?', nu, id);
    return r;
  }
  nyKod() {
    const b = new Uint32Array(1);
    for (let i = 0; i < 200; i++) {
      crypto.getRandomValues(b);
      const k = String(100000 + (b[0] % 900000));
      if (!this.rad('SELECT 1 AS x FROM spelare WHERE kod = ?', k)) return k;
    }
    throw new Error('inga lediga koder');
  }
  reg(id, p, nu) {
    let r = this.rad('SELECT kod FROM spelare WHERE id = ?', id);
    if (!r) {
      r = { kod: this.nyKod() };
      this.sql.exec('INSERT INTO spelare (id, kod, namn, sprak, tz, rang, streak, sedd) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        id, r.kod, p.namn || 'Ranger', p.sprak || 'en', p.tz || '0', p.rang, p.streak || 0, nu);
    } else {
      this.sql.exec(`UPDATE spelare SET namn = COALESCE(?, namn), sprak = COALESCE(?, sprak), tz = COALESCE(?, tz), rang = COALESCE(?, rang),
        streak = COALESCE(?, streak), sedd = ?, tb = 0, tb_t = NULL WHERE id = ?`, p.namn, p.sprak, p.tz, p.rang, p.streak, nu, id);
    }
    if (p.token !== undefined) {
      if (p.token) this.sql.exec('UPDATE spelare SET token = NULL WHERE token = ? AND id <> ?', p.token, id); // en telefon = en spelare
      this.sql.exec('UPDATE spelare SET token = ? WHERE id = ?', p.token || null, id);
    }
    return { kod: r.kod };
  }
  antal(kod) { return this.rad('SELECT COUNT(*) AS n FROM vanner WHERE a = ?', kod).n; }
  lista(kod, dag, nu) {
    return this.rader(`SELECT s.kod, s.namn, s.rang, s.streak, s.dag, s.slag, s.par, s.poang, s.spok, s.dag_t, s.sedd
      FROM vanner v JOIN spelare s ON s.kod = v.b WHERE v.a = ? ORDER BY v.t`, kod).map((s) => ({
      kod: s.kod, namn: s.namn, rang: s.rang ?? null, streak: s.streak,
      idag: s.dag && s.dag === dag ? { slag: s.slag, par: s.par, poang: s.poang, spok: s.spok, t: s.dag_t } : null,
      inne: nu - s.sedd < INNE,
    }));
  }
  vanner(id, dag, nu) {
    const jag = this.jag(id, nu);
    if (!jag) return { ok: false, fel: 'id', kod: null, vanner: [] };
    return { kod: jag.kod, vanner: this.lista(jag.kod, dag || lokal(nu, jag.tz).dag, nu) };
  }
  van(id, kod, nu) {
    const jag = this.jag(id, nu);
    if (!jag) return { ok: false, fel: 'id' };
    if (kod === jag.kod) return { ok: false, fel: 'egen' };
    if (!this.rad('SELECT 1 AS x FROM spelare WHERE kod = ?', kod)) return { ok: false, fel: 'kod' };
    if (!this.rad('SELECT 1 AS x FROM vanner WHERE a = ? AND b = ?', jag.kod, kod)) {
      if (this.antal(jag.kod) >= MAX_VANNER || this.antal(kod) >= MAX_VANNER) return { ok: false, fel: 'full' };
      this.sql.exec('INSERT OR IGNORE INTO vanner (a, b, t) VALUES (?, ?, ?), (?, ?, ?)', jag.kod, kod, nu, kod, jag.kod, nu);
    }
    return { ok: true, vanner: this.lista(jag.kod, lokal(nu, jag.tz).dag, nu) };
  }
  vanBort(id, kod, nu) {
    const jag = this.jag(id, nu);
    if (!jag) return { ok: false, fel: 'id' };
    this.sql.exec('DELETE FROM vanner WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', jag.kod, kod, kod, jag.kod);
    return { ok: true };
  }
  // sparar dagens resultat (första gången per dag) och svarar med vilka kompisar som ska få push
  dag(id, p, nu) {
    const jag = this.jag(id, nu);
    if (!jag) return { ok: false, fel: 'id' };
    this.sql.exec('UPDATE spelare SET streak = COALESCE(?, streak), rang = COALESCE(?, rang) WHERE id = ?', p.streak, p.rang, id);
    // veckoligan: första resultatet per dag räknas, även om det kommer i otakt (köat utan nät). Stängd efter söndag 20:00 UTC.
    if (nu < p.slut && !this.rad('SELECT 1 AS x FROM ligadag WHERE id = ? AND dag = ?', id, p.dag)) {
      this.sql.exec('INSERT INTO ligadag (id, dag, vecka, poang, t) VALUES (?, ?, ?, ?, ?)', id, p.dag, p.vecka, p.poang, nu);
      this.sql.exec(`INSERT OR IGNORE INTO liga (vecka, id, nr, t) SELECT ?, ?, COALESCE(MAX(nr) + 1, 0), ? FROM liga WHERE vecka = ?`, p.vecka, id, nu, p.vecka);
    }
    if (jag.dag && p.dag <= jag.dag) return { ok: true, namn: jag.namn, push: [] };
    this.sql.exec('UPDATE spelare SET dag = ?, slag = ?, par = ?, poang = ?, spok = ?, dag_t = ? WHERE id = ?', p.dag, p.slag, p.par, p.poang, p.spok, nu, id);
    const push = [];
    for (const f of this.rader(`SELECT s.id, s.kod, s.token, s.sprak, s.tz, s.dag, s.slag, s.vpush FROM vanner v JOIN spelare s ON s.kod = v.b
      WHERE v.a = ? AND s.token IS NOT NULL`, jag.kod)) {
      let typ = 'van';                                // har inte spelat dagens hål
      if (f.dag === p.dag) {                          // har spelat: bara om vi slog kompisen
        if (f.slag == null || p.slag >= f.slag) continue;
        typ = 'slagen';
      } else if (f.dag && f.dag > p.dag) continue;    // kompisen är redan på nästa dag (annan tidszon)
      const l = lokal(nu, f.tz);
      if (l.h < 8 || l.h >= 22) continue;             // tysta timmar 22–08 hos mottagaren
      if (f.vpush === l.dag) continue;                // högst en kompispush per mottagare och dag
      this.sql.exec('UPDATE spelare SET vpush = ? WHERE id = ?', l.dag, f.id);
      push.push({ kod: f.kod, token: f.token, sprak: f.sprak, typ });
    }
    return { ok: true, namn: jag.namn, push };
  }
  // bästa rundan på ett hål i parken. Bara ett bättre resultat sparas. Push till kompisar som hade ett bättre eller
  // lika bra rekord innan och nu är slagna (högst en rekordpush per mottagare och dag, aldrig 22–08).
  hal(id, p, nu) {
    const jag = this.jag(id, nu);
    if (!jag) return { ok: false, fel: 'id' };
    const forr = this.rad('SELECT slag FROM rekord WHERE id = ? AND hal = ?', id, p.hal);
    if (forr && forr.slag <= p.slag) return { ok: true, rekord: false, namn: jag.namn, push: [] };
    this.sql.exec('INSERT OR REPLACE INTO rekord (id, hal, slag, spok, t) VALUES (?, ?, ?, ?, ?)', id, p.hal, p.slag, p.spok, nu);
    const push = [];
    for (const f of this.rader(`SELECT s.id, s.kod, s.token, s.sprak, s.tz, s.rpush, r.slag FROM vanner v JOIN spelare s ON s.kod = v.b
      JOIN rekord r ON r.id = s.id AND r.hal = ? WHERE v.a = ? AND s.token IS NOT NULL`, p.hal, jag.kod)) {
      if (f.slag <= p.slag) continue;                         // kompisen är fortfarande bättre
      if (forr && forr.slag < f.slag) continue;               // kompisen var redan slagen
      const l = lokal(nu, f.tz);
      if (l.h < 8 || l.h >= 22 || f.rpush === l.dag) continue;
      this.sql.exec('UPDATE spelare SET rpush = ? WHERE id = ?', l.dag, f.id);
      push.push({ kod: f.kod, token: f.token, sprak: f.sprak });
    }
    return { ok: true, rekord: true, namn: jag.namn, push };
  }
  // kompisarnas bästa runda på ett hål, bäst först
  rekord(id, hal, nu) {
    const jag = this.jag(id, nu);
    if (!jag) return { ok: false, fel: 'id', rader: [] };
    const rader = this.rader(`SELECT s.kod, s.namn, r.slag, r.spok FROM vanner v JOIN spelare s ON s.kod = v.b JOIN rekord r ON r.id = s.id AND r.hal = ?
      WHERE v.a = ? ORDER BY r.slag, r.t LIMIT 30`, hal, jag.kod);
    return { ok: true, rader };
  }
  // veckoturneringen: min grupp (30 åt gången i den ordning man kom in) och dess tabell
  liga(id, vecka, nu) {
    const jag = this.jag(id, nu);
    const v = vecka || isoVecka(lokal(nu, jag ? jag.tz : '0').dag);
    const tom = { vecka: v, grupp: null, slut: veckaSlut(v), rader: [], plats: null };
    if (!jag) return { ok: false, fel: 'id', ...tom };
    const m = this.rad('SELECT nr FROM liga WHERE vecka = ? AND id = ?', v, id);
    if (!m) return tom;
    const grupp = Math.floor(this.rad('SELECT COUNT(*) AS n FROM liga WHERE vecka = ? AND nr < ?', v, m.nr).n / LIGA);
    const rader = this.rader(`SELECT l.id, s.kod, s.namn, COALESCE(SUM(d.poang), 0) AS poang, COUNT(d.dag) AS dagar, MAX(d.t) AS sist, l.nr
      FROM liga l JOIN spelare s ON s.id = l.id LEFT JOIN ligadag d ON d.id = l.id AND d.vecka = l.vecka
      WHERE l.vecka = ? AND l.nr IN (SELECT nr FROM liga WHERE vecka = ? ORDER BY nr LIMIT ? OFFSET ?)
      GROUP BY l.id ORDER BY poang DESC, dagar DESC, sist, l.nr`, v, v, LIGA, grupp * LIGA)
      .map((r) => ({ kod: r.kod, namn: r.namn, poang: r.poang, dagar: r.dagar, jag: r.id === id }));
    const i = rader.findIndex((r) => r.jag);
    return { vecka: v, grupp, slut: tom.slut, rader, plats: i < 0 ? null : i + 1 };
  }
  bort(id) {
    const r = this.rad('SELECT kod FROM spelare WHERE id = ?', id);
    if (r) { this.sql.exec('DELETE FROM vanner WHERE a = ? OR b = ?', r.kod, r.kod); this.sql.exec('DELETE FROM spelare WHERE id = ?', id); }
    this.sql.exec('DELETE FROM liga WHERE id = ?', id); this.sql.exec('DELETE FROM ligadag WHERE id = ?', id);
    this.sql.exec('DELETE FROM rekord WHERE id = ?', id); this.sql.exec('DELETE FROM banor WHERE id = ?', id);
    return { ok: true };
  }
  // egna hål: samma karta från samma spelare får samma kod; högst MAX_BANOR per spelare
  banaSpara(id, karta, slag, nu) {
    const jag = this.jag(id, nu);
    if (!jag) return { ok: false, fel: 'id' };
    const k = karta.join('\n'), fanns = this.rad('SELECT kod FROM banor WHERE id = ? AND karta = ?', id, k);
    if (this.rad('SELECT 1 AS x FROM banor_anmald WHERE karta = ?', k)) return { ok: false, fel: 'anmald' };
    if (fanns) { this.sql.exec('UPDATE banor SET slag = MIN(slag, ?) WHERE kod = ?', slag, fanns.kod); return { ok: true, kod: fanns.kod }; }
    const b = new Uint32Array(1); let kod = null;
    for (let i = 0; i < 200 && !kod; i++) { crypto.getRandomValues(b); const c = String(100000 + (b[0] % 900000)); if (!this.rad('SELECT 1 AS x FROM banor WHERE kod = ?', c)) kod = c; }
    if (!kod) return { ok: false, fel: 'full' };
    this.sql.exec('INSERT INTO banor (kod, id, karta, slag, t) VALUES (?, ?, ?, ?, ?)', kod, id, k, slag, nu);
    const n = this.rad('SELECT COUNT(*) AS n FROM banor WHERE id = ?', id).n;
    if (n > MAX_BANOR) this.sql.exec('DELETE FROM banor WHERE kod IN (SELECT kod FROM banor WHERE id = ? ORDER BY t LIMIT ?)', id, n - MAX_BANOR);
    return { ok: true, kod };
  }
  banaAnmal(id, kod, nu) {
    const r = this.rad('SELECT karta FROM banor WHERE kod = ?', kod);
    if (!r) return { ok: true };
    this.sql.exec('INSERT OR IGNORE INTO banor_anmald (karta, kod, av, t) VALUES (?, ?, ?, ?)', r.karta, kod, id, nu);
    this.sql.exec('DELETE FROM banor WHERE kod = ?', kod);
    return { ok: true };
  }
  banaHamta(kod) {
    const r = this.rad('SELECT b.karta, b.slag, s.namn FROM banor b LEFT JOIN spelare s ON s.id = b.id WHERE b.kod = ?', kod);
    if (!r) return { ok: false, fel: 'kod' };
    this.sql.exec('UPDATE banor SET spelad = spelad + 1 WHERE kod = ?', kod);
    return { ok: true, kod, karta: r.karta.split('\n'), slag: r.slag, namn: r.namn || 'Ranger' };
  }
  glomToken(tokens) { for (const t of tokens) this.sql.exec('UPDATE spelare SET token = NULL WHERE token = ?', t); }
  // installationer som varit tysta i ett halvår glöms helt (vi sparar inte mer än funktionen kräver),
  // och ligorna glöms efter ~5 veckor
  rensa(nu) {
    const gammal = isoVecka(new Date(nu - LIGA_KVAR).toISOString().slice(0, 10));
    this.sql.exec('DELETE FROM liga WHERE vecka < ?', gammal); this.sql.exec('DELETE FROM ligadag WHERE vecka < ?', gammal);
    this.sql.exec('DELETE FROM liga WHERE id IN (SELECT id FROM spelare WHERE sedd < ?)', nu - GLOM);
    this.sql.exec('DELETE FROM ligadag WHERE id IN (SELECT id FROM spelare WHERE sedd < ?)', nu - GLOM);
    this.sql.exec('DELETE FROM rekord WHERE id IN (SELECT id FROM spelare WHERE sedd < ?)', nu - GLOM);
    this.sql.exec('DELETE FROM banor WHERE id IN (SELECT id FROM spelare WHERE sedd < ?)', nu - GLOM);
    this.sql.exec('DELETE FROM vanner WHERE a IN (SELECT kod FROM spelare WHERE sedd < ?) OR b IN (SELECT kod FROM spelare WHERE sedd < ?)', nu - GLOM, nu - GLOM);
    this.sql.exec('DELETE FROM spelare WHERE sedd < ?', nu - GLOM);
  }
  // kom tillbaka: steg 1 efter 3 dagar utan besök, steg 2 efter 7, sedan tyst. Bara 17–20 i mottagarens egen tid.
  plan(nu, bara) {
    return this.rader(`SELECT kod, token, sprak, tz, sedd, tb FROM spelare WHERE token IS NOT NULL AND tb < 2 AND sedd < ?
      AND (tb_t IS NULL OR tb_t < ?) ORDER BY sedd LIMIT 2000`, nu - TB1, nu - TB1)
      .filter((r) => !bara || bara.includes(r.kod))
      .map((r) => ({ kod: r.kod, token: r.token, sprak: r.sprak, tz: r.tz, steg: nu - r.sedd >= TB2 ? 2 : 1, tb: r.tb }))
      .filter((r) => r.steg > r.tb)
      .filter((r) => { const h = lokal(nu, r.tz).h; return h >= 17 && h < 20; })
      .slice(0, PER_VARV);
  }
  // spärr för schemalagda jobbet: true för det första anropet per timme. Objektet kör ett anrop i taget och metoden
  // är synkron, så två samtidiga anrop kan inte båda få true.
  varv(nu, k) {
    const r = this.rad('SELECT v FROM meta WHERE k = ?', k);
    if (r && nu - r.v < VARV) return false;
    this.sql.exec('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)', k, nu);
    return true;
  }
  varvSenast(k) { return this.rad('SELECT v FROM meta WHERE k = ?', k)?.v ?? null; }
  varvNoll(k) { this.sql.exec('DELETE FROM meta WHERE k = ?', k); }
  tbKlart(lista, nu) { for (const p of lista) this.sql.exec('UPDATE spelare SET tb = ?, tb_t = ? WHERE kod = ?', p.steg, nu, p.kod); }
}
