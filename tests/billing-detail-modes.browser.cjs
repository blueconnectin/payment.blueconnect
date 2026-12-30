const {chromium}=require(process.env.DASHBOARD_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync('Index.html','utf8').replace('function whatsappMessage(data) {','window.testReadAdditionalItems=readAdditionalItems; function whatsappMessage(data) {');
const profile={name:'Pemohon Uji',bank:'BCA',accountNumber:'001234',accountOwner:'Pemohon Uji'};
const masterData=[{kind:'project',name:'FTTH',active:true},{kind:'project',name:'FWA',active:true},...[
{name:'Reimburst',unit:'Pengeluaran',detailMode:'object_amount'},
{name:'Custom Receipt',unit:'Hari',detailMode:'object_amount'},
{name:'Custom Goods',unit:'Unit',detailMode:'object_quantity_price'},
{name:'FWA Service',unit:'Hari',detailMode:'object_amount',allowedProjects:['FWA']},
{name:'Inactive Service',unit:'Hari',detailMode:'object_amount',active:false}
].map(work=>({kind:'work',category:'Non Projek',active:true,allowedProjects:['FTTH'],...work})),...['Pengeluaran','Hari','Unit'].map(name=>({kind:'unit',name,active:true,decimal:false,projectUnit:true}))];
function price(data){
 const items=[];function add(object,quantity,price,unit){items.push({description:object,qty:quantity,unit,price,amount:quantity*price});}
 for(const group of [{type:data.requestType,unit:data.nonProjectUnit,reimbursementItems:data.reimbursementItems,lineItems:data.lineItems},...(data.additionalItems||[])]){
  if(group.reimbursementItems)for(const item of group.reimbursementItems)add(item.object,1,item.amount,group.unit);
  else if(group.lineItems)for(const item of group.lineItems)add(item.object,item.quantity,item.unitPrice,group.unit);
 }
 return items;
}
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.DASHBOARD_CHROME?{executablePath:process.env.DASHBOARD_CHROME}:{})});try{
 for(const width of [360,390,768,1024,1440]){
 const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];let saved,configMode='missing',masterReads=0;
 page.setDefaultTimeout(15000);page.setDefaultNavigationTimeout(15000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('https://billing.test/**',route=>{
  const url=new URL(route.request().url());
  if(url.pathname==='/'||url.pathname==='/request-form')return route.fulfill({contentType:'text/html',body:html});
  if(url.pathname==='/api/config'){
   if(configMode==='failed')return route.fulfill({status:503,json:{error:'Koneksi sementara belum tersedia'}});
   return route.fulfill({json:{enabled:true,portalEnabled:true,profile,...(configMode==='missing'?{}:{masterData}),...(url.searchParams.get('invoice')&&saved?{draft:saved}:{})}});
  }
  if(url.pathname==='/api/portal'){
   const input=route.request().postDataJSON();
   if(input.action==='masterData'){masterReads++;return route.fulfill({json:configMode==='failed'?masterData.map(e=>e.kind==='project'?{...e,active:false}:e):masterData});}
   if(input.action==='draft'){const items=price(input.data);saved={id:input.id,owner:'u1',status:'DRAFT',data:structuredClone(input.data),items,total:items.reduce((sum,item)=>sum+item.amount,0),evidence:[]};return route.fulfill({json:saved});}
   if(input.action==='get')return route.fulfill({json:saved});
  }
  return route.fulfill({status:404,body:''});
 });
 // A failed config may obtain the service catalog but cannot unlock the form.
 configMode='failed';
 await page.goto('https://billing.test/request-form');
 await page.locator('#retryServices').waitFor({state:'visible'});
 assert.equal(await page.locator('#addAdditionalItem').isDisabled(),true);
 assert.equal(await page.locator('#primaryTypeSelect').isDisabled(),true);
 assert.equal(await page.locator('#reviewButton').isDisabled(),true);
 assert.equal(masterReads,1);
 assert.equal(await page.locator('[name=projectType]').count(),0);
 // A valid config without inline master data uses the authenticated catalog fallback.
 configMode='missing';
 await page.locator('#retryServices').click();
 await page.waitForFunction(()=>document.getElementById('applicant').value==='Pemohon Uji'&&!document.getElementById('addAdditionalItem').disabled);
 assert.equal(masterReads,2);
 assert.equal(await page.locator('[name=projectType]').count(),2);
 assert.equal(await page.locator('#primaryTypeSelect option').count(),5);
 assert.equal(await page.locator('#primaryTypeSelect option[value="Inactive Service"]').count(),0);
 assert.equal(await page.locator('#serviceLoadPanel').isVisible(),false);
 configMode='normal';
 await page.locator('[data-wizard-next="1"]').click();await page.locator('#addAdditionalItem').click();
 await page.locator('#primaryTypeSelect').selectOption('Custom Receipt');
 await page.locator('#reimbursementRows [data-reimbursement-object]').first().fill('Primary object');
 await page.locator('#reimbursementRows [data-reimbursement-amount]').first().fill('12000');
 await page.locator('#savePrimaryItem').click();
 await page.waitForFunction(()=>document.getElementById('draftStatus').dataset.state==='saved');
 assert.equal(saved.total,12000);console.log('PASS primary custom amount '+width);
 await page.locator('#addAdditionalItem').click();
 let editor=page.locator('#itemEditPage .additional-item-card');
 // The native details toggle event moves the editor asynchronously.
 await editor.locator('[data-field=type]').waitFor({state:'visible'});
 assert.equal(await editor.locator('[data-field=type] option').count(),4);
 assert.equal(await editor.locator('[data-field=type] option[value="FWA Service"]').count(),0);
 assert.equal(await editor.locator('[data-field=type] option[value="Inactive Service"]').count(),0);
 await editor.locator('[data-field=type]').selectOption('Custom Receipt');
 assert.equal(await editor.locator('[data-field=dateStart]').isVisible(),false);
 await editor.locator('[data-additional-reimbursement-object]').first().fill('Receipt A');
 await editor.locator('[data-additional-reimbursement-amount]').first().fill('3000');
 await editor.locator('[data-additional-reimbursement-add]').click();
 await editor.locator('[data-additional-reimbursement-object]').nth(1).fill('Receipt B');
 await editor.locator('[data-additional-reimbursement-amount]').nth(1).fill('2000');
 await editor.locator('[data-save-additional]').click();
 await page.waitForFunction(()=>document.getElementById('draftStatus').dataset.state==='saved');
 assert.equal(saved.data.additionalItems[0].detailMode,'object_amount');assert.equal(saved.total,17000);console.log('PASS additional custom amount '+width);
 await page.locator('#addAdditionalItem').click();editor=page.locator('#itemEditPage .additional-item-card');
 await editor.locator('[data-field=type]').selectOption('Custom Goods');
 assert.equal(await editor.locator('[data-field=dateStart]').isVisible(),false);
 assert.equal(await editor.locator('[data-additional-reimbursement-amount]').first().isVisible(),false);
 await editor.locator('[data-additional-reimbursement-object]').first().fill('Tool');
 await editor.locator('[data-additional-item-quantity]').first().fill('1.5');
 await editor.locator('[data-additional-item-unit-price]').first().fill('4000');
 assert.equal(await editor.locator('[data-additional-item-quantity]').first().evaluate(el=>el.checkValidity()),false);
 await editor.locator('[data-additional-item-quantity]').first().fill('2');
 await editor.locator('[data-additional-reimbursement-add]').click();
 await editor.locator('[data-additional-reimbursement-object]').nth(1).fill('Cable');
 await editor.locator('[data-additional-item-quantity]').nth(1).fill('3');
 await editor.locator('[data-additional-item-unit-price]').nth(1).fill('1000');
 await editor.locator('[data-save-additional]').click();
 await page.waitForFunction(()=>document.getElementById('draftStatus').dataset.state==='saved');
 assert.equal(saved.data.additionalItems[1].detailMode,'object_quantity_price');assert.equal(saved.total,28000);console.log('PASS additional purchase '+width);
 const id=saved.id;await page.goto('https://billing.test/?invoice='+id);
 await page.waitForFunction(()=>document.getElementById('draftStatus').dataset.state==='saved');
 assert.equal(await page.evaluate(()=>window.testReadAdditionalItems()[1].lineItems.length),2);
 assert.equal(await page.evaluate(()=>window.testReadAdditionalItems()[1].lineItems[0].quantity),2);
 await page.locator('[data-wizard-next="1"]').click();
 await page.locator('#additionalItems .additional-item-card').nth(1).locator('summary').click();
 editor=page.locator('#itemEditPage .additional-item-card');
 await editor.locator('[data-additional-reimbursement-add]').click();
 assert.equal(await editor.locator('.reimbursement-row').count(),3);
 await editor.locator('.popup-close').click();
 await page.waitForFunction(()=>!document.body.classList.contains('editing-invoice-item'));
 assert.equal(await page.evaluate(()=>window.testReadAdditionalItems()[1].lineItems.length),2);
 await page.locator('#primaryItemEditor>summary>.delete-item').click();
 await page.waitForFunction(()=>document.getElementById('primaryTypeSelect').value==='Custom Receipt'&&document.querySelectorAll('#additionalItems .additional-item').length===1);
 assert.equal(await page.locator('#reimbursementRows [data-reimbursement-object]').count(),2);
 assert.equal(await page.locator('#reimbursementRows [data-reimbursement-object]').first().inputValue(),'Receipt A');
 assert.equal(await page.evaluate(()=>window.testReadAdditionalItems()[0].lineItems.length),2);
 await page.waitForFunction(()=>document.getElementById('draftStatus').dataset.state==='saved');assert.equal(saved.total,16000);
 assert.deepEqual(errors,[]);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
 await page.close();console.log('PASS billing mode consistency '+width);
 }
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
