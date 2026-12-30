const {chromium}=require(process.env.DASHBOARD_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='https://invoice-polish.test',html=fs.readFileSync('Portal.html','utf8');
const profile={name:'Pemohon Uji',phone:'081234567890',address:'Alamat Uji',bank:'BCA',accountNumber:'00123',accountOwner:'Pemohon Uji'};
const long='Pekerjaan instalasi dan dokumentasi teknis dengan nama yang panjang untuk pengujian';
const master=[{kind:'project',name:'FTTH',active:true},{kind:'work',name:long,category:'Projek',unit:'Meter',detailMode:'work',active:true,allowedProjects:['FTTH']},{kind:'unit',name:'Meter',active:true,decimal:true,projectUnit:true}];
const accounts=[{name:'Nama pengguna panjang untuk pengujian kerapian antarmuka',email:'alamat.email.pengguna.sangat.panjang@example.test',role:'FINANCE',disabled:false,centralLinked:true}];
const archive=[{id:'arch1',number:'INV/BCI/2026/1234567890',applicant:'Nama Pemohon Panjang untuk Pengujian',total:9876543210,previousStatus:'SUBMITTED',deletedAt:'2026-12-30'}];
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.DASHBOARD_CHROME?{executablePath:process.env.DASHBOARD_CHROME}:{})});try{
 for(const width of [360,390,768,1024,1440]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];let role='ADMIN',writes=0;page.on('pageerror',e=>errors.push(e.message));
 await page.route(origin+'/**',async route=>{const req=route.request(),u=new URL(req.url());
 if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:html});
 if(u.pathname.startsWith('/icons/'))return route.fulfill({contentType:'image/png',body:fs.readFileSync('Payment_logo_transparent.png')});
 if(u.pathname==='/api/me')return route.fulfill({json:{id:'u1',name:'Akun Uji',email:'test@example.test',role,profile}});
 if(u.pathname==='/api/accounts')return req.method()==='GET'?route.fulfill({json:accounts}):(writes++,route.fulfill({status:400,json:{error:'NO_WRITES'}}));
 if(u.pathname==='/api/portal'){const d=req.postDataJSON();if(d.action==='list'||d.action==='notices')return route.fulfill({json:[]});if(d.action==='masterData')return route.fulfill({json:master});if(d.action==='tariffs')return route.fulfill({json:[{projectType:'FTTH',category:'Projek',type:long,unit:'Meter',price:987654321}]});if(d.action==='archive')return route.fulfill({json:archive});writes++;return route.fulfill({status:400,json:{error:'NO_WRITES'}});}
 return route.fulfill({status:404,json:{error:'NOT_FOUND'}})
 });
 const shot=async (name,selector)=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,name+' page overflow '+width);if(selector){const row=page.locator(selector).last();await row.waitFor();assert.ok(await row.evaluate(e=>e.scrollWidth<=e.clientWidth+3),name+' row overflow '+width)}if(process.env.PAYMENT_UI_DIR&&[390,768,1440].includes(width)){fs.mkdirSync(process.env.PAYMENT_UI_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.PAYMENT_UI_DIR,'ADMIN-'+width+'-'+name+'.png'),fullPage:true,animations:'disabled'});}};
 await page.goto(origin+'/#page=master');await page.locator('#masterList [data-master-edit]').waitFor();await shot('master','#masterList tbody tr');await page.locator('#masterList [data-master-edit]').click();assert.equal(await page.locator('#masterForm [name=name]').inputValue(),long);await page.locator('#cancelMasterEdit').click();
 await page.locator('#tariffNav').click();await page.locator('#tariffList tbody tr').last().waitFor();await shot('tariffs','#tariffList tbody tr');
 await page.locator('#accountsNav').click();await page.locator('#accountList [data-account-edit]').waitFor();await shot('accounts','#accountList tbody tr');
 await page.locator('[data-account-tab=create]').click();await page.locator('#accountCreateForm').waitFor();await shot('create-account');
 await page.locator('[data-account-tab=list]').click();await page.locator('#accountList [data-account-edit]').click();assert.equal(await page.locator('#accountEditForm').isVisible(),true);await page.locator('#cancelAccountEdit').click();
 await page.locator('#openArchive').click();await page.locator('#archiveList tbody tr').last().waitFor();await shot('archive','#archiveList tbody tr');
 role='PEMOHON';await page.goto(origin+'/?role=pemohon#page=profile');await page.locator('#profileForm').waitFor();assert.equal(await page.locator('#profileForm [name=name]').inputValue(),profile.name);await shot('profile');assert.equal(await page.locator('#masterNav').isVisible(),false);
 await page.locator('#accountsNav').click();await page.locator('#selfAccountPanel').waitFor();await shot('self-account');assert.equal(await page.locator('#accountsPanel').isVisible(),false);
 assert.equal(writes,0);assert.deepEqual(errors,[]);await page.close();console.log('PASS secondary Invoice layout and roles '+width)
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
