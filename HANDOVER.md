# Pine Putt (Puttering Pines): överlämning 2026-12-19 kl. 02.30

## Läget nu
- **1.2 (bygge 3) väntar på App Review.**
  - Inskick baa627bc-d2e4-404b-9206-51cd9f7bbbe8 är WAITING_FOR_REVIEW och släpps efter godkännandet (AFTER_APPROVAL).
  - I samma inskick ligger händelsen «Vinterparken 2026» (6849386488, SPECIAL_EVENT). Den visas 24 dec 00:00–6 jan 23:59 svensk tid och publiceras från 20 dec.
- **TestFlight:** bygge 3 står IN_BETA_TESTING och Carl står som INSTALLED.
- **Självuppdateringen 1.0.7 är ute** (utmaningarna). Paketets sha stämmer på Pages.
- Inget pågår: ingen vakt, inget bakgrundsskal, inget jobb i byggkön eller på grafikkortet.

## Klart
- **App Store:**
  - 1.0 och 1.1 är ute.
  - 1.2 har namnet «Pine Putt: Mini Golf Game» och undertiteln «Cozy pixel forest courses» (sv: «Mysig minigolf i pixelskogen»).
  - Nya texter, nyckelord och What's New.
  - 7 butiksbilder med rubrik per storlek och språk.
  - Länderna är 174, utan Kina.
- **Självuppdateringar:**
  - 1.0.4: guiden och UX.
  - 1.0.5: animationer, kraftbågen och mätningen.
  - 1.0.6: Vinterparken.
  - 1.0.7: tre utmaningar per hål.
- **Apprapporten** (https://kingensdator.taildec823.ts.net/rapport/puttering-pines/): 27 av 34 förslag är klara.
  - Klara: u1–u7, m1–m4, a1–a8, p1–p5 och s3–s4.
  - p7 hoppas över (`--hoppa`).
- **Likhetskollen** (4.3a) ligger på högst 9 % mot 85 spel.
  - Figurmotorn js/core/people, som var kopierad från Cafe Tycoon och gav 59 %, är ersatt av egna figurer i js/folk.js (figGrid).
  - Kopiera aldrig in den igen.

## Väntar på
- **Apple:** granskningen av 1.2 och händelsen.
  - Godkänd: versionen går ut av sig själv. Kolla med `node app/tools/asc-app.mjs koll` och `node app/tools/asc-event.mjs lage`, och skicka en klart-notis.
  - Avslag:
    1. Läs svaret.
    2. Rätta felet. JS-ändringar går som OTA (`node tools/slapp.mjs`, sedan `bash tools/push.sh origin master vX.Y.Z`). Ändringar i app/ kräver ett nytt bygge.
    3. Skicka in igen med `asc-app.mjs skicka`, som tar med händelsen om den inte redan är godkänd.
  - Avslås bara händelsen: rätta den och skicka med `node app/tools/asc-event.mjs skicka vinterparken`.

## Nästa steg (rapportens förslag, i ordning efter effekt per arbetsdag; gör dem när Carl eller tornet väcker sessionen)
1. **s5:** vännernas spökboll på parkens hål, inte bara dagens, och en notis när en vän slår ens rekord. Kräver servern putteringpines.8bitcat.io. Ungefär 1 dag.
2. **s2:** 2–4 spelare turas om på samma telefon, 9 hål med poängtavla. 1–2 dagar, OTA.
3. **s1:** Ruinen, 9 hål med portaler och trappsteg. 2–3 dagar, OTA.
4. **s6:** mossfolkets by, där spelaren lägger kottar på saker runt stugan. 3 dagar.
5. **s7:** Dimkärret och Grantoppen, 18 hål. 4–5 dagar.
6. **s8:** bygg ett eget hål och dela det med en kod. 4–5 dagar, kräver servern.
7. **p6:** «Lyktbollarna» för $1.99, priset som rapporten rekommenderar.
   - Köpet måste finnas i binären och skickas in med nästa App Store-version (1.3).
   - Skapa det med asc-iap, så tar `asc-app.mjs skicka` med det.

Efter varje del:
- Committa.
- Skriv en rad i BESLUT.md.
- Kör `node D:/GamesProjects/kontrolltorn/app/tools/framsteg.mjs --rapport puttering-pines --klar <id>`.
- Skicka en notis med `node D:/GamesProjects/kontrolltorn/app/tools/klart.mjs --app 'Puttering Pines' …`.

## Öppna frågor
- Inga till Carl. Vid varje öppen fråga togs det rekommenderade valet, och raderna står i BESLUT.md.

## Bevis
- **BESLUT.md:** en rad per del med commit, prov och inskicks-id.
- **Byggloggen:** bygg-3.log, gitignorerad. Inskickskollen gav 0 fel, bygget blev VALID kl. 00:59.
- **Prov:** tools/prov-guide.mjs, prov-zoom.mjs, prov-kop.mjs, prov-utmaning.mjs, shot.mjs och offline.mjs.
- **Bilder:** app/store/skarmbilder/ och app/store/event/vinterparken/. Verktygen är tools/storebilder.mjs och tools/eventbilder.mjs.
- **Commits:**
  - 56342bc: namn och egen figur.
  - 253553c: butiken 1.2.
  - a06de08: inskicket.
  - 7f25d28: OTA 1.0.7.
