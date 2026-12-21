# Pine Putt (Puttering Pines): överlämning 2026-12-21

## Läget nu
- **1.3 (bygge 5) väntar på App Review**: inskick 0068aad0-7192-4a0c-8b10-f29ab068e613, WAITING_FOR_REVIEW,
  AFTER_APPROVAL, med köpet Lyktbollarna (`io.eightbitcat.putteringpines.lykta`, $1.99) i samma inskick.
- **1.2 är ute** (READY_FOR_SALE 2026-12-21). 1.0 och 1.1 är också ute.
- **Självuppdatering 1.0.8 är ute** med alla rapportens delar: Ruinen, Dimkärret, Grantoppen, Spela tillsammans,
  Bygg ett eget hål (med «Anmäl hålet»), Mossfolkets by och kompisarnas spökbollar på parkens hål.
  Lyktbollarna visas i butiken först när App Store känner till köpet (efter godkännandet).
- **Servern** putteringpines.8bitcat.io är driftsatt med allt. `cd server && node test.mjs` → SERVERTEST GODKÄNT.
- **Apprapporten:** 33 av 34 klara. p6 (Lyktbollarna) står som väntande tills 1.3 är godkänd.
- Inget pågår: ingen vakt, inget bakgrundsskal, inget i byggkön eller på grafikkortet.
- Appvakten 11:21 trodde att 1.3 inte var inskickad. Den var redan inskickad 11:17 (kontrollerat med
  `asc-app.mjs inskick`), så inget gjordes.

## Väntar på
- **Bara Apple:** granskningen av 1.3 och köpet. Tornet väcker sessionen när läget ändras.

## När tornet väcker sessionen
- **Godkänd:** 1.3 går ut av sig själv. Kör `node D:/GamesProjects/kontrolltorn/app/tools/framsteg.mjs --rapport
  puttering-pines --klar p6` och en klart-notis (Lyktbollarna finns i butiken). Ingen självuppdatering behövs.
- **Avslag:** läs svaret. Rätta det: JS-ändringar går som självuppdatering (`node tools/slapp.mjs 1.0.9 "…"`, och om
  pushen faller på gh-kontot `bash tools/push.sh origin master v1.0.9`), ändringar i app/ kräver ett nytt bygge
  (`wsl.exe -d Ubuntu -- bash /mnt/d/GamesProjects/puttering-pines/ios-linux/bygg.sh pines 1.3`, sedan
  `asc-app.mjs bygge`). Skicka in igen med `node app/tools/asc-app.mjs skicka`.
  - Gäller avslaget egna hål (riktlinje 1.2): hål delas bara privat med kod, ingen fritext, «Anmäl hålet» tar bort
    hålet direkt och spärrar kartan. Står i Review Notes punkt 3.
- **Nästa version** (1.4): `node app/tools/asc-app.mjs nyversion --version 1.4`, sedan `version`, `bygge`, `skicka`.

## Bevis
- BESLUT.md: en rad per del med commit, prov, bygge och inskicks-id.
- Prov: `node tools/bot.mjs` (54 hål), tools/prov-*.mjs (alla gröna 2026-12-20), `node tools/shot.mjs en`,
  `node tools/offline.mjs hang`, `cd server && node test.mjs`.

## Öppna frågor
- Inga till Carl. Vid varje öppen fråga togs det rekommenderade valet, och raderna står i BESLUT.md.
