// Appikonen: Fables assets/ui/appicon.png (1024×1024, RGB utan alfa, ritad i 64×64 och förstorad ×16) → appens
// AppIcon-512@2x.png. Bygg om ikonen med `python tools/pix/b/build.py` först om den ändrats.
//   node app/tools/ikon.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ROOT, 'assets', 'ui', 'appicon.png');
const DST = path.join(ROOT, 'app', 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset', 'AppIcon-512@2x.png');
const b = fs.readFileSync(SRC);
// PNG-huvudet: bredd, höjd och färgtyp (2 = RGB utan alfa; 6 = RGBA, som Apple inte tar för appikonen)
const w = b.readUInt32BE(16), h = b.readUInt32BE(20), typ = b[25];
if (w !== 1024 || h !== 1024) throw new Error(`appikonen ska vara 1024×1024, är ${w}×${h}`);
if (typ !== 2) throw new Error(`appikonen ska vara RGB utan alfa (färgtyp 2), är färgtyp ${typ}`);
fs.copyFileSync(SRC, DST);
console.log(`✓ appikon ${w}×${h} RGB → ${path.relative(ROOT, DST)}`);
