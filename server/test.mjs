// Test av alla vägar mot den driftsatta servern (putteringpines.8bitcat.io) eller en lokal (PINES_SERVER=http://127.0.0.1:8787
// med `npx wrangler dev`). Skapar låtsasinstallationer, provar kontraktet och städar bort dem med /bort.
// Kompispushen torrkörs (inget skickas); en riktig push går till en påhittad pushkod, och Apple ska svara
// BadDeviceToken (= nyckeln och JWT:n godtas, koden är okänd).
// Veckoligan provas i innevarande vecka; testinstallationerna tas bort efteråt och lämnar inga luckor i grupperna.
// Testnyckeln läses ur C:/Users/palss/.secrets/pines-test.txt (eller PINES_TEST_NYCKEL) och skrivs aldrig ut.
//   node server/test.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';

const URL_ = process.env.PINES_SERVER || 'https://putteringpines.8bitcat.io';
const nyckel = process.env.PINES_TEST_NYCKEL || fs.readFileSync('C:/Users/palss/.secrets/pines-test.txt', 'utf8').trim();
const post = async (p, body) => { const r = await fetch(URL_ + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };
const get = async (p) => { const r = await fetch(URL_ + p); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };
let fel = 0;
const check = (ok, what) => { console.log((ok ? 'OK   ' : 'FEL  ') + what); if (!ok) fel++; };

const H = 3600e3, DAG = 24 * H;
const nu = Date.now(), utcH = new Date(nu).getUTCHours();
// söndag efter 20:00 UTC är veckans turnering stängd: spela då «i morgon» (servern godtar UTC-dagen ± 1)
const stangd = new Date(nu).getUTCDay() === 0 && utcH >= 20, idag = new Date(nu + (stangd ? DAG : 0)).toISOString().slice(0, 10);
const TZ_DAG = (utcH - 12) * 60;                       // klockan är 12 hos mottagaren
const TZ_NATT = (utcH - (utcH >= 11 ? 23 : 2)) * 60;    // klockan är 23 eller 02 hos mottagaren
const tok = () => crypto.randomBytes(32).toString('hex');
const igar = new Date(nu - DAG).toISOString().slice(0, 10);
function isoVecka(dag) {
  const d = Date.parse(dag + 'T00:00:00Z'), tor = d + (3 - (new Date(d).getUTCDay() + 6) % 7) * DAG, ar = new Date(tor).getUTCFullYear();
  return `${ar}-W${String(Math.floor((tor - Date.UTC(ar, 0, 1)) / DAG / 7) + 1).padStart(2, '0')}`;
}
const VECKA = isoVecka(idag), SPOK = '1200,830;450,310;0,95';
const liga = (x, v = VECKA) => get(`/liga?id=${x.id}${v ? `&vecka=${v}` : ''}`);
const alla = [];
const ny = async (namn, sprak, tz, token) => {
  const id = crypto.randomUUID(); alla.push(id);
  const r = await post('/reg', { id, namn, sprak, tz, ...(token ? { token } : {}), rang: 1, streak: 2 });
  return { id, namn, kod: r.kod, token };
};

try {
  // ---- grunden ----
  const rot = await fetch(URL_ + '/');
  check(rot.status === 200 && (await rot.text()).includes('Puttering Pines'), 'GET / svarar 200 med en rad text');
  const A = await ny('Foggy Owl', 'sv', TZ_DAG, tok());
  const B = await ny('Amber Fox', 'en', TZ_DAG, tok());
  const C = await ny('Quiet Heron', 'en', TZ_NATT, tok());
  const D = await ny('Dusty Badger', 'en', 'Europe/Stockholm');
  const E = await ny('Velvet Moth', 'sv', TZ_DAG, tok());
  check([A, B, C, D, E].every((x) => /^\d{6}$/.test(x.kod)), `/reg ger sexsiffriga koder (${[A, B, C, D, E].map((x) => x.kod).join(', ')})`);
  check(new Set([A, B, C, D, E].map((x) => x.kod)).size === 5, 'koderna är unika');
  check((await post('/reg', { id: A.id, namn: 'Foggy Owl', sprak: 'sv', tz: TZ_DAG })).kod === A.kod, '/reg igen: samma kod för samma id');
  check((await post('/reg', { id: 'x', namn: 'A' })).status === 400, '/reg med trasigt id nekas');
  check((await post('/reg', { id: A.id, token: 'xyz' })).status === 400, '/reg med trasig pushkod nekas');
  check((await post('/reg', { id: A.id, namn: '<b>Foggy</b> Owl!!' })).kod === A.kod, '/reg tvättar smeknamnet');

  // ---- kompisar ----
  const v1 = await post('/van', { id: A.id, kod: B.kod });
  check(v1.ok && v1.vanner.length === 1 && v1.vanner[0].kod === B.kod && v1.vanner[0].namn === 'Amber Fox', '/van: A lägger till B och får listan');
  const bl = await get(`/vanner?id=${B.id}`);
  check(bl.kod === B.kod && bl.vanner.length === 1 && bl.vanner[0].kod === A.kod, 'relationen är ömsesidig (B ser A)');
  check(bl.vanner[0].namn === 'bFoggyb Owl', `smeknamnet är tvättat («${bl.vanner[0].namn}»)`);
  await post('/reg', { id: A.id, namn: 'Foggy Owl' });
  const f1 = await post('/van', { id: A.id, kod: '000000' });
  check(f1.ok === false && f1.fel === 'kod', "/van med fel kod → { ok:false, fel:'kod' }");
  check((await post('/van', { id: A.id, kod: A.kod })).fel === 'egen', "/van med egen kod → fel:'egen'");
  check((await post('/van', { id: crypto.randomUUID(), kod: A.kod })).fel === 'id', "/van från okänt id → fel:'id'");
  check((await post('/van', { id: A.id, kod: C.kod })).ok && (await post('/van', { id: A.id, kod: D.kod })).ok, 'A lägger till C och D');
  check((await post('/van', { id: B.id, kod: E.kod })).ok, 'B lägger till E');
  check((await post('/van', { id: A.id, kod: B.kod })).vanner.length === 3, '/van två gånger ger ingen dubblett');
  const al = await get(`/vanner?id=${A.id}&dag=${idag}`);
  check(al.kod === A.kod && al.vanner.length === 3, 'GET /vanner: A har tre kompisar');
  const b0 = al.vanner.find((x) => x.kod === B.kod);
  check(b0 && b0.inne === true && b0.idag === null && b0.rang === 1 && b0.streak === 2, 'kompisraden: namn, rang, streak, idag = null, inne = true');
  check((await get('/vanner?id=kort')).status === 400, 'GET /vanner med trasigt id nekas');
  const ok0 = await get(`/vanner?id=${crypto.randomUUID()}`);
  check(ok0.kod === null && Array.isArray(ok0.vanner) && ok0.vanner.length === 0, 'GET /vanner med okänt id: tom lista');

  // ---- dagens hål + kompispush (torrkörd) ----
  check((await post('/dag', { id: A.id, dag: '2020-01-01', slag: 3, par: 3, poang: 5 })).fel === 'dag', "/dag med fel datum → fel:'dag'");
  check((await post('/dag', { id: A.id, dag: idag, stjarnor: 3, tips: 0 })).fel === 'slag', "/dag utan slag → fel:'slag'");
  const d1 = await post('/dag', { id: A.id, dag: idag, slag: 3, par: 3, poang: 5, spok: SPOK, streak: 5, rang: 2, stjarnor: 3, tips: 1, nyckel, torr: true });
  const till = (d1.push || []).map((x) => x.kod);
  check(d1.ok && till.includes(B.kod), 'A spelar dagens hål: B (vaken, har pushkod, inte spelat) får push');
  check(!till.includes(C.kod), 'C får ingen push (tysta timmar 22–08 hos C)');
  check(!till.includes(D.kod), 'D får ingen push (ingen pushkod)');
  const pB = (d1.push || []).find((x) => x.kod === B.kod);
  check(pB?.typ === 'van' && pB?.text === "Foggy Owl played today's hole in 3. Can you beat it?", `engelsk text till B: «${pB?.text}» (${pB?.typ})`);
  const bl2 = await get(`/vanner?id=${B.id}&dag=${idag}`);
  const a2 = bl2.vanner.find((x) => x.kod === A.kod);
  check(a2 && a2.idag && a2.idag.slag === 3 && a2.idag.par === 3 && a2.idag.poang === 5 && a2.idag.spok === SPOK && a2.idag.t > 0 && a2.streak === 5 && a2.rang === 2,
    'B ser A:s resultat i dag (slag, par, poäng, spökboll, t) + streak och rang');
  const d2 = await post('/dag', { id: A.id, dag: idag, slag: 1, par: 3, poang: 9, spok: '1,1', nyckel, torr: true });
  check(d2.ok && d2.push.length === 0, '/dag en gång till samma dag: ingen ny push');
  check((await get(`/vanner?id=${B.id}&dag=${idag}`)).vanner.find((x) => x.kod === A.kod).idag.slag === 3, '… och första resultatet står kvar');
  const d3 = await post('/dag', { id: E.id, dag: idag, slag: 99, par: 1, poang: 50, spok: 'drop table', nyckel, torr: true });
  check(d3.ok && d3.push.length === 0, 'E spelar också: B får ingen andra kompispush samma dag');
  const e3 = (await get(`/vanner?id=${B.id}&dag=${idag}`)).vanner.find((x) => x.kod === E.kod)?.idag;
  check(e3 && e3.slag === 20 && e3.par === 2 && e3.poang === 9 && e3.spok === null, `värdena kläms och en trasig spökboll sparas som null (${JSON.stringify(e3)})`);
  const d4 = await post('/dag', { id: B.id, dag: idag, slag: 2, par: 3, poang: 7, spok: SPOK, nyckel, torr: true });
  const pA = d4.push?.find((x) => x.kod === A.kod), pE = d4.push?.find((x) => x.kod === E.kod);
  check(d4.ok && d4.push.length === 2 && pA?.typ === 'slagen' && pE?.typ === 'slagen', 'B spelar på 2: A (3) och E (20) är slagna och får push');
  check(pA?.text === 'Amber Fox slog ditt resultat på dagens hål – tävla mot spökbollen!', `svensk «slagen»-text till A: «${pA?.text}»`);
  // F (sv) och G (en) är kompisar och har pushkod båda två
  const F = await ny('Misty Wren', 'sv', TZ_DAG, tok());
  const G = await ny('Copper Hare', 'en', TZ_DAG, tok());
  await post('/van', { id: G.id, kod: F.kod });
  const d5 = await post('/dag', { id: G.id, dag: idag, slag: 4, par: 3, poang: 3, nyckel, torr: true });
  check(d5.push?.[0]?.text === 'Copper Hare klarade dagens hål på 4 slag. Slår du det?', `svensk text till F: «${d5.push?.[0]?.text}»`);
  const d6 = await post('/dag', { id: F.id, dag: idag, slag: 5, par: 3, poang: 2, nyckel, torr: true });
  check(d6.ok && d6.push.length === 0, 'F spelar på 5: G (4) är inte slagen → ingen push');
  const d7 = await post('/dag', { id: F.id, dag: idag, slag: 5, par: 3, poang: 2 });
  check(d7.ok === true, '/dag utan testnyckel svarar { ok }');
  // smeknamn saknas → «Ranger»
  const R = { id: crypto.randomUUID() }; alla.push(R.id);
  await post('/reg', { id: R.id, sprak: 'en', tz: 0 });
  await post('/van', { id: R.id, kod: G.kod });
  check((await get(`/vanner?id=${G.id}`)).vanner.some((x) => x.namn === 'Ranger'), 'smeknamn saknas → «Ranger»');

  // ---- rekord på parkens hål (s5): kompisarnas spökbollar + push när en kompis slår ditt rekord ----
  const HN = ['Stone Steps', 'Stenstegen'];
  const h1 = await post('/hal', { id: A.id, hal: 'm3', slag: 3, spok: SPOK, hn: HN, nyckel, torr: true });
  check(h1.ok && h1.rekord === true && h1.push.length === 0, '/hal: A sätter sitt första rekord på m3 (ingen att slå)');
  const h2 = await post('/hal', { id: B.id, hal: 'm3', slag: 4, spok: SPOK, hn: HN, nyckel, torr: true });
  check(h2.ok && h2.rekord && h2.push.length === 0, 'B gör 4: A (3) är bättre → ingen push');
  const h3 = await post('/hal', { id: B.id, hal: 'm3', slag: 2, spok: '10,500', hn: HN, nyckel, torr: true });
  const rA = h3.push?.find((x) => x.kod === A.kod);
  check(h3.ok && h3.rekord && rA?.text === 'Amber Fox slog ditt rekord på Stenstegen (2 slag). Tävla mot spökbollen!', `B gör 2: A får push på svenska («${rA?.text}»)`);
  const h4 = await post('/hal', { id: B.id, hal: 'm3', slag: 2, hn: HN, nyckel, torr: true });
  check(h4.ok && h4.rekord === false && h4.push.length === 0, 'lika bra igen: inget nytt rekord');
  const rk = await get(`/rekord?id=${A.id}&hal=m3`);
  check(rk.ok && rk.rader.length === 1 && rk.rader[0].kod === B.kod && rk.rader[0].slag === 2 && rk.rader[0].spok === '10,500', 'GET /rekord: A ser B:s bästa (2) med spökbollen');
  const h5 = await post('/hal', { id: B.id, hal: 'm3', slag: 1, hn: HN, nyckel, torr: true });
  check(h5.ok && h5.rekord && h5.push.length === 0, 'B gör 1: A var redan slagen → ingen ny push');
  const h6 = await post('/hal', { id: A.id, hal: 'm3', slag: 1, hn: HN, nyckel, torr: true });
  check(h6.ok && h6.rekord && h6.push.length === 0, 'A gör 1: B (1) är inte slagen (lika) → ingen push');
  check((await post('/hal', { id: A.id, hal: 'x', slag: 2 })).fel === 'hal', "/hal med trasigt hål → fel:'hal'");
  check((await get(`/rekord?id=${A.id}&hal=DROP`)).status === 400, 'GET /rekord med trasigt hål nekas');
  check((await get(`/rekord?id=${A.id}&hal=b9`)).rader.length === 0, 'GET /rekord på ett hål ingen spelat: tom lista');

  // ---- egna hål (s8): spara en karta, få en kod, hämta den
  const KARTA = ['########################', '########################', ...Array(8).fill('###..................###'), '###....S......m...O..###', ...Array(3).fill('###..wwww.....LL.....###'), '########################', '########################'];
  // en unik karta per körning (en anmäld karta kan aldrig delas igen): en sten på ett slumpat ställe
  for (let n = 0; n < 3; n++) { const x = 3 + Math.floor(Math.random() * 18), y = 2 + Math.floor(Math.random() * 7); KARTA[y] = KARTA[y].slice(0, x) + 'o' + KARTA[y].slice(x + 1); }
  const e1 = await post('/bana', { id: A.id, karta: KARTA, slag: 3 });
  check(e1.ok && /^\d{6}$/.test(e1.kod || ''), `/bana: A delar ett eget hål och får koden ${e1.kod}`);
  check(e1.kod && (await post('/bana', { id: A.id, karta: KARTA, slag: 2 })).kod === e1.kod, 'samma karta igen: samma kod');
  const e2 = await get(`/bana?kod=${e1.kod}`);
  check(e2.ok && e2.karta?.join('') === KARTA.join('') && e2.slag === 2 && e2.namn === 'Foggy Owl', `GET /bana: kartan, skaparens bästa (2) och namnet («${e2.namn}»)`);
  check((await post('/bana', { id: A.id, karta: KARTA.map((r) => r.replace('O', '.')), slag: 3 })).fel === 'karta', 'karta utan hål nekas');
  check((await post('/bana', { id: A.id, karta: KARTA.map((r, i) => (i === 5 ? '.' + r.slice(1) : r)), slag: 3 })).fel === 'karta', 'karta med öppen kant nekas');
  check((await post('/bana', { id: A.id, karta: KARTA.map((r, i) => (i === 5 ? r.replace('..', 'RX') : r)), slag: 3 })).fel === 'karta', 'okända tecken nekas');
  check((await post('/bana', { id: 'ej-registrerad-0000000000', karta: KARTA, slag: 3 })).fel === 'id', 'oregistrerad installation: fel id');
  check((await get('/bana?kod=000001')).fel === 'kod', 'okänd kod: fel kod');
  check((await post('/bana/anmal', { id: B.id, kod: e1.kod })).ok, 'B anmäler hålet');
  check((await get(`/bana?kod=${e1.kod}`)).fel === 'kod', 'ett anmält hål går inte att hämta');
  check((await post('/bana', { id: A.id, karta: KARTA, slag: 3 })).fel === 'anmald', 'samma karta kan inte delas igen efter en anmälan');
  const lb = await fetch(`${URL_}/b/${e1.kod}`), lbt = await lb.text();
  check(lb.status === 200 && lbt.includes(`putteringpines://bana/${e1.kod}`) && lbt.includes('hole I built'), 'GET /b/<kod>: landningssida som öppnar hålet i spelet');

  // ---- veckoturneringen ----
  const la = await liga(A);
  const ra = la.rader?.find((x) => x.jag);
  check(la.vecka === VECKA && Number.isInteger(la.grupp) && la.plats >= 1 && ra?.kod === A.kod && ra.namn === 'Foggy Owl' && ra.poang === 5 && ra.dagar === 1,
    `GET /liga: A är med i ${la.vecka} grupp ${la.grupp}, plats ${la.plats}, 5 poäng på 1 dag (första resultatet räknas)`);
  const sl = new Date(la.slut);
  check(sl.getUTCDay() === 0 && sl.getUTCHours() === 20 && sl.getUTCMinutes() === 0 && isoVecka(sl.toISOString().slice(0, 10)) === VECKA, `slut = söndag 20:00 UTC (${sl.toISOString()})`);
  check(la.rader.every((x, i, l) => i === 0 || l[i - 1].poang > x.poang || (l[i - 1].poang === x.poang && l[i - 1].dagar >= x.dagar)), 'raderna är sorterade på poäng och sedan dagar');
  check(la.rader.every((x) => Object.keys(x).sort().join() === 'dagar,jag,kod,namn,poang'), 'raderna visar kod, namn, poäng, dagar, jag (inget id)');
  // ett köat resultat från i går räknas (om i går är samma vecka), annars är förra veckan stängd
  await post('/dag', { id: A.id, dag: igar, slag: 2, par: 3, poang: 3, nyckel, torr: true });
  if (isoVecka(igar) === VECKA) {
    const r2 = (await liga(A)).rader.find((x) => x.jag);
    check(r2.poang === 8 && r2.dagar === 2, `i går räknas också: ${r2.poang} poäng på ${r2.dagar} dagar`);
  } else {
    const lf = await liga(A, isoVecka(igar));
    check(lf.vecka === isoVecka(igar) && lf.grupp === null && lf.plats === null, `förra veckan (${lf.vecka}) är stängd efter söndag 20:00: inget resultat räknas`);
  }
  const lfg = await liga(A, isoVecka(new Date(nu - 14 * DAG).toISOString().slice(0, 10)));
  check(lfg.grupp === null && lfg.rader.length === 0 && lfg.plats === null && lfg.slut < nu, 'en vecka utan spel: grupp null, tomma rader, plats null, slut');
  const ld = await liga(D, '');
  check(/^\d{4}-W\d{2}$/.test(ld.vecka || '') && ld.grupp === null && ld.rader.length === 0 && ld.plats === null && ld.slut > 0, `utan vecka: innevarande vecka i spelarens tidszon (${ld.vecka}); D har inte spelat → tom`);
  check((await get(`/liga?id=${A.id}&vecka=2026-51`)).status === 400 && (await get(`/liga?id=${A.id}&vecka=2025-W53`)).status === 400, 'trasig vecka → 400');
  const lo = await get(`/liga?id=${crypto.randomUUID()}`);
  check(lo.fel === 'id' && lo.grupp === null && Array.isArray(lo.rader), "okänt id → fel:'id' och tom tabell");
  check((await get('/liga?id=kort')).status === 400, 'GET /liga med trasigt id nekas');

  // ---- ta bort en kompis ----
  check((await post('/van/bort', { id: A.id, kod: B.kod })).ok, '/van/bort svarar ok');
  check(!(await get(`/vanner?id=${A.id}`)).vanner.some((x) => x.kod === B.kod) && !(await get(`/vanner?id=${B.id}`)).vanner.some((x) => x.kod === A.kod), '… och relationen är borta åt båda håll');

  // ---- högst 30 kompisar ----
  const M = await ny('Crowded Raven', 'en', TZ_DAG);
  const manga = await Promise.all(Array.from({ length: 31 }, (_, i) => ny('Extra Rook', 'en', TZ_DAG)));
  let sista = null;
  for (const x of manga) sista = await post('/van', { id: x.id, kod: M.kod });
  check(sista.ok === false && sista.fel === 'full' && (await get(`/vanner?id=${M.id}`)).vanner.length === 30, "den 31:a kompisen nekas (fel:'full'), listan har 30");

  // ---- ligor om 30: 32 nya spelare i tur och ordning ----
  for (const x of [M, ...manga]) await post('/dag', { id: x.id, dag: idag, slag: 4, par: 3, poang: 1, nyckel, torr: true });
  const lg = await Promise.all([M, ...manga].map((x) => liga(x)));
  const grupper = lg.map((x) => x.grupp), storst = Math.max(...grupper);
  check(lg.every((x) => x.rader.length <= 30 && x.rader.some((r) => r.jag) && x.plats >= 1), 'ingen grupp har fler än 30, och var och en hittar sig själv');
  check(grupper.every((g, i) => i === 0 || g >= grupper[i - 1]) && new Set(grupper).size >= 2, `grupperna fylls i tur och ordning (${[...new Set(grupper)].join(', ')})`);
  check(lg.filter((x) => x.grupp < storst).every((x) => x.rader.length === 30), 'alla grupper utom den sista är fulla (30)');

  // ---- kom tillbaka-push (torrkörning av cronens plan, bara testkoderna) ----
  // F (pushkod, klockan 12 hos F nu) hörs inte av. Planen provas vid 17:30 hos F efter 3, 7 och 10 dagar.
  const kl1730 = (dagar) => { const t = new Date(nu + dagar * DAG); t.setUTCHours(0, 30, 0, 0); return t.getTime() + ((17 + TZ_DAG / 60 + 24) % 24) * H + DAG; };
  const koder = [F.kod, D.kod]; // D har ingen pushkod och ska aldrig vara med
  const plan = async (vid) => (await post('/test/tillbaka', { nyckel, nu: vid, koder })).plan || [];
  check((await plan(nu + H)).length === 0, 'nyss sedd: ingen kom tillbaka-push');
  check((await plan(kl1730(3) + 5 * H)).length === 0, 'efter 3 dagar men 22:30 hos mottagaren: ingen push');
  const p3 = await plan(kl1730(3));
  check(p3.length === 1 && p3[0].kod === F.kod && p3[0].steg === 1 && p3[0].text === 'Mossfolket har ett nytt hål redo åt dig.', `efter 3 dagar, 17:30: en push till F på svenska («${p3[0]?.text}»)`);
  check((await plan(kl1730(4))).length === 0, 'dagen efter: ingen ny push');
  const p7 = await plan(kl1730(7));
  check(p7.length === 1 && p7[0].kod === F.kod && p7[0].steg === 2 && p7[0].text.includes('tallarna'), `efter 7 dagar: den andra (sista) pushen («${p7[0]?.text}»)`);
  check((await plan(kl1730(11))).length === 0 && (await plan(kl1730(20))).length === 0, 'sedan tyst (dag 11 och dag 20)');
  check((await post('/test/tillbaka', { nyckel: 'fel', nu, koder })).status === 403, 'fel testnyckel nekas');
  await post('/reg', { id: F.id });
  const pN = await plan(kl1730(3));
  check(pN.length === 1 && pN[0].kod === F.kod && pN[0].steg === 1, 'ett besök nollställer räknaren (3-dagarspushen kan gå igen)');

  // ---- schemalagda jobbet utan cron: timspärren ----
  const varv = (vid, extra = {}) => post('/test/varv', { nyckel, nu: vid, ...extra });
  const v0 = await varv(nu, { nollstall: true });
  const samtidiga = await Promise.all(Array.from({ length: 5 }, () => varv(nu)));
  check(v0.korde === true && samtidiga.every((x) => x.korde === false), 'timspärren: första anropet kör, fem samtidiga efter det kör inte');
  const s2 = await Promise.all(Array.from({ length: 5 }, () => varv(nu + 61 * 60e3)));
  check(s2.filter((x) => x.korde).length === 1, 'efter en timme: av fem samtidiga anrop kör exakt ett');
  check((await varv(nu + 90 * 60e3)).korde === false && (await varv(nu + 122 * 60e3)).korde === true, '30 min senare: nej; 61 min senare: ja');
  const sen = (await varv(nu + 122 * 60e3)).senast;
  check(typeof sen === 'number' && Date.now() - sen < 61 * 60e3, `det riktiga jobbet har körts den senaste timmen (${sen ? new Date(sen).toISOString() : sen})`);

  // ---- APNs på riktigt (påhittad pushkod) ----
  const a = (await post('/test/skicka', { nyckel, token: tok() })).apple || {};
  check(a.status === 400 && a.reason === 'BadDeviceToken', `Apple godtar nyckeln och JWT:n (svar ${a.status} ${a.reason})`);

  // ---- landningssidan och CORS ----
  const ls = await fetch(`${URL_}/v/${A.kod}`), html = await ls.text();
  check(ls.status === 200 && html.includes(`putteringpines://v/${A.kod}`) && html.includes('Open Puttering Pines') && html.includes('https://apps.apple.com/app/id6846880556') && html.includes('Play Puttering Pines with me') && html.includes('#1b2a1f'),
    'GET /v/<kod>: landningssida (skogsfärger) med knappen och App Store-länken');
  check((await fetch(`${URL_}/v/abc`)).status === 404, 'GET /v/<trasig kod> → 404');
  const o1 = await fetch(URL_ + '/reg', { method: 'OPTIONS', headers: { origin: 'capacitor://localhost', 'access-control-request-method': 'POST' } });
  check(o1.headers.get('access-control-allow-origin') === 'capacitor://localhost', 'CORS: capacitor://localhost släpps in');
  const o2 = await fetch(`${URL_}/vanner?id=${A.id}`, { headers: { origin: 'https://putteringpines.8bitcat.io' } });
  check(o2.headers.get('access-control-allow-origin') === 'https://putteringpines.8bitcat.io', 'CORS: https://putteringpines.8bitcat.io släpps in');
  const o3 = await fetch(`${URL_}/vanner?id=${A.id}`, { headers: { origin: 'https://exempel.se' } });
  check(!o3.headers.get('access-control-allow-origin'), 'CORS: annan avsändare släpps inte in');
  check((await post('/finnsinte', { id: A.id })).status === 404, 'okänd adress → 404');
} catch (e) { check(false, 'testet kraschade: ' + (e?.stack || e)); }

// ---- städning ----
const st = await Promise.all(alla.map((id) => post('/bort', { id })));
check(st.every((r) => r.ok), `städat: ${alla.length} låtsasinstallationer borttagna`);
const kvar = await Promise.all(alla.slice(0, 5).map((id) => get(`/vanner?id=${id}`)));
const kvarL = await Promise.all(alla.slice(0, 5).map((id) => get(`/liga?id=${id}&vecka=${VECKA}`)));
check(kvar.every((r) => r.kod === null) && kvarL.every((r) => r.fel === 'id' && r.grupp === null), '… och de finns inte kvar (inte heller i ligan)');
console.log(fel ? `SERVERTEST UNDERKÄNT (${fel})` : 'SERVERTEST GODKÄNT');
process.exit(fel ? 1 : 0);
