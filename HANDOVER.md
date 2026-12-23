# Pine Putt (Puttering Pines): överlämning 2026-12-23

## Läget nu
- **Hela spelet är omritat** enligt `D:\GamesProjects\OMRITNING.md` (Opus 5.6) och ute som **självuppdatering 1.0.10**
  (1.0.9 hade en textrad som stack ut över resultatrutan på engelska). Tornsidan med före och efter:
  https://kingensdator.taildec823.ts.net/rapport/puttering-pines-omritning/
- **1.4 (bygge 6) är inskickad 2026-12-23 14:17** (inskick 0701cc0e, AFTER_APPROVAL) med ny ikon, startbild och 42 nya
  App Store-bilder. Bilderna byts alltså när 1.4 godkänns; jämför inte siffrorna före och efter rakt av.
  Bygget är IN_BETA_TESTING och Carl står som INSTALLED. 1.3 (bygge 5) ligger i App Store tills dess.
- Alla sex delar (54 hål) finns i spelet, och App Store-texterna i app/appstore*.md säger det från och med 1.4.

## Nästa steg
- Godkänd: inget mer att göra. Avslag: läs svaret, rätta och skicka in igen (AFTER_APPROVAL).
- `node tools/kvot.mjs` visar Apples timkvot före en stor uppladdning (minst 1 500 kvar).

## Bra att veta
- Pushen i slapp.mjs faller på fel gh-konto: kör `bash tools/push.sh origin master v<version>` efteråt.
- Händelsebilderna i app/store/event/vinterparken visar den gamla grafiken. Händelsen byts inte i 1.4.
- Spelet är inte kopplat till balansagenten. Omritningen rör inte fysiken eller siffrorna.
- Ett PPO-test hindrar inte en ny version. Siffrorna före och efter bildbytet i 1.4 går inte att jämföra rakt av.

## Bevis
- BESLUT.md: en rad per del med commit, prov, bygge och inskicks-id (senaste: 2026-12-23 14:17).
- Läget: `node app/tools/asc-app.mjs inskick` (1.4 WAITING_FOR_REVIEW 23 dec), `node app/tools/asc-iap.mjs lista` (lykta APPROVED).
- Prov: `node tools/bot.mjs` (54 hål), tools/prov-*.mjs, `node tools/shot.mjs en`, `node tools/offline.mjs hang`,
  `cd server && node test.mjs`.

## Öppna frågor
- Inga till Carl.
