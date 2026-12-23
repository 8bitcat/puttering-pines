# Pine Putt (Puttering Pines): överlämning 2026-12-23

## Läget nu
- **Hela spelet är omritat** enligt `D:\GamesProjects\OMRITNING.md` (Opus 5.6) och ute som **självuppdatering 1.0.10**
  (1.0.9 hade en textrad som stack ut över resultatrutan på engelska). Tornsidan med före och efter:
  https://kingensdator.taildec823.ts.net/rapport/puttering-pines-omritning/
- **1.3 (bygge 5)** är den version som ligger i App Store. **1.4 (bygge 6)** med ny ikon, startbild och nya App Store-bilder
  står i byggkön som bygg:422 (job-000512). Apples timkvot var slut 23 dec 11:30–11:40.
- Alla sex delar (54 hål) finns i spelet, och App Store-texterna i app/appstore*.md säger det från och med 1.4.

## Nästa steg för 1.4
1. `node tools/kvot.mjs` visar `user-hour-rem`. Vänta om det är under 1 500.
2. `node app/tools/asc-app.mjs nyversion --version 1.4`, sedan `version`, `granskning`, `bilder --om`, `bygge`, `skicka`
   (AFTER_APPROVAL, utan att fråga), ett i taget.
3. `node app/tools/asc-testflight.mjs --bundle io.eightbitcat.putteringpines`.
4. framsteg.mjs `--id omritning --klar puttering-pines` och KLAR till «Mapp för implementerade rapporter».

## Bra att veta
- Pushen i slapp.mjs faller på fel gh-konto: kör `bash tools/push.sh origin master v<version>` efteråt.
- Händelsebilderna i app/store/event/vinterparken visar den gamla grafiken. Händelsen byts inte i 1.4.
- Spelet är inte kopplat till balansagenten. Omritningen rör inte fysiken eller siffrorna.
- Ett PPO-test hindrar inte en ny version. Siffrorna före och efter bildbytet i 1.4 går inte att jämföra rakt av.

## Bevis
- BESLUT.md: en rad per del med commit, prov, bygge och inskicks-id (senaste: 2026-12-21 17:45).
- Läget: `node app/tools/asc-app.mjs koll` (1.3 READY_FOR_SALE), `node app/tools/asc-iap.mjs lista` (lykta APPROVED).
- Prov: `node tools/bot.mjs` (54 hål), tools/prov-*.mjs, `node tools/shot.mjs en`, `node tools/offline.mjs hang`,
  `cd server && node test.mjs`.

## Öppna frågor
- Inga till Carl.
