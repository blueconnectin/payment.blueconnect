const {chromium}=require(process.env.DASHBOARD_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const base='https://invoice-ux.test',portal=fs.readFileSync('Portal.html','utf8'),form=fs.readFileSync('Index.html','utf8');
const profile={name:'Pemohon Uji',phone:'081234567890',address:'Alamat Uji',bank:'BCA',accountNumber:'00123',accountOwner:'Pemohon Uji'};
const masterData=[{kind:'project',name:'FTTH',active:true},{kind:'work',name:'Reimburst',category:'Non Projek',unit:'Pengeluaran',detailMode:'object_amount',active:true},{kind:'unit',name:'Pengeluaran',active:true}];
const old={id:'stale-draft',owner:'u1',status:'DRAFT',applicant:'Pemohon Uji',number:'',type:'Reimburst',requestDate:'2026-12-30',total:10000};
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.DASHBOARD_CHROME?{executablePath:process.env.DASHBOARD_CHROME}:{})});try{
for(const width of [360,390,768,1024,1440]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];let invoiceRequests=[],writes=0;
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('portal-active-draft-u1','stale-draft'));
 await page.route(base+'/**',async route=>{
 const req=route.request(),u=new URL(req.url());if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:portal});
 if(u.pathname==='/icons/payment-logo-transparent-v4.png')return route.fulfill({contentType:'image/png',body:fs.readFileSync('Payment_logo_transparent.png')});if(u.pathname==='/request-form'){invoiceRequests.push(u.searchParams.get('invoice'));return route.fulfill({contentType:'text/html',body:form});}
 if(u.pathname==='/api/me')return route.fulfill({json:{id:'u1',email:'pemohon@example.test',role:'PEMOHON',name:profile.name,profile}});
 if(u.pathname==='/api/auth/config')return route.fulfill({json:{enabled:true}});
 if(u.pathname==='/api/config'){if(u.searchParams.get('invoice')==='stale-draft')return route.fulfill({status:400,json:{error:'Draf tidak tersedia'}});return route.fulfill({json:{enabled:true,portalAuthRequired:true,portalEnabled:true,profile,masterData}});}
 if(u.pathname==='/api/portal'){const value=req.postDataJSON();if(value.action==='list')return route.fulfill({json:[old]});if(value.action==='notices')return route.fulfill({json:[]});if(value.action==='masterData')return route.fulfill({json:masterData});writes++;return route.fulfill({status:400,json:{error:'No write allowed in navigation test'}});}
 return route.fulfill({status:404,body:''});
 });
 await page.goto(base);await page.locator('#invoiceList [data-applicant-edit]').waitFor({state:'attached'});
 await page.locator('#createNav').click();const frame=page.frameLocator('#requestFrame');
 await frame.locator('#applicant').waitFor({state:'visible'});await frame.locator('#primaryTypeSelect option').nth(1).waitFor({state:'attached'});
 assert.equal(invoiceRequests.at(-1),null,'Buat invoice opens a blank form despite stale remembered draft');
 assert.equal(await page.evaluate(()=>localStorage.getItem('portal-active-draft-u1')),'stale-draft','remembered draft is not deleted');
 const count=invoiceRequests.length;await page.locator('#createNav').click();assert.equal(invoiceRequests.length,count,'Clicking active Create tab does not reload the form');
 if(process.env.PAYMENT_UI_DIR&&[390,768,1024,1440].includes(width)){fs.mkdirSync(process.env.PAYMENT_UI_DIR,{recursive:true});await page.screenshot({path:process.env.PAYMENT_UI_DIR+'/'+width+'-fresh-invoice.png',animations:'disabled',fullPage:true});}
 await frame.locator('#applicant').evaluate(el=>el.ownerDocument.defaultView.parent.postMessage({type:'invoice-draft-saved',id:'saved-draft-test'},location.origin));
 await page.waitForFunction(()=>location.hash.includes('id=saved-draft-test'));assert.equal(invoiceRequests.length,count,'Autosave updates the URL without reloading the form');
 // Existing draft remains accessible from the list and errors safely preserve the gate.
 await page.locator('nav [data-page="list"]').click();await page.locator('#invoiceList .invoice-action-menu summary').click();await page.locator('[data-applicant-edit]').click();await frame.locator('#returnInvoiceList').waitFor({state:'visible'});
 assert.equal(invoiceRequests.at(-1),'stale-draft');if(process.env.PAYMENT_UI_DIR&&width===390){await frame.locator('#serviceLoadPanel').scrollIntoViewIfNeeded();await page.screenshot({path:process.env.PAYMENT_UI_DIR+'/390-draft-recovery.png',animations:'disabled'});}assert.equal(await frame.locator('#addAdditionalItem').isDisabled(),true);assert.equal(await frame.locator('#reviewButton').isDisabled(),true);assert.equal(await frame.locator('[data-wizard-next="1"]').isDisabled(),true);
 await frame.locator('#returnInvoiceList').click();await page.waitForURL(base+'/#page=list');await page.locator('#invoiceList [data-applicant-edit]').waitFor({state:'attached'});
 assert.equal(page.url(),base+'/#page=list');assert.equal(writes,0);assert.deepEqual(errors,[]);await page.close();console.log('PASS fresh invoice, stale draft recovery, and navigation without writes '+width);
}
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
