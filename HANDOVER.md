# Puttering Pines: överlämning (2026-12-15 natt)

## Läget nu
Sparad 2026-12-15 03:26 inför stängning (Kontrolltornet).
1.1 (bygge 2) väntar på App Review. OTA 1.0.2 är ute. Inget arbete pågår.

## Senast (15 dec, Kontrolltornet «Dela + Fler spel»)
- 1.0 godkänd och i App Store sedan 14 dec.
- OTA 1.0.2 ute: grafiklyftet, AI-ljudet, delning med App Store-länken och Fler spel från appar.8bitcat.io (commits f8cb015, a378fce, tagg v1.0.2).
- 1.1 bygge 2 har @capacitor/share (iOS delningsruta i appen). Inskick fe70ef2d-51b6-41c9-8801-ea3edbde00e8, AFTER_APPROVAL. Nya butiksbilder och What's New finns på 1.1.
- Prov: `node tools/prov-dela.mjs [sv|en]`.
- Vid avslag: rad i `D:\GamesProjects\APPLE-FEL.md`, rätta och skicka in igen.

## Tidigare (14 dec)
## Klart
- **App Store:** 1.0 bygge 1 inskickad 14 dec.
  - Inskick `bb5f11f2-4ac5-4757-8458-0b4e62f6b14a`, status WAITING_FOR_REVIEW vid senaste läsningen.
  - Versionen släpps när Apple godkänt den (AFTER_APPROVAL).
  - Köpen sasong ($6.99), vaska ($4.99) och kottpase ($1.99) ligger i samma inskick.
  - Kina är avstängt.
- **TestFlight:** bygge 1 står som IN_BETA_TESTING. Carl stod som INVITED, så inbjudan skickades igen.
- **OTA 1.0.1:** engelsk texträttelse («1 stroke»), ute sedan 14 dec kl. 13. Taggen är v1.0.1.
- **I master men ännu inte släppt som OTA** (syns på https://8bitcat.github.io/puttering-pines/):
  - Grafiklyft i Cafe Tycoons stil (062b9cc): banor, skog, ram och knappar, mossgubbar och banvakt, startskärm, logga, parkkarta.
  - Små hål ritas i 2× med dubbel detalj (14dcb95).
  - AI-ljud: 2 låtar (ACE-Step) och 30 ljud (Stable Audio), från job-000028 (e583ee2).
- **Kompisservern** putteringpines.8bitcat.io är ute. Testerna gav 74/74 mot produktion.

## Väntar
| Vad | På vad |
|---|---|
| Godkännande av 1.0 | Apple (App Review) |
| OTA 1.0.2 med grafik och ljud | att Apple godkänt 1.0. Rekommenderat val: appen ska inte byta utseende mitt i granskningen. |
| Nya butiksbilder med den nya grafiken | nästa version. Bilderna kan inte bytas medan granskningen pågår. |

Inget väntar på byggkön eller grafikkortet.

## Nästa steg
**När 1.0 är godkänd:**
1. Testa med `node tools/shot.mjs en` (bara skärmbilder) och `node tools/offline.mjs hang`.
2. Släpp med `node tools/slapp.mjs 1.0.2 "Ny grafik och musik"`.
   - Skriptet har ingen torrkörning, så varje körning är ett riktigt släpp.
   - Dess egen push misslyckas här. Pusha därför efteråt med `bash tools/push.sh origin master v1.0.2`.
3. Kontrollera att `https://8bitcat.github.io/puttering-pines/version.json` visar 1.0.2 och att paketets sha256 stämmer.
4. Rapportera till sessionen appstore-oversikt-4e.

**Vid avslag:** lägg till en rad i `D:\GamesProjects\APPLE-FEL.md` och en kontroll i inskickskoll, rätta felet och skicka in igen.

**Till 1.1:**
- Gör nya butiksbilder med `node tools/storebilder.mjs`. Det skriver över `app/store`.
- Ladda upp dem med `node app/tools/asc-app.mjs bilder --om`.

## Öppna frågor (små)
- På en telefon hamnar räckena på de zoomade hålen m2 och b1 cirka 9 px från skärmkanten. En större marginal i `zoomFor` (play.js) skulle göra att bara m1 och g5 zoomas.
- Bakningen av en bana tar 50–90 ms på en dator. Den är inte mätt på en iPhone, så det kan bli ett kort hack när ett hål startar.
- `ai-ljud/pines_kedja.sh` är ändrad så att den hoppar över sin egen KO.md-kontroll under `jobb.mjs kor`. Mappen ai-ljud är inget git-repo, så ändringen finns bara i filen.

## Bevis
- **Beslut och val:** `BESLUT.md`.
- **Före/efter-skärmbilder** i `shots/` (gitignorerat):
  - `shots/fore/`: före.
  - `shots/ny/`: efter.
  - `shots/z/`: zoom.
  - `shots/ljud/`: genomgång med ljud, utan konsolfel.
- **Ljudloggar:** `D:\GamesProjects\ai-ljud\ut-pines-kedja.log`.
- **Prov:** `tools/bot.mjs` (alla 27 hål går att klara, par oförändrat), `tools/offline.mjs` (start utan nät), `tools/shot.mjs`.
- **Minne:** `C:\Users\palss\.claude\projects\d--GamesProjects-puttering-pines\memory\project_release_1.0-inskickad.md`.
