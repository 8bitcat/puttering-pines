// (Puttering Pines: Codemagic-delen borttagen, vi bygger hemma.)
// Förbereder en ny iOS-app så långt det går utan klick (Carl 2026-11-25: "automatisera hela skapandet av app id
// profiles osv"). Kan köras om hur många gånger som helst – det som redan finns lämnas.
//   node app/tools/ny-app.mjs --bundle io.eightbitcat.mobilfabriken --namn "Smartphone Empire" [--repo <git-url>]
//   1. App ID (bundle-id) hos Apple – skapas via App Store Connect API om det saknas.
//   2. Codemagic-appen för repot – läggs till via Codemagic API om den saknas, och den hemliga variabeln
//      CERTIFICATE_PRIVATE_KEY (grupp apple_signing) läggs på den. Bygget skapar sedan profilen själv
//      (codemagic.yaml: app-store-connect fetch-signing-files --create), så inget "Fetch profiles" behövs.
//   3. Appen i App Store Connect (New App) och App Privacy ("No, we do not collect data") – via Carls Apple
//      ID-session (apple-webb.rb). Saknas sessionen säger skriptet till. Apple ID skrivs ut (codemagic.yaml).
// Nycklar: App Store Connect-nyckeln "Codemagic" (Downloads/AuthKey_94H7H2CY53.p8), Codemagic-token
// (.secrets/codemagic.txt), distributionsnyckeln (.secrets/apple-dist-8bitcat.key, certifikat XVHF37T5LZ).
// Inget hemligt skrivs ut.
import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const BUNDLE = opt('bundle'), NAMN = opt('namn');
if (!BUNDLE || !NAMN) { console.log('använd: --bundle <id> --namn "<namn>" [--repo <git-url>]'); process.exit(1); }

// ---------- App Store Connect ----------
const ISS = '08e19ca3-bbeb-4a09-8096-06f1e3eb6e4b', KID = '94H7H2CY53';
const p8 = fs.readFileSync('C:/Users/palss/Downloads/AuthKey_94H7H2CY53.p8', 'utf8');
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const jwt = () => { const now = Math.floor(Date.now() / 1000); const h = b64({ alg: 'ES256', kid: KID, typ: 'JWT' }), p = b64({ iss: ISS, iat: now - 60, exp: now + 540, aud: 'appstoreconnect-v1' }); return `${h}.${p}.${crypto.sign('sha256', Buffer.from(`${h}.${p}`), { key: p8, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`; };
async function asc(method, p, body) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + p, { method, headers: { Authorization: `Bearer ${jwt()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(`${method} ${p} → ${r.status}: ${t.slice(0, 400)}`); return t ? JSON.parse(t) : null;
}
let bid = (await asc('GET', `/v1/bundleIds?filter[identifier]=${BUNDLE}`)).data.find((d) => d.attributes.identifier === BUNDLE);
if (bid) console.log(`✓ App ID finns: ${BUNDLE} (${bid.id})`);
else { bid = (await asc('POST', '/v1/bundleIds', { data: { type: 'bundleIds', attributes: { identifier: BUNDLE, name: NAMN, platform: 'UNIVERSAL' } } })).data; console.log(`+ App ID skapat: ${BUNDLE} (${bid.id})`); }

// ---------- appen i App Store Connect + App Privacy ----------
// New App och App Privacy saknar officiellt API: de görs med Carls Apple ID-session (app/tools/apple-webb.rb,
// fastlane/spaceship). Sessionen skapas ungefär en gång i månaden med app/tools/apple-inloggning.ps1.
const RUBY = 'C:/Ruby33-x64/bin/ruby.exe', WEBB = path.join(path.dirname(fileURLToPath(import.meta.url)), 'apple-webb.rb');
const webb = (...x) => { try { return { ok: true, ut: execFileSync(RUBY, [WEBB, ...x], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; } catch (e) { return { ok: false, ut: String(e.stdout || '') + String(e.stderr || '') }; } };
const sista = (s) => s.trim().split('\n').pop();
let a = (await asc('GET', `/v1/apps?filter[bundleId]=${BUNDLE}`)).data.find((x) => x.attributes.bundleId === BUNDLE);
if (!a) {
  const r = webb('ny-app', BUNDLE, NAMN, BUNDLE.split('.').pop(), 'en-US');
  console.log(r.ok ? `+ ${sista(r.ut)}` : `✗ New App: ${sista(r.ut)}`);
  a = (await asc('GET', `/v1/apps?filter[bundleId]=${BUNDLE}`)).data.find((x) => x.attributes.bundleId === BUNDLE);
}
if (a) {
  console.log(`✓ Appen finns i App Store Connect: ${a.attributes.name} – Apple ID ${a.id} (codemagic.yaml APP_STORE_APPLE_ID)`);
  const p = webb('privacy', BUNDLE);
  console.log(p.ok ? p.ut.trim().split('\n').map((l) => '✓ ' + l).join('\n') : `✗ App Privacy: ${sista(p.ut)}`);
  // EU:s näringsidkarstatus – utan den syns appen inte i något EU-land (APPSTORE-AUTOMATION.md, fallgropar)
  const d = webb('dsa', BUNDLE);
  console.log(d.ok ? `✓ ${sista(d.ut)}` : `✗ EU-status (DSA): ${sista(d.ut)}`);
}
