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
