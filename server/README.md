# Puttering Pines – servern

`https://putteringpines.8bitcat.io` · Cloudflare Worker `putteringpines` + en SQLite-Durable Object (`Hub`), utan cron.
Gratisnivån, ingen kostnad. Koden: [src/index.js](src/index.js). Klienten: [../js/vanner.js](../js/vanner.js).

Servern gör fyra saker: kompisar via sexsiffrig kod, dagens hål (resultat + spökboll, så att kompisar kan jämföra och
tävla mot varandras boll), veckoturneringen (ligor om 30) och push (kompispush + kom tillbaka-push). Inget konto,
ingen inloggning, inga namn som spelaren skriver själv.

## Kontraktet

JSON in och ut. CORS släpper in `capacitor://localhost`, `https://putteringpines.8bitcat.io` och `http://localhost[:port]`
(utveckling). Fel svarar `{ ok:false, fel:'…' }`. Klienten ska tåla att servern inte svarar.

| Väg | In | Ut |
|---|---|---|
| `POST /reg` | `{ id, namn, sprak, tz, token?, rang?, streak? }` | `{ kod }` |
| `POST /van` | `{ id, kod }` | `{ ok:true, vanner:[…] }` eller `{ ok:false, fel }` |
| `POST /van/bort` | `{ id, kod }` | `{ ok }` |
| `GET /vanner?id=&dag=` | | `{ kod, vanner:[…] }` |
| `POST /dag` | `{ id, dag, slag, par, poang, spok, streak?, rang? }` | `{ ok }` |
| `GET /liga?id=&vecka=` | | `{ vecka, grupp, slut, rader:[{ kod, namn, poang, dagar, jag }], plats }` |
| `POST /hal` | `{ id, hal, slag, spok, hn:[en, sv] }` – mitt bästa på ett av parkens hål (`hal` = `m3`, `r9` …) | `{ ok, rekord }` (`rekord` = det var en förbättring och sparades) |
| `GET /rekord?id=&hal=` | | `{ ok, rader:[{ kod, namn, slag, spok }] }` – kompisarnas bästa på hålet, bäst först, högst 30 |
| `POST /bana` | `{ id, karta:[rader], slag }` – ett eget hål som sänkts i provrundan | `{ ok, kod }` (sex siffror; samma karta ger samma kod) |
| `GET /bana?kod=` | | `{ ok, kod, karta, slag, namn }` – hålet och byggarens smeknamn, eller `fel:'kod'` |
| `POST /bana/anmal` | `{ id, kod }` – anmäl ett delat hål | `{ ok }` – hålet tas bort direkt, och samma karta kan inte delas igen (`fel:'anmald'`) |
| `GET /b/<kod>` | | landningssida för ett delat hål → `putteringpines://bana/<kod>` + App Store-länk |
| `POST /bort` | `{ id }` | `{ ok }` – tar bort allt om installationen |
| `GET /v/<kod>` | | landningssida (skogsfärger, «Play Puttering Pines with me») med «Open Puttering Pines» → `putteringpines://v/<kod>` + App Store-länk |
| `GET /` | | 200, en rad text |

- **`id`** är installationens slumpade uuid (16–64 tecken, `0-9A-Za-z-`). Den som har id:t är spelaren, så det
  visas aldrig för någon annan. Trasigt id → 400 `fel:'id'`.
- **`/reg`** ger en sexsiffrig kod som är unik och stabil per id, och noterar «senast sedd». Alla fält utom `id`
  får utelämnas vid senare anrop (då står det gamla kvar).
  - `namn`: smeknamnet ur spelets lista. Servern släpper bara igenom bokstäver, siffror, mellanslag, `'`, `.`, `-`
    och högst 24 tecken. Saknas det blir det «Ranger».
  - `sprak`: `sv` eller `en` (allt annat blir `en`).
  - `tz`: IANA-namn («Europe/Stockholm») eller `getTimezoneOffset()` i minuter.
  - `token`: APNs-enhetskoden (hex). Utelämnad = oförändrad, `null`/`''` = notiserna avstängda. En pushkod hör till
    en installation åt gången. Trasig kod → 400 `fel:'token'`.
  - `rang`: tal eller kort text. `streak`: heltal.
- **`/van`** gör relationen ömsesidig. `fel:'kod'` = koden finns inte, `'egen'` = din egen kod, `'full'` = någon av
  er har redan 30 kompisar, `'id'` = du har inte anropat `/reg` än.
- **`/vanner`** – varje kompis: `{ kod, namn, rang, streak, idag, inne }`.
  - `idag` = `{ slag, par, poang, spok, t }` om kompisen spelat dagens hål för dagen `dag`, annars `null`.
    `t` är när resultatet kom in (ms). Utelämnas `dag` används dagens datum i din tidszon.
  - `inne` = hördes av de senaste 5 minuterna.
  - Okänt id → `{ ok:false, fel:'id', kod:null, vanner:[] }`.
- **`/dag`** – `dag` är spelarens kalenderdag `YYYY-MM-DD` och måste vara serverns UTC-datum ± 1, annars `fel:'dag'`.
  Första resultatet per dag gäller; ett anrop till samma dag ändrar bara streak och rang.
  - `slag` krävs (saknas → `fel:'slag'`). Värdena kläms: slag 1–20, par 2–6 (utelämnat = `null`), poang 0–9.
  - `spok` = spökbollen, slagen som `«vinkelMilli,kraftMilli;…»` (`^[0-9,;]{1,400}$`). Annat sparas som `null`.
  - Gamla fält (`stjarnor`, `tips`, `ledtradar`) godtas men används inte.
- **`/liga`** – veckoturneringen. `vecka` = ISO-vecka `YYYY-Www` (t.ex. `2026-W51`); utelämnad = innevarande vecka
  i spelarens tidszon. Trasig vecka → 400 `fel:'vecka'`. Förra veckan hämtas med samma väg (priser).
  - Första `/dag` i en vecka (veckan räknas ur `dag`) tar in spelaren i veckans liga. Grupperna fylls i den ordning
    man kom in, 30 åt gången: `grupp = floor(plats i ordningen / 30)`, räknad bland dem som finns kvar.
  - Veckans poäng = summan av `poang` för veckans dagar (första resultatet per dag, även ett köat från i går).
  - `slut` = söndag 20:00 UTC (ms). Resultat som kommer in efter det räknas inte i den veckan.
  - `rader` = gruppens spelare, sorterade på poäng, sedan antal dagar, sedan den som nådde poängen först.
    `plats` = min plats (1-baserad). Inte med den veckan → `{ vecka, grupp:null, slut, rader:[], plats:null }`.
    Okänt id → samma sak plus `ok:false, fel:'id'`.
- **`/bana`** – egna hål. `karta` är 12–36 rader med exakt 24 tecken ur `#.swLmoSO`, ett `S` och ett `O`, och kanten
  är skog (`#`). Annat → 400 `fel:'karta'`. `slag` kläms till 1–20. Högst 30 hål per installation (`fel:'full'`).
  Ingen fritext: hålet visas som «<smeknamn>s hål». `spelad` räknas upp vid varje `GET`.

## Push

Pushens data: `{ djup: 'dagens', typ: 'van' | 'slagen' | 'tillbaka' }`, och för rekordpushen `{ djup: 'hal', hal, typ: 'rekord' }`, titel «Puttering Pines». Språk efter mottagaren.

- **Kompispush** (vid första `/dag` för dagen), till kompisar med pushkod:
  - som inte spelat dagens hål än (`typ:'van'`): «{namn} played today's hole in {slag}. Can you beat it?» /
    «{namn} klarade dagens hål på {slag} slag. Slår du det?»
  - som redan spelat och fick fler slag (`typ:'slagen'`): «{namn} just beat your score on today's hole — race their
    ghost ball!» / «{namn} slog ditt resultat på dagens hål – tävla mot spökbollen!»
  - Högst en per mottagare och dag (mottagarens datum), aldrig 22–08 i mottagarens tid.
- **Rekordpush** (vid `/hal` med nytt rekord), till kompisar med pushkod vars rekord på hålet var sämre än det nya
  men inte redan slaget av mitt förra (`typ:'rekord'`): «{namn} just beat your best on {hål} ({slag} strokes). Race their
  ghost ball!» / «{namn} slog ditt rekord på {hål} ({slag} slag). Tävla mot spökbollen!». Högst en per mottagare och
  dag, aldrig 22–08. Appen öppnar då just det hålet med kompisens spökboll.
- **Kom tillbaka** (schemalagda jobbet, se nedan): en gång efter 3 dagar utan besök och en gång efter 7, sedan tyst
  tills spelaren öppnar spelet igen. Skickas 17–20 i mottagarens tid, högst 40 per varv.
  Efter 3 dagar: «The moss folk have a new hole ready for you.» / «Mossfolket har ett nytt hål redo åt dig.»
  Efter 7: «The pines are quiet without you. Your putter is waiting by the mossy creek.» / «Det är tyst bland tallarna
  utan dig. Puttern väntar vid den mossiga bäcken.»
- Svarar Apple 410, `BadDeviceToken` eller `Unregistered` tas pushkoden bort.

## Schemalagda jobbet – utan cron

Kontot har nått gratisnivåns gräns på 5 cron, så `wrangler.toml` har ingen `[triggers]`. Jobbet (kom tillbaka-push +
rensning av gamla installationer och ligor) körs i stället av vanliga anrop: varje anrop frågar Hubben (varje isolat
högst var 5:e minut), och Hubben svarar «kör» för högst ett anrop i timmen (`meta.cron` = senaste körningen). Hubben
kör ett anrop i taget, så två samtidiga anrop kan inte båda starta jobbet. Jobbet körs i `ctx.waitUntil` och gör som
mest 40 push + 4 anrop till Hubben (gratisnivåns gräns är 50 utgående anrop). Tysta timmarna och «en gång» gäller
som förut. Om ingen använder appen en timme körs inget, och då behövs inte heller någon kom tillbaka-push.
`scheduled()` finns kvar, så en cron kan läggas till igen utan kodändring.

## Vad som lagras

En rad per installation: id, kod, smeknamn, språk, tidszon, pushkod, rang, streak, senaste dagens resultat
(dag, slag, par, poäng, spökboll, tid), när appen senast hördes av och bokföring för pushen (datum för senaste
kompispush, hur många kom tillbaka-push som gått). Plus kompisparen (två koder) och veckoturneringen (vecka, ordning
man kom in, poäng per dag), bästa resultat per hål i parken (slag, spökboll, tid) och egna hål (karta, slag, tid). Inget annat: ingen e-post, inget riktigt namn, ingen IP-adress, ingen plats.

En installation som varit tyst i 180 dagar tas bort helt, ligorna efter ~5 veckor (cronen). `POST /bort { id }` tar
bort allt direkt. Senaste körningen av det schemalagda jobbet ligger i tabellen `meta`.

**App Privacy** (deklareras av huvudsessionen): Identifiers → User ID (installations-id och kompiskod) och Device ID
(pushkoden), Gameplay Content (dagens resultat, rang, streak) och smeknamnet under Other User Content. Syfte App
Functionality, kopplat till användarens id men inte till identiteten, ingen spårning. Samma sak på `privacy.html`.

## Driftsätta

I Git Bash, från projektmappen. Nycklarna läses av skriptet och skrivs aldrig ut.

```bash
bash tools/server-deploy.sh            # ny kod
bash tools/server-deploy.sh --secrets  # första gången: APNS_KEY (teamnyckeln) och TEST_NYCKEL
node tools/formagor.mjs                # push på App ID:t (annars ITMS-90163 vid uppladdning)
```

Appen behöver också `aps-environment = production` i `App.entitlements` och `@capacitor/push-notifications`.

## Testa

```bash
node server/test.mjs                                    # mot https://putteringpines.8bitcat.io
PINES_SERVER=http://127.0.0.1:8787 PINES_TEST_NYCKEL=… node server/test.mjs   # mot `npx wrangler dev` (TEST_NYCKEL i .dev.vars)
```

Testet skapar låtsasinstallationer, provar alla vägar (även veckoligan i innevarande vecka, med 32 spelare så att
två grupper fylls) och städar bort dem med `/bort`; ligagrupperna räknas bland dem som finns kvar, så testet lämnar
inga luckor. Kompispushen och cronens
plan torrkörs med testnyckeln (`C:\Users\palss\.secrets\pines-test.txt`): `POST /dag` med `{ nyckel, torr:true }`
svarar med vilka som skulle fått push och texten, och `POST /test/tillbaka { nyckel, nu, koder:[…] }` kör cronens
plan vid tiden `nu` för de uppräknade koderna. `POST /test/varv { nyckel, nu, nollstall? }` provar
timspärren på en egen testnyckel och svarar `{ korde, senast }` (`senast` = när det riktiga jobbet senast kördes). `POST /test/skicka { nyckel, token }` skickar en riktig push; med en
påhittad kod ska Apple svara `BadDeviceToken`, vilket visar att nyckeln och JWT:n godtas.
