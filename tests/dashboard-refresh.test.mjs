import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('Portal.html','utf8'),start=html.indexOf('function dashboardTrendBuckets('),end=html.indexOf('function renderDashboardVisualBase',start);
function fixture(){const nodes={},byId=id=>nodes[id]||(nodes[id]={innerHTML:'',classList:{add(){}},querySelectorAll:()=>[]});const context={byId,esc:value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),money:value=>'Rp '+Number(value).toLocaleString('id-ID'),dashboardMonthLabel:value=>value,dashboardDateLabel:value=>value,loadDashboard(){},exportDashboard(){},showDashboardDrilldown(){},dashboardData:null,Intl,Date};assert.ok(start>=0&&end>start);vm.runInNewContext(html.slice(start,end),context);return {context,nodes};}
function data(){return {from:'2026-01-01',to:'2026-11-30',updatedAt:'2026-11-30T00:00:00Z',totals:{submitted:48750000,paid:36500000,outstanding:12250000},months:[{month:'2026-10',submitted:12000000,paid:5000000},{month:'2026-11',submitted:36750000,paid:31500000}],projects:{FTTH:30000000,FWA:12500000,Maintenance:6250000},aging:[{label:'Belum jatuh tempo',amount:9000000,count:24},{label:'Terlambat 1–3 hari',amount:1500000,count:4},{label:'Terlambat 4–7 hari',amount:1000000,count:2},{label:'Terlambat >7 hari',amount:750000,count:2}],work:[],applicants:[],performance:{approvalDays:null,paymentDays:null,onTimePercent:null},records:[{requestDate:'2026-11-01',status:'APPROVED'},{requestDate:'2026-11-02',status:'SUBMITTED'},{requestDate:'2026-11-03',status:'REVISION'},{requestDate:'2026-11-04',status:'REJECTED'},{requestDate:'2025-12-01',status:'PAID',paymentDate:'2026-11-04'}]};}
test('dashboard presentation preserves independent payment and submission periods and all statuses',()=>{const {context}=fixture(),d=data(),before=JSON.stringify(d),m=context.dashboardRefreshModel(d);assert.equal(m.submittedCount,4);assert.equal(m.paidCount,1);assert.equal(m.outstandingCount,32);assert.equal(m.overdueCount,8);assert.equal(m.overdueAmount,3250000);assert.equal(m.statusCounts.REVISION,1);assert.equal(m.statusCounts.REJECTED,1);assert.equal(m.statusCounts.PAID,undefined);assert.equal(JSON.stringify(d),before);});
test('dashboard render retains real totals, exports and drilldown while empty charts stay valid',()=>{const {context,nodes}=fixture(),d=data();context.renderDashboardRefreshed(d);const out=nodes.dashboardContent.innerHTML;for(const amount of ['48.750.000','36.500.000','12.250.000','3.250.000'])assert.ok(out.includes(amount));assert.ok(out.includes('data-dashboard-status="REVISION"'));assert.ok(out.includes('data-dashboard-status="REJECTED"'));assert.ok(out.includes('data-dashboard-project="Maintenance"'));assert.ok(out.includes('id="dashboardDrilldown"'));assert.equal(nodes.dashboardExport.onclick,context.exportDashboard);assert.equal(nodes.dashboardRefresh.onclick,context.loadDashboard);const empty=context.dashboardRefreshTrend([{month:'2026-11',submitted:0,paid:0}]);assert.doesNotMatch(empty,/NaN|Infinity/);});

test('current-month chart distributes records by request and payment date without changing totals',()=>{const {context}=fixture(),d={...data(),from:'2026-11-01',to:'2026-11-03',months:[{month:'2026-11',submitted:30,paid:15}],records:[{requestDate:'2026-11-01',status:'SUBMITTED',total:10},{requestDate:'2026-11-03',status:'PAID',total:20,paymentDate:'2026-11-02',paymentAmount:15}]};const before=JSON.stringify(d),days=context.dashboardTrendBuckets(d);assert.equal(days.length,3);assert.equal(days[0].submitted,10);assert.equal(days[1].paid,15);assert.equal(days[2].submitted,20);assert.equal(context.dashboardRefreshModel(d).awaitingAmount,10);assert.equal(context.dashboardRefreshModel(d).awaitingCount,1);assert.equal(JSON.stringify(d),before);assert.match(context.dashboardRefreshTrend(days),/data-monitor-day="2026-11-01"/);assert.equal(context.dashboardTrendBuckets(data()).length,2);});
test('Pemohon card shows awaiting approval instead of overdue',()=>{const {context,nodes}=fixture();context.me={role:'PEMOHON'};const d=data();d.records.push({requestDate:'2026-11-05',status:'SUBMITTED',total:297000});context.renderDashboardRefreshed(d);assert.ok(nodes.dashboardContent.innerHTML.includes('Menunggu persetujuan'));assert.ok(nodes.dashboardContent.innerHTML.includes('297.000'));assert.ok(!nodes.dashboardContent.innerHTML.includes('class="refresh-kpi overdue"'));});

test('project composition shows every label and correct percentages without a collapsed section',()=>{const {context,nodes}=fixture();const d=data(),before=JSON.stringify(d),chart=context.dashboardProjectComposition({projects:{FTTH:100,FWA:0,'NON PROJEK':300}});assert.ok(chart.includes('FTTH'));assert.ok(chart.includes('NON PROJEK'));assert.ok(chart.includes('25%'));assert.ok(chart.includes('75%'));assert.ok(chart.includes('0%'));assert.ok(chart.includes('project-composition-ring'));assert.doesNotMatch(context.dashboardProjectComposition({projects:{FTTH:0}}),/NaN|Infinity/);context.renderDashboardRefreshed(d);assert.ok(nodes.dashboardContent.innerHTML.includes('dashboard-analysis'));assert.ok(!nodes.dashboardContent.innerHTML.includes('<details'));assert.equal(JSON.stringify(d),before);});

test('invoice pagination limits rows, clamps pages and keeps last partial page',()=>{
 const start=html.indexOf('function invoiceInPeriod('),end=html.indexOf('function renderInvoicePagination(',start),context={};
 vm.runInNewContext(html.slice(start,end),context);
 const rows=Array.from({length:23},(_,id)=>({id}));
 assert.equal(context.invoicePageSlice(rows,1).rows.length,10);
 assert.equal(context.invoicePageSlice(rows,2).rows[0].id,10);
 assert.equal(context.invoicePageSlice(rows,3).rows.length,3);
 assert.equal(context.invoicePageSlice(rows,99).page,3);
 assert.equal(context.invoicePageSlice([],1).start,0);
});
test('invoice day filters include today and previous calendar days, exclude future and invalid dates',()=>{
 const start=html.indexOf('function invoiceInPeriod('),end=html.indexOf('function renderInvoicePagination(',start),context={};
 vm.runInNewContext(html.slice(start,end),context);
 const accepts=(date,days)=>context.invoiceInPeriod({requestDate:date},days,'2026-12-27');
 assert.equal(accepts('2026-12-27',7),true);
 assert.equal(accepts('2026-12-21',7),true);
 assert.equal(accepts('2026-12-20',7),false);
 assert.equal(accepts('2026-12-28',7),false);
 assert.equal(accepts('invalid',7),false);
 assert.equal(accepts('2026-11-28',30),true);
 assert.equal(accepts('2026-11-27',30),false);
 assert.equal(accepts('2026-01-01',0),true);
});

test('newest invoice sorting descends by request date with update time as tie breaker',()=>{
 const start=html.indexOf('function invoiceNewestFirst('),end=html.indexOf('function invoiceInPeriod(',start),context={};
 vm.runInNewContext(html.slice(start,end),context);
 const invoices=[{id:'old',requestDate:'2026-12-01',dueDate:'2026-12-31'},{id:'new',requestDate:'2026-12-27',dueDate:'2026-12-28'},{id:'same-day',requestDate:'2026-12-27',updatedAt:'2026-12-27T12:00:00Z'}];
 assert.deepEqual(invoices.sort(context.invoiceNewestFirst).map(i=>i.id),['same-day','new','old']);
});
