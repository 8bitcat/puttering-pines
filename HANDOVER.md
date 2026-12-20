# Pine Putt (Puttering Pines): överlämning 2026-12-20

## Läget nu
- **1.2 (bygge 3) väntar på App Review**, inskick baa627bc (WAITING_FOR_REVIEW, AFTER_APPROVAL), med händelsen «Vinterparken 2026».
- **Ingen självuppdatering förrän 1.2 är READY_FOR_SALE** (App Store-lägets regel). Den senaste ute är 1.0.7.
- **Rapportens alla delar är byggda och committade** (34/34 utom p6, som väntar på inskicket):
  s1 Ruinen, s2 Spela tillsammans, s5 Spökbollar på parkens hål, s6 Mossfolkets by, s7 Dimkärret och Grantoppen,
  s8 Bygg ett eget hål, p6 Lyktbollarna.
- **Servern** (putteringpines.8bitcat.io) är driftsatt med allt: `/hal`, `/rekord`, rekordpush, `/bana`, `/bana/anmal`,
  `/b/<kod>`. `cd server && node test.mjs` → SERVERTEST GODKÄNT.
- **1.3 bygge 5** är VALID och IN_BETA_TESTING, och Carl står som INSTALLED. Använd bygge 5 (bygge 4 saknar «Anmäl hålet»).
- **Köpet Lyktbollarna** (`io.eightbitcat.putteringpines.lykta`, 6849876794, $1.99) är READY_TO_SUBMIT med en-US + sv,
  174 länder utan Kina, granskningsbild och Review Notes.

## Väntar på
- **Bara Apple:** granskningen av 1.2 (bygge 3) och händelsen Vinterparken. Tornet väcker sessionen när läget ändras.
- Inget i byggkön, inget på grafikkortet, ingen vakt eller loop och inget bakgrundsskal.
- Avslag på 1.2: läs svaret, rätta (JS → självuppdatering, app/ → nytt bygge), skicka in igen med `asc-app.mjs skicka`.

## Vad som publiceras när 1.2 är godkänd (i den här ordningen)
1. Kolla: `node app/tools/asc-app.mjs koll` → 1.2 READY_FOR_SALE.
2. **Självuppdateringen** med allt byggt: `node tools/slapp.mjs 1.0.8 "<vad som är nytt>"`, sedan
   `bash tools/push.sh origin master v1.0.8`. Den når 1.1, 1.2 och 1.3. Lyktbollarna syns inte i butiken förrän
   App Store känner till köpet (`synlig()` i js/shop.js), så det är ofarligt att självuppdateringen kommer först.
3. **Skapa version 1.3** i App Store Connect (POST appStoreVersions, versionString 1.3, platform IOS). asc-app.mjs har
   inget kommando för det än. Kör sedan `asc-app.mjs version` (texterna och What's New ur app/appstore*.md),
   `asc-app.mjs bygge` (senaste VALID 1.3-bygget) och `asc-app.mjs skicka`. Skicka tar med köp som väntar, så
   Lyktbollarna går som inAppPurchaseVersion i samma inskick.
4. Likhetskollen inför 1.3 är gjord: högst 8 % mot 88 spel (gränsen 30 %). Gör den igen bara om mycket kod ändras.
5. Kryssa av mot D:\GamesProjects\APPLE-FEL.md och grundreglerna innan inskicket.
6. `framsteg.mjs --rapport puttering-pines --klar p6` och en klart-notis.

## App Review: saker att känna till i 1.3
- **Egna hål (s8) är innehåll från användare.** Hål delas bara privat med en sexsiffrig kod, och det finns ingen
  fritext och ingen öppen lista. «Anmäl hålet» på vännens resultat tar bort hålet direkt på servern, och samma
  karta kan inte delas igen. Nämn det i Review Notes om Apple frågar.
- Integritetssidan (privacy.html) nämner bästa resultat per hål och delade hål. App Privacy är oförändrad
  (spelinnehåll knutet till installations-id, redan deklarerat).

## Prov (alla gröna 2026-12-20)
`node tools/bot.mjs` (54 hål), prov-ruin, prov-sallskap, prov-spok, prov-by, prov-karr, prov-egen, prov-lykta
(sv + en), prov-utmaning, prov-guide, prov-kop, prov-zoom, `node tools/shot.mjs en`, `cd server && node test.mjs`.

## Öppna frågor
- Inga till Carl. Vid varje öppen fråga togs det rekommenderade valet, och raderna står i BESLUT.md.
