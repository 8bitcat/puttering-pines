import fs from 'fs';import crypto from 'crypto';
const s=fs.readFileSync('app/tools/asc-app.mjs','utf8');const g=(n)=>s.match(new RegExp(n+" = '([^']+)'"))[1];
const key=fs.readFileSync(g('KEYFILE'),'utf8'),b=(o)=>Buffer.from(JSON.stringify(o)).toString('base64url'),n=Math.floor(Date.now()/1000);
const h=b({alg:'ES256',kid:g('KID'),typ:'JWT'}),p=b({iss:g('ISS'),iat:n-60,exp:n+600,aud:'appstoreconnect-v1'});
const r=await fetch('https://api.appstoreconnect.apple.com/v1/apps?limit=1',{headers:{Authorization:`Bearer ${h}.${p}.${crypto.sign('sha256',Buffer.from(`${h}.${p}`),{key,dsaEncoding:'ieee-p1363'}).toString('base64url')}`}});
console.log(r.status,r.headers.get('x-rate-limit'),new Date().toLocaleTimeString());
