import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHmac} from 'node:crypto';
import {handle,signedEnvelope} from '../cloudflare/worker.mjs';
const secret='synthetic-test-key-not-a-real-credential-123456';
const origin='https://payment.blueconnect.id';
const env={BRIDGE_SECRET:secret,APPS_SCRIPT_URL:'https://script.google.com/macros/s/test/exec',ASSETS:{fetch:async()=>new Response('form')}};
function backend(){const calls=[];const props={CLOUDFLARE_BRIDGE_SECRET:secret,EVIDENCE_UPLOADS_READY:'true'};const context=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},Utilities:{computeHmacSha256Signature:(message,key)=>Array.from(createHmac('sha256',key).update(message).digest())},ContentService:{MimeType:{JSON:'json'},createTextOutput:text=>({text,setMimeType(){return this}})}});vm.runInContext(fs.readFileSync(new URL('../Code.gs',import.meta.url),'utf8'),context);context.uploadEvidence_=input=>{calls.push(input);return [{name:'proof.pdf',url:'https://drive.google.com/file/d/test/view',folderUrl:'https://drive.google.com/drive/folders/batch-test'}]};return {calls,context,fetch:async(_url,options)=>new Response(context.doPost({postData:{contents:options.body}}).text,{headers:{'Content-Type':'application/json'}})};}
test('static application is served by asset binding',async()=>assert.equal(await (await handle(new Request(origin+'/'),env)).text(),'form'));
test('config roundtrip verifies Web Crypto signature with Apps Script HMAC',async()=>{const b=backend();const result=await handle(new Request(origin+'/api/config'),env,b.fetch);assert.equal(result.status,200);assert.deepEqual(await result.json(),{enabled:true,recordingEnabled:false,portalAuthRequired:false});assert.equal(b.calls.length,0)});
test('upload roundtrip forwards only to fixed Apps Script endpoint',async()=>{const b=backend();const input={requestId:'example',files:[]};const response=await handle(new Request(origin+'/api/evidence',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(input)}),env,b.fetch);assert.equal(response.status,200);assert.deepEqual(JSON.parse(JSON.stringify(b.calls[0])),input);assert.match((await response.json())[0].url,/drive.google.com/)});
test('reject bad signature, stale timestamp and tampered payload at Google boundary',async()=>{const b=backend();const signed=await signedEnvelope(JSON.stringify({action:'upload',input:{files:[]}}),secret);for(const envelope of [{...signed,signature:'0'.repeat(64)},{...signed,timestamp:Date.now()-600000},{...signed,payload:JSON.stringify({action:'upload',input:{different:true}})}])assert.equal(JSON.parse(b.context.doPost({postData:{contents:JSON.stringify(envelope)}}).text).ok,false);assert.equal(b.calls.length,0)});
test('reject wrong origins, invalid content type, unknown API paths and large body',async()=>{assert.equal((await handle(new Request(origin+'/api/config',{headers:{origin:'https://untrusted.example'}}),env)).status,403);assert.equal((await handle(new Request(origin+'/api/evidence',{method:'POST',body:'hi'}),env)).status,415);assert.equal((await handle(new Request(origin+'/api/other'),env)).status,404);assert.equal((await handle(new Request(origin+'/api/evidence',{method:'POST',headers:{'Content-Type':'application/json','Content-Length':String(15*1024*1024)},body:'{}'}),env)).status,413)});
test('fail closed on missing secret or arbitrary upstream; hide upstream response details',async()=>{assert.equal((await handle(new Request(origin+'/api/config'),{...env,BRIDGE_SECRET:''})).status,503);assert.equal((await handle(new Request(origin+'/api/config'),{...env,APPS_SCRIPT_URL:'https://untrusted.example'})).status,503);const result=await handle(new Request(origin+'/api/config'),env,async()=>{throw Error('sensitive-provider-details')});assert.equal(result.status,502);assert.ok(!(await result.text()).includes('sensitive-provider-details'))});
test('JSON fragments cannot inject a second action',async()=>{const result=await handle(new Request(origin+'/api/evidence',{method:'POST',headers:{'Content-Type':'application/json'},body:'{},"action":"config"'}),env,async()=>{throw Error('must not call')});assert.equal(result.status,400)});

test('normalizes trailing and repeated slashes in API routes',async()=>{for(const route of ['/api/config/','/api//config','/api/config?test=1']){const b=backend();const response=await handle(new Request(origin+route),env,b.fetch);assert.equal(response.status,200);assert.deepEqual(await response.json(),{enabled:true,recordingEnabled:false,portalAuthRequired:false});assert.equal(response.headers.get('X-Blueconnect-Api'),'2');}const response=await handle(new Request(origin+'/api/other'),env);const data=await response.json();assert.equal(data.code,'API_ROUTE_NOT_FOUND');assert.equal(data.path,'/api/other')});

test('signed submissions API reaches the record handler',async()=>{const b=backend();b.context.saveSubmissionRecord_=input=>({id:input.id,savedAt:'test'});const response=await handle(new Request(origin+'/api/submissions',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({id:'test-id',data:{}})}),env,b.fetch);assert.equal(response.status,200);assert.deepEqual(await response.json(),{id:'test-id',savedAt:'test'});const large=await handle(new Request(origin+'/api/submissions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:'x'.repeat(40001)})}),env,b.fetch);assert.equal(large.status,413)});

test('signed folder-name update reaches the owner-validated handler',async()=>{const b=backend();b.context.updateEvidenceFolder_=input=>({folderUrl:input.folderUrl});const input={requestId:'test-session',folderUrl:'https://drive.google.com/drive/folders/test',metadata:{applicant:'Dani',requestType:'Sales',requestDate:'2026-10-31'}};const response=await handle(new Request(origin+'/api/evidence-folder',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(input)}),env,b.fetch);assert.equal(response.status,200);assert.deepEqual(await response.json(),{folderUrl:input.folderUrl})});

test('embedded request form uses canonical assets without redirecting to the frame-blocked portal',async()=>{const {sessionCookie}=await import('../cloudflare/auth.mjs');const authEnv={...env,PORTAL_ENABLED:'true',AUTH_SECRET:'synthetic-session-secret-at-least-32-characters'},cookie=await sessionCookie({id:'applicant',email:'applicant@example.com',name:'Applicant'},authEnv),seen=[];authEnv.ASSETS={fetch:async request=>{const path=new URL(request.url).pathname;seen.push(path);if(path==='/index.html')return Response.redirect(origin+'/',307);if(path==='/portal.html')return Response.redirect(origin+'/portal',307);return new Response(path==='/'?'request form':'portal',{headers:{'X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'"}});}};const backend=async()=>Response.json({ok:true,data:{id:'applicant',role:'PEMOHON',profile:{name:'Applicant'}}});const response=await handle(new Request(origin+'/request-form',{headers:{cookie}}),authEnv,backend);assert.equal(response.status,200);assert.equal(response.headers.get('location'),null);assert.equal(await response.text(),'request form');assert.equal(response.headers.get('X-Frame-Options'),'SAMEORIGIN');assert.match(response.headers.get('Content-Security-Policy'),/frame-ancestors 'self'/);assert.ok(!response.headers.get('Content-Security-Policy').includes("frame-ancestors 'none'"));const portal=await handle(new Request(origin+'/'),authEnv,backend);assert.equal(portal.status,200);assert.equal(await portal.text(),'portal');assert.equal(portal.headers.get('X-Frame-Options'),'DENY');assert.deepEqual(seen,['/','/portal']);const unauthenticated=await handle(new Request(origin+'/request-form'),authEnv,backend);assert.equal(unauthenticated.status,401);const denied=await handle(new Request(origin+'/request-form',{headers:{cookie}}),authEnv,async()=>Response.json({ok:true,data:{role:'ADMIN',profile:{name:'Admin'}}}));assert.equal(denied.status,403);});

test('API timing contains only numeric durations and call count and preserves response semantics',async()=>{
 const response=await handle(new Request(origin+'/api/auth/config'),{...env,PORTAL_ENABLED:'true',AUTH_SECRET:secret},async()=>{throw Error('Unexpected upstream call');});
 assert.equal(response.status,200);
 const timing=response.headers.get('Server-Timing');
 assert.match(timing,/total;dur=\d/);
 assert.match(timing,/backend_calls;desc="0"/);
 assert.equal(timing.includes(secret),false);
 assert.equal(response.headers.get('Cache-Control'),'no-store');
 assert.equal((await response.json()).method,'password');
});
test('asset responses are not modified with API timing',async()=>{
 const response=await handle(new Request(origin+'/logo.png'),env);
 assert.equal(response.headers.get('Server-Timing'),null);
 assert.equal(await response.text(),'form');
});

test('protected attachment endpoint accepts only an authenticated invoice reference and sends private binary',async()=>{
 const {sessionCookie}=await import('../cloudflare/auth.mjs');
 const authEnv={...env,PORTAL_ENABLED:'true',AUTH_SECRET:'test-secret-at-least-thirty-two-characters'};
 const cookie=await sessionCookie({id:'applicant',email:'applicant@example.com',name:'Applicant'},authEnv);
 let calls=0;
 const upstream=async(url,options)=>{calls++;const payload=JSON.parse(JSON.parse(options.body).payload);
  assert.equal(payload.actor.id,'applicant');assert.deepEqual(payload.input,{action:'attachment',id:'invoice-1',kind:'evidence',index:0});
  return Response.json({ok:true,data:{name:'evidence.pdf',type:'application/pdf',base64:Buffer.from('%PDF-test').toString('base64')}});
 };
 const url=origin+'/api/invoice-attachment?id=invoice-1&kind=evidence&index=0';
 assert.equal((await handle(new Request(url),authEnv,upstream)).status,401);assert.equal(calls,0);
 assert.equal((await handle(new Request(url.replace('index=0','index=10'),{headers:{cookie}}),authEnv,upstream)).status,400);assert.equal(calls,0);
 const resp=await handle(new Request(url,{headers:{cookie}}),authEnv,upstream);
 assert.equal(resp.status,200);assert.equal(await resp.text(),'%PDF-test');assert.match(resp.headers.get('content-disposition'),/^attachment/);assert.match(resp.headers.get('cache-control'),/no-store/);
 const preview=await handle(new Request(url+'&preview=1',{headers:{cookie}}),authEnv,upstream);assert.match(preview.headers.get('content-disposition'),/^inline/);
 const denied=await handle(new Request(url,{headers:{cookie}}),authEnv,async()=>Response.json({ok:false,error:'internal-private-details'}));
 assert.equal(denied.status,404);assert.ok(!(await denied.text()).includes('internal-private-details'));
});
