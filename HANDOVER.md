# Pine Putt (Puttering Pines): överlämning 2026-12-21 kväll

## Läget nu
- **1.3 (bygge 5) är ute** (READY_FOR_SALE 2026-12-21 kväll). 1.0, 1.1 och 1.2 är också ute.
- **Köpet Lyktbollarna** (`io.eightbitcat.putteringpines.lykta`, $1.99) är APPROVED och syns i spelets butik
  (shop.js visar det när App Store känner till köpet). Ingen självuppdatering behövs.
- **Självuppdatering 1.0.8** är ute med alla rapportens delar (Ruinen, Dimkärret, Grantoppen, Spela tillsammans,
  Bygg ett eget hål med «Anmäl hålet», Mossfolkets by, kompisarnas spökbollar).
- **Apprapporten:** 34/34 klara (p6 bockad med framsteg.mjs 2026-12-21).
- **Servern** putteringpines.8bitcat.io är driftsatt med allt. `cd server && node test.mjs` → SERVERTEST GODKÄNT.
- Inget pågår: ingen vakt, ingen loop, inget bakgrundsskal, inget i byggkön eller på grafikkortet.

## Väntar på
- Inget. Ingen version ligger hos Apple och ingen ny version är förberedd.

## Nästa steg (när det finns nytt innehåll)
- JS-ändringar: självuppdatering `node tools/slapp.mjs 1.0.9 "…"` (faller pushen på gh-kontot: `bash tools/push.sh origin master v1.0.9`).
- Ändringar i app/ eller nytt köp: version 1.4 med `node app/tools/asc-app.mjs nyversion --version 1.4`, bygge
  `wsl.exe -d Ubuntu -- bash /mnt/d/GamesProjects/puttering-pines/ios-linux/bygg.sh pines 1.4`, sedan
  `asc-app.mjs version`, `bygge`, `skicka` (AFTER_APPROVAL, utan att fråga). Kör `asc-testflight.mjs` efter bygget.
- Väcks sessionen av ett avslag på något: läs svaret, rätta och skicka in igen enligt ovan.

## Bevis
- BESLUT.md: en rad per del med commit, prov, bygge och inskicks-id (senaste: 2026-12-21 17:45).
- Läget: `node app/tools/asc-app.mjs koll` (1.3 READY_FOR_SALE), `node app/tools/asc-iap.mjs lista` (lykta APPROVED).
- Prov: `node tools/bot.mjs` (54 hål), tools/prov-*.mjs, `node tools/shot.mjs en`, `node tools/offline.mjs hang`,
  `cd server && node test.mjs`.

## Öppna frågor
- Inga till Carl.
