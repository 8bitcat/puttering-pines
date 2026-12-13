# Beslut (Carl frågas inte – rekommenderat val, en rad per beslut)

- 2026-12-13 Namnet «Puttering Pines» var ledigt och är reserverat i App Store Connect: bundle-id io.eightbitcat.putteringpines, Apple ID 6846880556. App Privacy och EU-status (DSA) satta. Codemagic-delen kördes inte (vi bygger hemma).
- 2026-12-13 Appskalet (Capacitor, köp, notiser, betyg, OTA, kompisserver, stats8, «Fler spel», byggskript) kopierades från Quillmoor Cases i stället för Pixel Pizza: det är det senaste systerspelet och har alla tio grundregler och de tre reglerna på plats. Butik, kartskärm, notiser och statistik följer samma mönster som Pixel Pizza-motorn.
- 2026-12-13 Golfmotorn är ny: egen 2D-bollfysik i fasta steg (1/240 s) på en rutkarta (8 px). Därför kan en spökboll sparas som en lista med slag (vinkel och kraft i tusendelar) och spelas upp exakt.
- 2026-12-13 Grafiken ritas som pixelkonst i koden (konceptets 16×16-figurer, rutor, granar, ikoner) i stället för AI-bilder: GPU-kön är många timmar lång, och ritad pixelkonst blir skarpare i 216 px bredd. Ljud och musik görs med lokal AI i GPU-kön (job-000028, Stable Audio + ACE-Step). Mossfolkets jubel görs med Stable Audio i stället för Orpheus.
- 2026-12-13 Innehåll i 1.0: tre delar × 9 hål = 27 hål (Mossängen, Bäckbron, Gamla gruvan). Ruinen, Dimkärret och Grantoppen visas som «kommer i en uppdatering» och kan inte köpas.
- 2026-12-13 Dagens hål byggs av datumet (samma för alla) och spelas alltid med Gamla puttern, så att köp aldrig påverkar turneringen. Bara första rundan räknas.
- 2026-12-13 Stjärnor: ett under par eller bättre 3, par 2, ett över 1. Kottar: 5 per ny stjärna, 1 per omspelat hål, dubbelt med Säsongskortet. Lagning: Bäckbron 120, gruvan 220. Efter 8 slag bär mossfolket bollen till hålet (ingen fastnar).
- 2026-12-13 Veckoturneringen = summan av poängen på dagens hål (HIO 6, annars 3 + par − slag, minst 1) i ligor om 30 på kompisservern. Priser 120/80/60/30/15 kottar.
- 2026-12-13 Köp (enligt konceptets betalplan): Kottpåse $1.99 (förbrukning, 150 kottar), Banvaktens väska $4.99 (Rotkroken + 3 bollar + 300 kottar, startpaket från session 3 i 72 h, finns alltid i butiken), Säsongskort $6.99 (dubbla kottar, säsongens bollar och spår, arkivet med gamla dagens hål). Produkt-id io.eightbitcat.putteringpines.<nyckel>. Inga prenumerationer, ingen reklam.
- 2026-12-13 Språk: engelska (huvudspråk) och svenska, som systerspelen.
- 2026-12-14 Guiden: 6 steg. Steg 1 på första hålet (dra bakåt, släpp), steg 3–6 på startskärmen (Spela, parkkartan, dagens hål, dagens gåva). Kan hoppas över och visas igen under Inställningar → Visa guiden igen.
- 2026-12-14 Kategori i App Store: Games → Sports, Casual. Undertitel «Cozy forest mini golf» / «Mysig minigolf i skogen».
- 2026-12-14 Appikonen: egen pixelkonst ritad i tools/ikon.py (solnedgång, granar, boll, flagga, mossgubbe), 1024×1024 RGB utan alfakanal.
- 2026-12-14 Bygget behåller iPad (TARGETED_DEVICE_FAMILY 1,2, som Quillmoor), så App Store-bilderna görs för iPhone 6,9", 6,5" och iPad 13".
