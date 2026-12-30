const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.DASHBOARD_PLAYWRIGHT||'playwright');
const html=fs.readFileSync('Portal.html','utf8');
const capture=async(page,role,width,screen)=>{if(!process.env.PAYMENT_UI_DIR||![390,768,1024,1440].includes(width))return;fs.mkdirSync(process.env.PAYMENT_UI_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.PAYMENT_UI_DIR,role+'-'+width+'-'+screen+'.png'),animations:'disabled',fullPage:screen==='detail'});};
const invoiceListFixture=Array.from({length:23},(_,index)=>{const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Jakarta'}),date=new Date(Date.parse(day+'T00:00:00Z')-index*86400000).toISOString().slice(0,10);return {id:'list'+(index+1),number:'INV'+String(23-index).padStart(3,'0')+'/FTTH/XI/2026',applicant:'Akun Uji',type:'Sales',requestDate:date,updatedAt:date+'T12:00:00Z',status:'SUBMITTED',total:570000};});
const records=[{id:'i1',number:'INV001',applicant:'Pemohon Uji',requestDate:'2026-11-02',project:'FTTH',status:'APPROVED',total:12250000,paymentDate:'',paymentAmount:0,work:[]},{id:'i2',number:'INV002',applicant:'Pemohon Uji',requestDate:'2026-11-03',project:'FTTH',status:'PAID',total:36500000,paymentDate:'2026-11-04',paymentAmount:36500000,work:[]}];
const data={from:'2026-01-01',to:'2026-11-30',updatedAt:'2026-11-30T00:00:00Z',totals:{submitted:48750000,approved:48750000,paid:36500000,outstanding:12250000,unpriced:0},months:Array.from({length:12},(_,index)=>({month:'2026-'+String(index+1).padStart(2,'0'),submitted:index===10?48750000:0,paid:index===10?36500000:0,count:index===10?2:0,outstanding:index===10?12250000:0})),previous:{from:'2025-01-01',to:'2025-12-31',totals:{submitted:0,paid:0}},projects:{FTTH:30000000,FWA:12500000,Maintenance:6250000},aging:[{label:'Belum jatuh tempo',amount:9000000,count:24},{label:'Terlambat 1–3 hari',amount:1500000,count:4},{label:'Terlambat 4–7 hari',amount:1000000,count:2},{label:'Terlambat >7 hari',amount:750000,count:2}],work:[{type:'Sales',total:48750000}],applicants:[{name:'Pemohon Uji',count:2,submitted:48750000,paid:36500000,outstanding:12250000}],performance:{approvalDays:1,approvalCount:2,paymentDays:2,paymentCount:1,onTimePercent:100},records};
const contactInvoice={id:'list1',owner:'u1',number:'INV023/FTTH/XI/2026',status:'SUBMITTED',profile:{name:'Pemohon Uji',phone:'08123456789',bank:'BCA',accountNumber:'00123',accountOwner:'Pemohon Uji'},data:{requestDate:'2026-11-11',projectType:'FTTH',requestCategory:'Non Projek',requestType:'Sales',salesPeriodStart:'2026-11-01',salesPeriodEnd:'2026-11-30'},items:[{description:'Sales',qty:12,unit:'HC',price:47500,amount:570000}],total:570000,evidence:[{fileId:'synthetic-proof-1',name:'Bukti simulasi.pdf',url:'https://drive.google.com/file/d/synthetic-proof-1/view'}],history:[{action:'SUBMIT',at:'2026-11-11T08:00:00Z',note:'Pengajuan dikirim'}]};
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.DASHBOARD_CHROME?{executablePath:process.env.DASHBOARD_CHROME}:{})});try{for(const role of ['ADMIN','FINANCE','PEMOHON'])for(const width of [360,390,768,1024,1440]){const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];let listUnavailable=false;page.on('pageerror',error=>errors.push(error.message));await page.route('https://dashboard.test/**',route=>{const pathname=new URL(route.request().url()).pathname;if(pathname.startsWith('/icons/'))return route.fulfill({contentType:'image/png',body:fs.readFileSync('Payment_logo_transparent.png')});if(pathname==='/')return route.fulfill({contentType:'text/html',body:html});if(pathname==='/api/me')return route.fulfill({json:{id:'u1',name:'Akun Uji',email:'test@example.com',role,...(!listUnavailable&&new URL(route.request().url()).searchParams.get('initial')==='list'?{_initialList:{invoices:invoiceListFixture,notices:[]}}:{}),profile:{name:'Pemohon Uji',phone:'08123456789',address:'Jakarta',bank:'BCA',accountNumber:'00123',accountOwner:'Pemohon Uji'}}});if(pathname==='/api/invoice-attachment')return route.fulfill({contentType:'application/pdf',body:'%PDF-test'});if(pathname==='/api/portal'){const request=route.request().postDataJSON();if(listUnavailable&&request.action==='list')return route.fulfill({status:503,json:{error:'Database tidak dapat diakses. Coba kembali.'}});const months=Number(request.months);return route.fulfill({json:request.action==='get'?contactInvoice:request.action==='list'?invoiceListFixture:request.action==='dashboard'?{...data,from:months===1?'2026-11-01':months===6?'2026-06-01':data.from,months:months===1?[data.months[10]]:months===6?data.months.slice(-6):data.months}:[]});}return route.fulfill({status:404,body:''});});
await page.goto('https://dashboard.test/#page=dashboard');await page.locator('.refresh-kpi').first().waitFor();assert.equal(await page.locator('.refresh-kpi').count(),4);await page.locator('.dashboard-focus').waitFor();assert.equal(await page.locator('[data-focus-status]').count(),4);assert.equal(await page.locator('[data-focus-status="APPROVED"] b').innerText(),'1');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'dashboard horizontal overflow '+role+' '+width);if(width<=1024){assert.equal(await page.locator('#installInvoice').isVisible(),false);assert.equal(await page.locator('.refresh-kpi strong').evaluateAll(nodes=>nodes.every(node=>node.getBoundingClientRect().height<=parseFloat(getComputedStyle(node).lineHeight)+2)),true,'amount wraps at '+role+' '+width);}else{assert.ok(await page.locator('.refresh-status-legend button>span').first().isVisible());assert.ok(await page.locator('.refresh-status-legend button>span').first().innerText());}await capture(page,role,width,'dashboard');await page.locator('[data-focus-status="APPROVED"]').click();assert.equal(await page.locator('#dashboardDrilldown tbody tr').count(),1);await page.locator('#dashboardCloseDetail').click();if(role==='PEMOHON'){assert.match(await page.locator('.refresh-kpi.awaiting').innerText(),/Menunggu persetujuan/);}else assert.match(await page.locator('.refresh-kpi.overdue').innerText(),/3.250.000/);assert.equal(await page.locator('#workspaceIntro').isVisible(),false);const columns=await page.locator('.refresh-kpis').evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(' ').length);assert.equal(columns,width<=1200?2:4);assert.equal(await page.locator('#dashboardContent details').count(),0);assert.equal(await page.locator('.project-composition-ring').isVisible(),true);assert.equal(await page.locator('.project-composition-name').first().isVisible(),true);assert.ok((await page.locator('.project-composition-name').first().innerText()).length>0);const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+2);assert.equal(overflow,false,'page overflow for '+role+' at '+width);
assert.equal(await page.locator('#masterNav').isVisible(),role==='ADMIN');assert.equal(await page.locator('#createNav').isVisible(),role==='PEMOHON');
if(width<=1024){assert.equal(await page.locator('.refresh-status').count(),0);assert.equal(await page.locator('.monitor-chart-scroll').count(),1);await page.locator('[data-monitor-month="2026-11"]').click();assert.equal(await page.locator('#dashboardDrilldown tbody tr').count(),2);}else{await page.locator('[data-dashboard-status="APPROVED"]').click();assert.equal(await page.locator('#dashboardDrilldown tbody tr').count(),1);}assert.match(await page.locator('#dashboardDrilldown').innerText(),/INV001/);await page.locator('#dashboardCloseDetail').click();await page.locator('[data-dashboard-project="FTTH"]').evaluate(node=>{const details=node.closest('details');if(details)details.open=true;});await page.locator('[data-dashboard-project="FTTH"]').click();assert.equal(await page.locator('#dashboardDrilldown tbody tr').count(),2);await page.locator('#dashboardMonths').selectOption('1');await page.locator('[data-monitor-day]').first().waitFor({state:'attached'});assert.equal(await page.locator('[data-monitor-day]').count(),30);await page.locator('[data-monitor-day="2026-11-03"]').click();assert.equal(await page.locator('#dashboardDrilldown tbody tr').count(),1);await page.locator('#dashboardCloseDetail').click();await page.locator('#dashboardMonths').selectOption('12');await page.waitForFunction(()=>document.querySelectorAll('[data-monitor-month]').length===12);await page.locator('#dashboardMonths').selectOption('6');await page.waitForFunction(()=>document.querySelectorAll('[data-monitor-month]').length===6);await page.locator('nav [data-page="list"]').click();
await page.locator('#invoiceList [data-open="list1"]').waitFor();
if(role!=='PEMOHON'&&await page.locator('#actionNotice').isVisible()){
 assert.equal(await page.locator('#actionNoticeList').isVisible(),false);
 await page.locator('#actionNotice>summary').click();assert.equal(await page.locator('#actionNoticeList').isVisible(),true);
 await page.locator('#actionNotice>summary').click();assert.equal(await page.locator('#actionNoticeList').isVisible(),false);
}
assert.equal(await page.locator('#invoiceFilterPanel').isVisible(),false);
assert.equal(await page.locator('#invoiceFilterToggle').getAttribute('aria-expanded'),'false');assert.equal(await page.locator('#invoicePageTitle').isVisible(),true);assert.ok(await page.locator('#invoicePageTitle').evaluate(e=>e.getBoundingClientRect().top<e.closest('#listPanel').querySelector('.summary-grid').getBoundingClientRect().top),'title precedes summary');
const searchBox=await page.locator('#invoiceSearch').boundingBox(),filterBox=await page.locator('#invoiceFilterToggle').boundingBox();
assert.ok(searchBox&&filterBox&&Math.abs(searchBox.y-filterBox.y)<2&&searchBox.x+searchBox.width<=filterBox.x,'Search and filter share one row');
if(width<=1024){const controls=await page.locator('#invoiceList [data-open],#invoiceList .invoice-action-menu summary,#invoiceFilterToggle').evaluateAll(nodes=>nodes.every(node=>node.getBoundingClientRect().height>=44));assert.equal(controls,true,'44px mobile actions');}
const statusColor=await page.locator('#invoiceList .status[data-status="SUBMITTED"]').first().evaluate(el=>getComputedStyle(el).color);assert.equal(statusColor,'rgb(36, 92, 155)','review state uses semantic blue');
await capture(page,role,width,'list');
await page.locator('#invoiceFilterToggle').click();
assert.equal(await page.locator('#invoiceFilterPanel').isVisible(),true);
assert.equal(await page.locator('#filterApplicant').isVisible(),role!=='PEMOHON');
assert.equal(await page.locator('#invoicePeriod').isVisible(),true);
await page.locator('#invoiceStatus').selectOption('SUBMITTED');
assert.equal(await page.locator('#invoiceFilterCount').innerText(),'1');
await page.locator('#filterWork').selectOption('Sales');
assert.equal(await page.locator('#invoiceFilterCount').innerText(),'2');
await capture(page,role,width,'filter-open');
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'expanded filters overflow');
await page.locator('#closeInvoiceFilters').click();
assert.equal(await page.locator('#invoiceFilterPanel').isVisible(),false);
assert.equal(await page.locator('#invoiceFilterCount').innerText(),'2');
assert.equal(await page.locator('#invoiceList tbody tr').count(),10);
await page.locator('#invoiceFilterToggle').click();
await page.locator('#resetInvoiceFilters').click();
assert.equal(await page.locator('#invoiceFilterCount').isVisible(),false);
await page.locator('#invoiceStatus').focus();
await page.keyboard.press('Escape');
assert.equal(await page.locator('#invoiceFilterPanel').isVisible(),false);
assert.equal(await page.locator('[data-reject-invoice]').count(),role==='ADMIN'?10:0);
if(role==='ADMIN'){assert.equal(await page.locator('[data-reject-invoice]').first().isVisible(),false);await page.locator('.invoice-action-menu summary').first().click();assert.equal(await page.locator('[data-reject-invoice]').first().isVisible(),true);await page.locator('[data-reject-invoice]').first().click();assert.equal(await page.locator('#reviewActionDialog').isVisible(),true);assert.equal(await page.locator('#reviewNote').getAttribute('required'),'');assert.equal(await page.locator('#reviewActionSubmit').innerText(),'Tolak pengajuan');await page.locator('#reviewActionCancel').click();}
if(role==='PEMOHON'){
await page.locator('nav [data-page="list"]').click();
await page.locator('#invoiceList [data-open="list1"]').waitFor();
assert.equal(await page.locator('.applicant-list-heading').isVisible(),true);
assert.equal(await page.locator('#applicantCreateInvoice').isVisible(),width>1024);
assert.equal(await page.locator('#createNav').isVisible(),true);
assert.equal(await page.locator('#filterApplicant').isVisible(),false);
assert.match(await page.locator('#invoiceList').innerText(),/Menunggu review/);
await page.waitForFunction(expected=>{const row=document.querySelector('#invoiceList tbody tr');return row&&getComputedStyle(row).display===expected;},width<=1024?'grid':'table-row');
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'applicant list overflow at '+width);
// Optional initial list failed, but a valid applicant session must survive.
listUnavailable=true;
await page.reload();
await page.locator('[data-empty-refresh]').waitFor();
assert.equal(await page.locator('#authPanel').isVisible(),false);
assert.equal(await page.locator('#workspace').isVisible(),true);
listUnavailable=false;
await page.locator('[data-empty-refresh]').click();
await page.locator('#invoiceList [data-open="list1"]').waitFor();
}
await page.locator('#invoiceList [data-open="list1"]').click();
await page.locator('.invoice-top').waitFor();assert.equal(await page.locator('.invoice-progress-steps').isVisible(),false);await capture(page,role,width,'detail');await page.locator('.invoice-progress>summary').click();assert.equal(await page.locator('.invoice-progress-steps').isVisible(),true);
assert.equal(await page.locator('.invoice-work-section').count(),0);
const attachment=page.locator('.invoice-files a').first();
assert.match(await attachment.getAttribute('href'),/^\/api\/invoice-attachment\?id=list1&kind=evidence&index=0$/);
assert.equal(await page.locator('.invoice-files a[href*="drive.google.com"]').count(),0);
await page.locator('[data-preview-index="0"]').click();
assert.match(await page.locator('#evidencePreviewFrame').getAttribute('src'),/^\/api\/invoice-attachment\?id=list1&kind=evidence&index=0&preview=1$/);
await page.locator('#evidencePreviewClose').click();

assert.equal(await page.locator('.invoice-unified-items table').count(),1);
assert.match(await page.locator('.invoice-unified-items').innerText(),/Periode \/ keterangan/);
assert.match(await page.locator('.invoice-unified-items tbody').innerText(),/November/);
assert.equal(await page.locator('.invoice-unified-items tbody tr').first().evaluate(node=>getComputedStyle(node).display),'table-row');

const contact=page.locator('.invoice-whatsapp');
assert.equal(await contact.count(),role==='FINANCE'?0:1);
if(role!=='FINANCE'){
 const href=new URL(await contact.getAttribute('href'));
 assert.equal(href.hostname,'wa.me');
 assert.equal(href.pathname,role==='ADMIN'?'/628123456789':'/6289662406832');
 assert.match(href.searchParams.get('text'),/INV023/);
 assert.match(href.searchParams.get('text'),/570.000/);
 if(width<=1024){const sizes=await page.locator('.invoice-whatsapp,#invoiceActions>button').evaluateAll(nodes=>nodes.map(node=>({width:node.getBoundingClientRect().width,height:node.getBoundingClientRect().height,radius:getComputedStyle(node).borderRadius})));assert.ok(sizes.every(size=>Math.abs(size.width-sizes[0].width)<2&&Math.abs(size.height-sizes[0].height)<2&&size.radius===sizes[0].radius),'Mobile action button dimensions should match: '+JSON.stringify(sizes));}
 assert.equal(await contact.getAttribute('rel'),'noopener noreferrer');
}
assert.equal(await page.locator('.invoice-history-link').count(),0);
const history=page.locator('.invoice-activity-history');
assert.equal(await history.getAttribute('open'),null);
await history.locator('summary').click();
assert.match(await history.locator('ol').innerText(),/Pengajuan dikirim/);
await history.locator('summary').click();

assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'detail overflow '+role+' '+width);
if(role==='FINANCE'){
 await page.locator('nav [data-page="profile"]').click();
 assert.equal(await page.locator('#selfAccountPanel').isVisible(),true);
 assert.equal(await page.locator('#passwordForm').isVisible(),true);
 assert.equal(await page.locator('#logout').isVisible(),true);
 assert.equal(await page.locator('#accountsPanel').isVisible(),false);
 assert.equal(await page.locator('#profilePanel').isVisible(),false);
 assert.equal(await page.locator('nav [data-page="profile"]').getAttribute('aria-current'),'page');
 await page.reload();
 await page.locator('#passwordForm').waitFor({state:'visible'});
 assert.equal(await page.locator('#accountsPanel').isVisible(),false);
}
const startupActions=[];page.on('request',request=>{if(new URL(request.url()).pathname==='/api/portal')startupActions.push(request.postDataJSON().action);});
if(role==='FINANCE')await page.evaluate(()=>sessionStorage.setItem('portal-list-state-u1',JSON.stringify({sort:'due',listPage:3})));
await page.goto('https://dashboard.test/?startup-test=1#page=list');
await page.locator('#invoiceList [data-open="list1"]').waitFor();
assert.equal(startupActions.includes('list'),false,'initial list should use bootstrap for '+role);
assert.equal(startupActions.includes('notices'),false,'initial notices should use bootstrap for '+role);
assert.equal(await page.locator('#invoiceList tbody tr').count(),10);
assert.equal(await page.locator('#filterSort').inputValue(),'newest');
assert.equal(await page.locator('#invoiceList tbody tr').first().locator('[data-open]').getAttribute('data-open'),'list1');
await page.locator('#invoicePagination [data-invoice-page="2"]').last().click();
assert.equal(await page.locator('#invoiceList tbody tr').count(),10);
assert.equal(await page.locator('#invoiceList [data-open="list11"]').count(),1);
await page.locator('#invoicePagination [data-invoice-page="3"]').last().click();
assert.equal(await page.locator('#invoiceList tbody tr').count(),3);
await page.locator('#invoiceFilterToggle').click();
await page.locator('#invoicePeriod').selectOption('7');
assert.equal(await page.locator('#invoiceList tbody tr').count(),7);
assert.match(await page.locator('#resultCount').innerText(),/1–7 dari 7/);
await page.locator('#invoicePeriod').selectOption('30');
assert.equal(await page.locator('#invoiceList tbody tr').count(),10);
assert.match(await page.locator('#resultCount').innerText(),/dari 23 invoice/);
await page.locator('#invoiceSearch').fill('INV001/');
assert.equal(await page.locator('#invoiceList tbody tr').count(),1);
await page.locator('#resetInvoiceFilters').click();
assert.equal(await page.locator('#invoicePeriod').inputValue(),'0');
assert.equal(await page.locator('#invoiceList tbody tr').count(),10);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'pagination overflow '+role+' '+width+' '+JSON.stringify(await page.evaluate(()=>Array.from(document.querySelectorAll('#listPanel,#listPanel .card,#listPanel .action-notice-list,#listPanel .action-notice-item,#invoiceList,#invoicePagination,#listPanel .review-filters,#listPanel .list-tools,#listPanel .panel-heading')).map(el=>({id:el.id,cls:el.className,left:el.getBoundingClientRect().left,width:el.getBoundingClientRect().width,right:el.getBoundingClientRect().right,scroll:el.scrollWidth})))));
assert.deepEqual(errors,[]);await page.close();console.log('PASS dashboard '+role+' '+width+'px');}}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
