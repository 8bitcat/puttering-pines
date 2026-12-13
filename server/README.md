# Puttering Pines – servern

`https://putteringpines.8bitcat.io` · Cloudflare Worker `putteringpines` + en SQLite-Durable Object (`Hub`) + en cron.
Gratisnivån, ingen kostnad. Koden: [src/index.js](src/index.js). Klienten: [../js/vanner.js](../js/vanner.js).

Servern gör tre saker: kompisar via sexsiffrig kod, dagens resultat (så att kompisar kan jämföra) och push
(kompispush + kom tillbaka-push). Inget konto, ingen inloggning, inga namn som spelaren skriver själv.

## Kontraktet

JSON in och ut. CORS släpper in `capacitor://localhost`, `https://putteringpines.8bitcat.io` och `http://localhost[:port]`
(utveckling). Fel svarar `{ ok:false, fel:'…' }`. Klienten ska tåla att servern inte svarar.

| Väg | In | Ut |
|---|---|---|
| `POST /reg` | `{ id, namn, sprak, tz, token?, rang?, streak? }` | `{ kod }` |
| `POST /van` | `{ id, kod }` | `{ ok:true, vanner:[…] }` eller `{ ok:false, fel }` |
| `POST /van/bort` | `{ id, kod }` | `{ ok }` |
| `GET /vanner?id=&dag=` | | `{ kod, vanner:[…] }` |
| `POST /dag` | `{ id, dag, stjarnor, tips, ledtradar, streak, rang }` | `{ ok }` |
| `POST /bort` | `{ id }` | `{ ok }` – tar bort allt om installationen |
| `GET /v/<kod>` | | landningssida (mörkblå) med «Open Puttering Pines» → `putteringpines://v/<kod>` + App Store-länk |
| `GET /` | | 200, en rad text |

- **`id`** är installationens slumpade uuid (16–64 tecken, `0-9A-Za-z-`). Den som har id:t är spelaren, så det
  visas aldrig för någon annan. Trasigt id → 400 `fel:'id'`.
- **`/reg`** ger en sexsiffrig kod som är unik och stabil per id, och noterar «senast sedd». Alla fält utom `id`
  får utelämnas vid senare anrop (då står det gamla kvar).
  - `namn`: smeknamnet ur spelets lista. Servern släpper bara igenom bokstäver, siffror, mellanslag, `'`, `.`, `-`
    och högst 24 tecken. Saknas det blir det «Detective».
  - `sprak`: `sv` eller `en` (allt annat blir `en`).
  - `tz`: IANA-namn («Europe/Stockholm») eller `getTimezoneOffset()` i minuter.
  - `token`: APNs-enhetskoden (hex). Utelämnad = oförändrad, `null`/`''` = notiserna avstängda. En pushkod hör till
    en installation åt gången. Trasig kod → 400 `fel:'token'`.
  - `rang`: tal eller kort text. `streak`: heltal.
- **`/van`** gör relationen ömsesidig. `fel:'kod'` = koden finns inte, `'egen'` = din egen kod, `'full'` = någon av
  er har redan 30 kompisar, `'id'` = du har inte anropat `/reg` än.
- **`/vanner`** – varje kompis: `{ kod, namn, rang, streak, idag, inne }`.
  - `idag` = `{ stjarnor, tips, ledtradar, t }` om kompisen löst fallet för dagen `dag`, annars `null`.
    `t` är när resultatet kom in (ms). Utelämnas `dag` används dagens datum i din tidszon.
  - `inne` = hördes av de senaste 5 minuterna.
  - Okänt id → `{ ok:false, fel:'id', kod:null, vanner:[] }`.
- **`/dag`** – `dag` är spelarens kalenderdag `YYYY-MM-DD` och måste vara serverns UTC-datum ± 1, annars `fel:'dag'`.
  Första resultatet per dag gäller; ett anrop till samma dag ändrar bara streak och rang.
  Värdena kläms: stjärnor 0–9, tips och ledtrådar 0–99.

## Push

Pushens data: `{ djup: 'dagens', typ: 'van' | 'tillbaka' }`, titel «Puttering Pines». Språk efter mottagaren.

- **Kompispush** (vid `/dag`): till kompisar som har pushkod och inte löst dagens fall.
  «{namn} solved today's case with {tips} hints. Can you beat that?» / «{namn} löste dagens fall med {tips} tips.
  Klarar du det?». Högst en per mottagare och dag (mottagarens datum), aldrig 22–08 i mottagarens tid.
- **Kom tillbaka** (cron var 20:e minut): en gång efter 3 dagar utan besök och en gång efter 7, sedan tyst tills
  spelaren öppnar spelet igen. Skickas 17–20 i mottagarens tid, högst 40 per varv.
  «There's a knock at the door – a new case is waiting at the Inkhorn.» / «Det knackar på dörren – ett nytt fall
  väntar på Bläckhornet.»
- Svarar Apple 410, `BadDeviceToken` eller `Unregistered` tas pushkoden bort.

## Vad som lagras

En rad per installation: id, kod, smeknamn, språk, tidszon, pushkod, rang, streak, senaste dagens resultat
(dag, stjärnor, tips, ledtrådar, tid), när appen senast hördes av och bokföring för pushen (datum för senaste
kompispush, hur många kom tillbaka-push som gått). Plus kompisparen (två koder). Inget annat: ingen e-post,
inget riktigt namn, ingen IP-adress, ingen plats.

En installation som varit tyst i 180 dagar tas bort helt. `POST /bort { id }` tar bort den direkt.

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
QM_SERVER=http://127.0.0.1:8787 QM_TEST_NYCKEL=… node server/test.mjs   # mot `npx wrangler dev` (TEST_NYCKEL i .dev.vars)
```

Testet skapar låtsasinstallationer, provar alla vägar och städar bort dem med `/bort`. Kompispushen och cronens
plan torrkörs med testnyckeln (`C:\Users\palss\.secrets\pines-test.txt`): `POST /dag` med `{ nyckel, torr:true }`
svarar med vilka som skulle fått push och texten, och `POST /test/tillbaka { nyckel, nu, koder:[…] }` kör cronens
plan vid tiden `nu` för de uppräknade koderna. `POST /test/skicka { nyckel, token }` skickar en riktig push; med en
påhittad kod ska Apple svara `BadDeviceToken`, vilket visar att nyckeln och JWT:n godtas.
