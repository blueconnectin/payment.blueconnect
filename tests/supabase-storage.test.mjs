import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const source=readFileSync('Portal.gs','utf8');
function setup(props={},fetch){
 const calls=[];const context=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},UrlFetchApp:{fetch:(url,options)=>{calls.push({url,options});return fetch(url,options)}},SpreadsheetApp:{openById:()=>{throw Error('unexpected Sheets access')}},console});
 vm.runInContext(source,context);return {context,calls};
}
test('Sheets remains the default and unknown storage fails closed',()=>{
 let {context}=setup();assert.equal(context.portalSupabaseEnabled_(),false);
 ({context}=setup({PORTAL_STORAGE:'other'}));assert.throws(()=>context.portalSupabaseEnabled_());
});
test('configured Supabase writes the existing object and preserves keys',()=>{
 const props={PORTAL_STORAGE:'supabase',SUPABASE_URL:'https://fntnevaoaqulwwvswvmy.supabase.co',SUPABASE_SERVER_KEY:'test-server-key'};
 let {context,calls}=setup(props,()=>({getResponseCode:()=>201,getContentText:()=>''}));
 context.portalPut_('Invoice','old-id',{id:'old-id',total:12500,status:'DRAFT'});
 const body=JSON.parse(calls[0].options.payload);assert.deepEqual(body,{collection:'Invoice',record_key:'old-id',payload:{id:'old-id',total:12500,status:'DRAFT'}});
 assert.equal(calls[0].options.followRedirects,false);
});
test('reads filter keys and failures never fall back to Sheets or reveal response body',()=>{
 const props={PORTAL_STORAGE:'supabase',SUPABASE_URL:'https://fntnevaoaqulwwvswvmy.supabase.co',SUPABASE_SERVER_KEY:'test-server-key'};
 let {context,calls}=setup(props,()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify([{payload:{id:'saved'}}])}));
 assert.equal(context.portalGet_('Invoice','a&b').id,'saved');assert.match(calls[0].url,/record_key=eq.a%26b/);
 ({context}=setup(props,()=>({getResponseCode:()=>401,getContentText:()=>'secret diagnostic'})));
 assert.throws(()=>context.portalGet_('Invoice','x'),/Database tidak dapat diakses/);
});
test('pagination reads beyond 500 records',()=>{
 const props={PORTAL_STORAGE:'supabase',SUPABASE_URL:'https://fntnevaoaqulwwvswvmy.supabase.co',SUPABASE_SERVER_KEY:'test'};
 let count=0;const {context}=setup(props,()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify(Array.from({length:count++?1:500},(_,i)=>({record_key:String(i),payload:{i}})))}));
 assert.equal(context.portalRows_('Invoice').length,501);assert.equal(count,2);
});

test('master rows fetched once per request, copied defensively and invalidated on write',()=>{
 const props={PORTAL_STORAGE:'supabase',SUPABASE_URL:'https://fntnevaoaqulwwvswvmy.supabase.co',SUPABASE_SERVER_KEY:'test'};
 let version=1;
 const {context,calls}=setup(props,(url,options)=>{if(options.method==='post')version=2;return {getResponseCode:()=>200,getContentText:()=>JSON.stringify([{record_key:'m',payload:{version}}])};});
 context.portalWithinRequest_(()=>{
   const first=context.portalRows_('Master');first[0].value.version=999;
   assert.equal(context.portalRows_('Master')[0].value.version,1);
   assert.equal(calls.length,1);
   context.portalPut_('Master','m',{version:2});
   assert.equal(context.portalRows_('Master')[0].value.version,2);
 });
 assert.equal(calls.length,3);
 context.portalWithinRequest_(()=>context.portalRows_('Master'));
 assert.equal(calls.length,4);
});

test('summary uses compact view and filters applicant owner while preserving staff reads',()=>{
 const props={PORTAL_STORAGE:'supabase',SUPABASE_URL:'https://fntnevaoaqulwwvswvmy.supabase.co',SUPABASE_SERVER_KEY:'test'};
 const {context,calls}=setup(props,()=>({getResponseCode:()=>200,getContentText:()=>'[]'}));
 context.portalSummaryRows_({id:'owner&x',role:'PEMOHON'});
 assert.match(calls[0].url,/portal_invoice_summaries/);assert.match(calls[0].url,/payload-%3E%3Eowner=eq.owner%26x/);
 context.portalSummaryRows_({id:'admin',role:'ADMIN'});
 assert.equal(calls[1].url.includes('owner=eq.'),false);
 context.portalSummaryRows_({id:'finance',role:'FINANCE'});
 assert.equal(calls[2].url.includes('owner=eq.'),false);
 assert.throws(()=>context.portalSupabaseRequest_('get','',undefined,'other'));
});

test('applicant summary URL has no raw angle brackets and transport failures hide URLs',()=>{
 const props={PORTAL_STORAGE:'supabase',SUPABASE_URL:'https://fntnevaoaqulwwvswvmy.supabase.co',SUPABASE_SERVER_KEY:'test'};
 const {context,calls}=setup(props,(url)=>{assert.equal(/[<>]/.test(url),false);return {getResponseCode:()=>200,getContentText:()=>'[]'};});
 context.portalSummaryRows_({id:'05a00a2c-9a10-4316-ab93-d0cd625b8c84',role:'PEMOHON'});
 const parsed=new URL(calls[0].url);
 assert.equal(parsed.searchParams.get('payload->>owner'),'eq.05a00a2c-9a10-4316-ab93-d0cd625b8c84');
 const broken=setup(props,()=>{throw Error('Invalid argument: private-url');});
 assert.throws(()=>broken.context.portalSummaryRows_({id:'x',role:'PEMOHON'}),error=>error.message==='Database belum dapat dihubungi. Silakan coba kembali.');
});

test('record cache is request-local, defensive, and invalidated after successful writes',()=>{
 const props={PORTAL_STORAGE:'supabase',SUPABASE_URL:'https://fntnevaoaqulwwvswvmy.supabase.co',SUPABASE_SERVER_KEY:'test'};
 let version=1;const {context,calls}=setup(props,(url,options)=>{if(options.method==='post')version=2;return {getResponseCode:()=>200,getContentText:()=>JSON.stringify([{payload:{id:'a',version}}])};});
 context.portalWithinRequest_(()=>{
  const account=context.portalGet_('Akun','a');account.version=99;
  assert.equal(context.portalGet_('Akun','a').version,1);assert.equal(calls.length,1);
  context.portalPut_('Akun','a',{id:'a',version:2});
  assert.equal(context.portalGet_('Akun','a').version,2);
 });
 assert.equal(calls.length,3);
 context.portalWithinRequest_(()=>context.portalGet_('Akun','a'));assert.equal(calls.length,4);
});
test('duplicate candidates filter same owner and active statuses with encoded URL and pagination',()=>{
 const props={PORTAL_STORAGE:'supabase',SUPABASE_URL:'https://fntnevaoaqulwwvswvmy.supabase.co',SUPABASE_SERVER_KEY:'test'};
 let page=0;const {context,calls}=setup(props,url=>{
  assert.equal(/[<>]/.test(url),false);
  return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(Array.from({length:page++?1:500},(_,n)=>({record_key:String(n),payload:{id:String(n)}})))};
 });
 const rows=context.portalFilteredInvoiceRows_('&payload-%3E%3Eowner=eq.owner-1&payload-%3E%3Estatus=not.in.(DRAFT,REJECTED,DELETED)');
 assert.equal(rows.length,501);
 const query=new URL(calls[0].url).searchParams;
 assert.equal(query.get('payload->>owner'),'eq.owner-1');
 assert.equal(query.get('payload->>status'),'not.in.(DRAFT,REJECTED,DELETED)');
 assert.match(calls[1].url,/offset=500/);
});
