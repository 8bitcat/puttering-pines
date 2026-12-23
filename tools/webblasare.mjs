// En öppen Chromium som bildproven delar (att starta och stänga en tar ~25 s): node tools/webblasare.mjs  (stäng med Ctrl+C)
// Adressen skrivs i tools/out/ws.txt. tools/omritning.mjs ansluter dit, och startar en egen om ingen svarar.
import { chromium } from 'playwright'; import fs from 'fs';
const s = await chromium.launchServer(); fs.mkdirSync('tools/out', { recursive: true }); fs.writeFileSync('tools/out/ws.txt', s.wsEndpoint());
console.log(s.wsEndpoint()); s.on('close', () => process.exit(0));
