# Puttering Pines / Pine Putt: överlämning (2026-12-19 kl. 02.20)

## Läget nu (2026-12-19 02:20)
- **1.2 (bygge 3) väntar på App Review** (inskick baa627bc, AFTER_APPROVAL) tillsammans med händelsen «Vinterparken 2026»
  (6849386488, 24 dec–6 jan). Appen heter då «Pine Putt: Mini Golf Game». Kolla med `node app/tools/asc-app.mjs koll`
  och `node app/tools/asc-event.mjs lage`. TestFlight: bygge 3 IN_BETA_TESTING, Carl INSTALLED.
- Självuppdateringen 1.0.7 är ute (utmaningarna). Före den: 1.0.4–1.0.6 (guiden, zoom, animationer, Vinterparken).
- Apprapporten (tornet, /rapport/puttering-pines/): 27 av 34 förslag klara. p7 hoppas över.
- **Kvar, i ordning efter effekt per dag:**
  - s5: spökbollar på parkens hål (servern).
  - s2: flera spelare på samma telefon.
  - s1: Ruinen.
  - s6: mossfolkets by.
  - s7: Dimkärret och Grantoppen.
  - s8: hålbyggaren.
  - p6: Lyktbollarna, nytt köp för $1.99. Kräver nästa bygge, eftersom köpet måste finnas i binären.
- Likhetskollen (`mobilfabriken/ios-linux/likhetskoll.py`) ligger på högst 9 %. Kopiera aldrig in figurmotorn
  (js/core/people) igen. Den gav 59 %.

## Klart
- **App Store 1.0** (bygge 1): godkänd 14 dec och READY_FOR_SALE.
  - Köpen sasong ($6.99), vaska ($4.99) och kottpase ($1.99) är godkända.
  - Kina är avstängt (174 länder).
- **OTA 1.0.1** (14 dec): engelsk texträttelse.
- **OTA 1.0.3** (16 dec, tagg v1.0.3): ljudrättningen. Capacitors filserver svarar m4a med status 0, och sound.js kastade bort alla ljud. Pages visar 1.0.3, och sha256 (332c58b8…) stämmer. Prov: `node tools/prov-ljud-status0.mjs chrome`.
- **OTA 1.0.2** (15 dec, tagg v1.0.2):
  - grafiklyftet i Cafe Tycoons stil och små hål i 2×;
  - AI-ljudet: 2 låtar och 30 ljud;
  - delning och Fler spel enligt Kontrolltornet «Dela + Fler spel».
  - Pages visar 1.0.2, och paketets sha256 (a6be57a5…) stämmer.
- **Delning:** resultat och «Bjud in en vän» delar https://apps.apple.com/app/id6846880556. Inbjudan har koden i texten.
  - Allt delas med `flerspel8.dela`.
  - Utan delningsruta kopieras text och länk, och spelet visar «Länken är kopierad».
  - Webbsidan putteringpines.8bitcat.io/v/ delas inte längre.
- **Fler spel:** listan läses från appar.8bitcat.io/flerspel med `flerspel8.hamta`, utan Puttering Pines själv.
  - Utan nät visas en reservlista med bara spel (`MORE` i js/data.js).
  - `js/flerspel8.js` är kopierad oförändrad från appar-8bitcat/klient.
  - CSP: appar.8bitcat.io i connect-src och *.mzstatic.com i img-src.
- **1.1 bygge 2:** har @capacitor/share (SharePlugin).
  - Bygget är VALID, och inskickskollen gav 0 fel.
  - TestFlight: IN_BETA_TESTING, Carl INSTALLED.
  - Inskick fe70ef2d-51b6-41c9-8801-ea3edbde00e8, WAITING_FOR_REVIEW, AFTER_APPROVAL.
  - Versionen har What's New på en och sv och 36 nya butiksbilder med den nya grafiken.
- **Kompisservern** putteringpines.8bitcat.io är ute (74/74 i provet mot produktion).

## Väntar
| Vad | På vad |
|---|---|
| Godkännande av 1.1 | Apple (App Review). Svaret kommer till hello@8bitcat.io. |

Inget väntar på byggkön eller grafikkortet.

## Nästa steg
- **Lyssna på telefonen (Carl gör det, App Store-läget 16 dec):** starta appen två gånger (OTA byts vid nästa start). Musik och effekter ska höras, inte bara pip.
- **När 1.1 är godkänd:** versionen går ut av sig själv. Kontrollera med `node app/tools/asc-app.mjs koll` och rapportera till appstore-oversikt-4e.
- **Vid avslag:**
  1. Lägg till en rad i `D:\GamesProjects\APPLE-FEL.md`.
  2. Rätta felet: JS-ändringar går ut som OTA, ändringar i app/ kräver ett nytt bygge.
  3. Skicka in igen med `asc-app.mjs bygge` och `asc-app.mjs skicka`.
- **Nästa OTA:**
  1. Kör `node tools/slapp.mjs X.Y.Z "…"`. Skriptet har ingen torrkörning, så varje körning är ett riktigt släpp.
  2. Skriptets egen push misslyckas här. Pusha därför med `bash tools/push.sh origin master vX.Y.Z`.

## Öppna frågor (små)
- Resultatet delas utan bild i appen. Bilden kräver @capacitor/filesystem, som behöver ett externt SwiftPM-paket i xtool-bygget. Bilden kan läggas till i ett senare bygge om det behövs.
- 1.0-binären saknar Share-tillägget. Där fungerar delningen via webbvyns navigator.share, eller så kopieras länken. Det rättar sig när 1.1 är ute.
- Telefon: räckena på de zoomade hålen m2 och b1 hamnar cirka 9 px från skärmkanten (`zoomFor` i play.js).
- Bakningen av en bana är inte mätt på en iPhone. Den tar 50–90 ms på en dator.

## Bevis
- **Beslut:** `BESLUT.md`.
- **Commits:**
  - f8cb015: delning och Fler spel.
  - a378fce: v1.0.2.
  - 097439e: What's New och butiksbilder för 1.1.
  - 0322304 och b0a0d24: överlämningen.
- **Prov:**
  - `node tools/prov-dela.mjs [sv|en]`: 0 fel. Bilder i `shots/dela/`.
  - `tools/shot.mjs en`: inga konsolfel.
  - `tools/offline.mjs hang|avbryt`: start utan nät på under 1 s.
  - `tools/bot.mjs`: alla 27 hål går att klara.
- **Byggloggar:** `bygg-2.log` (gitignorerad) och `storebilder.log`.
- **Minne:** `C:\Users\palss\.claude\projects\d--GamesProjects-puttering-pines\memory\project_release_1.0-inskickad.md`.
