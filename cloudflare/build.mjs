import fs from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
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
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function pngChunk(type,data){const name=Buffer.from(type),length=Buffer.alloc(4),check=Buffer.alloc(4);length.writeUInt32BE(data.length);check.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([length,name,data,check]);}
function invoiceIcon(size){const scan=Buffer.alloc(size*(1+size*4));for(let y=0;y<size;y++){for(let x=0;x<size;x++){const u=x/size,v=y/size;const stem=u>=.31&&u<=.40&&v>=.25&&v<=.75;const top=u>=.38&&u<=.69&&((u-.49)/.20)**2+((v-.385)/.135)**2<=1;const bottom=u>=.38&&u<=.70&&((u-.49)/.21)**2+((v-.615)/.135)**2<=1;const holeTop=u>=.415&&u<=.585&&((u-.475)/.11)**2+((v-.385)/.058)**2<=1;const holeBottom=u>=.415&&u<=.595&&((u-.48)/.115)**2+((v-.615)/.058)**2<=1;const white=(stem||top||bottom)&&!holeTop&&!holeBottom;const pos=y*(1+size*4)+1+x*4;scan[pos]=white?255:8;scan[pos+1]=white?255:127;scan[pos+2]=white?255:115;scan[pos+3]=255;}}const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',ihdr),pngChunk('IDAT',deflateSync(scan)),pngChunk('IEND',Buffer.alloc(0))]);}
for(const size of [180,192,512])await fs.writeFile('public/icons/invoice-'+size+'.png',invoiceIcon(size));
