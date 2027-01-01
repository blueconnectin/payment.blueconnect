import sharp from 'sharp';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {inflateSync} from 'node:zlib';
test('PWA build publishes manifest, valid PNG icons, and a fresh worker',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'invoice-pwa-'));
 try{await fs.mkdir(path.join(dir,'cloudflare'));for(const file of ['Index.html','Portal.html','cloudflare/build.mjs','cloudflare/manifest.webmanifest','cloudflare/invoice-sw.js','Payment_logo.png','Payment_logo_transparent.png'])await fs.copyFile(file,path.join(dir,file));
 await fs.symlink(path.resolve('node_modules'),path.join(dir,'node_modules'),'dir');
 execFileSync(process.execPath,['cloudflare/build.mjs'],{cwd:dir,env:{...process.env,GITHUB_SHA:'pwa-test'},stdio:'pipe'});
 const manifest=JSON.parse(await fs.readFile(path.join(dir,'public/manifest.webmanifest'),'utf8'));assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'/');assert.equal(manifest.scope,'/');assert.ok(manifest.icons.some(icon=>icon.purpose==='maskable'&&icon.src.includes('payment-logo-v4-maskable')));assert.ok(manifest.icons.every(icon=>icon.src.includes('payment-logo-v4')));
 for(const size of [180,192,512]){const png=await fs.readFile(path.join(dir,'public/icons/payment-logo-v4-'+size+'.png'));assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);let offset=8,chunks=[];while(offset<png.length){const length=png.readUInt32BE(offset),type=png.toString('ascii',offset+4,offset+8);if(type==='IDAT')chunks.push(png.subarray(offset+8,offset+8+length));offset+=12+length;}assert.equal(inflateSync(Buffer.concat(chunks)).length,size*(size*4+1));}
 const html=await fs.readFile(path.join(dir,'public/portal.html'),'utf8');assert.match(html,/rel="manifest"/);assert.match(html,/apple-touch-icon/);assert.match(html,/id="installInvoice"/);assert.match(html,/class="portal-brand-mark portal-brand-image" src="\/icons\/payment-logo-transparent-v4.png"/);assert.doesNotMatch(html,/id="loadingPanel"|Memeriksa sesi…/);assert.match(html,/apple-touch-icon" href="\/icons\/payment-logo-v4-180.png"/);const maskable=await fs.readFile(path.join(dir,'public/icons/payment-logo-v4-maskable-512.png'));assert.equal(maskable.readUInt32BE(16),512);assert.equal(maskable.readUInt32BE(20),512);assert.ok((await fs.stat(path.join(dir,'public/icons/payment-logo-v4.png'))).size>1000);
 const transparent=await sharp(path.join(dir,'public/icons/payment-logo-transparent-v4.png')).stats();assert.equal(transparent.channels[3].min,0);assert.ok(transparent.channels[3].max>0);
 const headers=await fs.readFile(path.join(dir,'public/_headers'),'utf8');assert.ok(headers.includes('/invoice-sw.js\n  Cache-Control: no-cache'));assert.match(headers,/worker-src 'self'/);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('PWA worker never caches API data and shows a useful offline navigation response',async()=>{
 const handlers={};let mode='online',networkCalls=0;const context={self:{location:{origin:'https://invoice.test'},addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting(){},clients:{claim(){return Promise.resolve();}}},URL,Response,fetch:async()=>{networkCalls++;if(mode==='offline')throw Error('offline');return new Response('fresh');}};
 vm.runInNewContext(await fs.readFile('cloudflare/invoice-sw.js','utf8'),context);
 for(const pathname of ['/api/portal','/api/payment','/api/auth/login']){let intercepted=false;handlers.fetch({request:{mode:'same-origin',url:'https://invoice.test'+pathname},respondWith(){intercepted=true;}});assert.equal(intercepted,false);}
 let response;handlers.fetch({request:{mode:'navigate',url:'https://invoice.test/'},respondWith(p){response=p;}});assert.equal(await(await response).text(),'fresh');
 mode='offline';handlers.fetch({request:{mode:'navigate',url:'https://invoice.test/'},respondWith(p){response=p;}});const offline=await response;assert.equal(offline.status,503);assert.match(await offline.text(),/Tidak ada koneksi internet/);assert.equal(offline.headers.get('cache-control'),'no-store');assert.equal(networkCalls,2);
});

test('session restoration request stays silent while user actions keep loading feedback',async()=>{
 const html=await fs.readFile('Portal.html','utf8'),start=html.indexOf('async function api(path,body)'),end=html.indexOf('const portal=',start);assert.ok(start>=0&&end>start);
 let begins=0,ends=0;
 const context={window:{requestLoading:{begin(){begins++;},end(){ends++;}}},fetch:async()=>({ok:true,status:200,json:async()=>({ok:true})})};
 vm.runInNewContext(html.slice(start,end)+';globalThis.callApi=api;',context);
 await context.callApi('/api/me');assert.equal(begins,0);assert.equal(ends,0);
 await context.callApi('/api/portal',{action:'list'});assert.equal(begins,1);assert.equal(ends,1);
});

test('button loading follows clicked controls, prevents duplicates, and releases each request independently',async()=>{
 const html=await fs.readFile('Portal.html','utf8'),start=html.indexOf('window.requestLoading=(()=>'),end=html.indexOf('</script>',start);assert.ok(start>=0&&end>start);
 const handlers={},nodes={requestLoadingLine:{hidden:true},requestLoadingStatus:{hidden:true},requestLoadingText:{textContent:''}};
 const document={getElementById:id=>nodes[id],addEventListener:(name,fn)=>handlers[name]=fn,createElement:()=>({setAttribute(){},remove(){this.removed=true;}})};
 const context={window:{},document};vm.runInNewContext(html.slice(start,end),context);const loading=context.window.requestLoading,attrs=new Map(),classes=new Set(),button={disabled:false,isConnected:true,classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)},getAttribute:key=>attrs.get(key)??null,setAttribute:(key,value)=>attrs.set(key,value),removeAttribute:key=>attrs.delete(key),prepend(node){this.spinner=node;}};
 handlers.click({target:{closest:()=>button}});const token=loading.begin('Menyimpan');assert.equal(button.disabled,true);assert.equal(attrs.get('aria-busy'),'true');assert.equal(button.spinner.className,'button-request-spinner');assert.equal(nodes.requestLoadingStatus.hidden,true);assert.equal(nodes.requestLoadingLine.hidden,true);
 let blocked=false;handlers.click({target:{closest:()=>button},preventDefault(){blocked=true;},stopImmediatePropagation(){}});assert.equal(blocked,true);loading.end(token);assert.equal(button.disabled,false);assert.equal(attrs.has('aria-busy'),false);assert.equal(button.spinner.removed,true);
 const first=loading.begin('Memuat'),second=loading.begin('Memuat');assert.equal(nodes.requestLoadingLine.hidden,false);loading.end(first);assert.equal(nodes.requestLoadingLine.hidden,false);loading.end(second);assert.equal(nodes.requestLoadingLine.hidden,true);
 handlers.submit({submitter:button});button.disabled=true;const owned=loading.begin('Konfirmasi');loading.end(owned);assert.equal(button.disabled,true);
});

test('upload status works on browsers without has selectors and preserves existing evidence labels',async()=>{
 const html=await fs.readFile('Index.html','utf8'),start=html.indexOf('function markEvidenceUploaded(files)'),end=html.indexOf('function uploadToDrive(',start);
 assert.ok(start>=0&&end>start);
 const saved={textContent:'Bukti sebelumnya · akan dipakai kembali'},first={textContent:'Siap diunggah'},second={textContent:'Siap diunggah'};
 const row=(label,pending)=>({querySelector:selector=>selector==='.remove-file'?(pending?{}:null):selector==='.file-info small'?label:null});
 const context={form:{querySelectorAll(selector){if(selector.includes(':has('))throw new SyntaxError('unsupported selector');assert.equal(selector,'#evidenceList .file-item');return [row(saved,false),row(first,true),row(second,true)];}}};
 vm.runInNewContext(html.slice(start,end)+';globalThis.mark=markEvidenceUploaded;',context);
 context.mark([{size:1024*1024},{size:2*1024*1024}]);
 assert.equal(saved.textContent,'Bukti sebelumnya · akan dipakai kembali');assert.equal(first.textContent,'1.00 MB · Tersimpan di Drive');assert.equal(second.textContent,'2.00 MB · Tersimpan di Drive');
 context.mark([]);
});
