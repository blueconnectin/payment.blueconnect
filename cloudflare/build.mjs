import fs from 'node:fs/promises';
import sharp from 'sharp';
import {execFileSync} from 'node:child_process';
// Publish only the browser application, never repository files or credentials.
await fs.mkdir('public',{recursive:true});
await fs.writeFile('public/index.html',await fs.readFile('Index.html'));
await fs.writeFile('public/portal.html',await fs.readFile('Portal.html'));
let commit = process.env.GITHUB_SHA || process.env.CF_PAGES_COMMIT_SHA;
if (!commit) {try {commit = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();} catch {commit = 'local';}}
await fs.writeFile('public/version.json',JSON.stringify({commit})+'\n');
await fs.writeFile('public/_headers',`/
  Cache-Control: no-cache
/index.html
  Cache-Control: no-cache
/version.json
  Cache-Control: no-store
/invoice-sw.js
  Cache-Control: no-cache
/manifest.webmanifest
  Content-Type: application/manifest+json
  Cache-Control: no-cache
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'; frame-src 'self' https://drive.google.com https://onesignal.com https://*.onesignal.com
`);
console.log('Built application, release version, and security headers.');

await fs.copyFile('cloudflare/manifest.webmanifest','public/manifest.webmanifest');
await fs.copyFile('cloudflare/invoice-sw.js','public/invoice-sw.js');
await fs.mkdir('public/icons',{recursive:true});
// Resize the uploaded original; retain its artwork and transparent edges.
const source=await sharp('Payment_logo.png').trim({threshold:10}).png().toBuffer();
for(const size of [180,192,512]){
 const logo=await sharp(source).resize(Math.round(size*.84),Math.round(size*.84),{fit:'inside'}).toBuffer();
 await sharp({create:{width:size,height:size,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite([{input:logo,gravity:'centre'}]).png().toFile('public/icons/payment-logo-v4-'+size+'.png');
}
const maskableLogo=await sharp(source).resize(348,348,{fit:'inside'}).toBuffer();
await sharp({create:{width:512,height:512,channels:4,background:'#ffffff'}}).composite([{input:maskableLogo,gravity:'centre'}]).png().toFile('public/icons/payment-logo-v4-maskable-512.png');
await sharp(source).resize({width:512,height:512,fit:'inside',withoutEnlargement:true}).png().toFile('public/icons/payment-logo-v4.png');

// Transparent artwork is used inside the app; platform icons retain their safe canvas.
await sharp('Payment_logo_transparent.png').trim({threshold:10}).resize({width:512,height:512,fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toFile('public/icons/payment-logo-transparent-v4.png');
