const {chromium}=require('/opt/node22/lib/node_modules/playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1100,height:800}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.clock.install();await p.goto('http://localhost:3111/');await p.waitForTimeout(500);
console.log('band before pw:',await p.textContent('#realBand'));
await p.fill('#pwIn','wrong');await p.click('#fPw .btn.primary');await p.waitForTimeout(400);console.log('wrong pw error shown:',!(await p.$eval('#pwErr',e=>e.hidden)));
await p.fill('#pwIn','pw123');await p.click('#fPw .btn.primary');await p.waitForTimeout(400);
console.log('band after pw:',await p.textContent('#realBand'));
await p.clock.runFor(2000);
await p.click('#bAdd');await p.fill('#aName','Real Tester');await p.fill('#aPhone','9876543210');await p.click('#wzNext');await p.fill('#aIndQ','Pet shop');await p.click('#aBiz');await p.waitForTimeout(250);await p.fill('#aBiz','Test Traders');await p.fill('#aEmail','real@example.com');await p.click('#wzNext');
console.log('note:',(await p.textContent('#realNote')).slice(0,90));
await p.click('#wzAdd');
const st=()=>p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('amuwa_sales_proto_v1'));const l=s.leads.find(x=>x.name==='Real Tester');return l.steps.filter(x=>['sent','failed','sending'].includes(x.status)).map(x=>x.ch+x.day+':'+x.status).join(' ')});
for(let i=0;i<14;i++){await p.clock.runFor(20000);await p.waitForTimeout(250)}
await p.evaluate(()=>window.dispatchEvent(new Event('beforeunload')));
console.log('sent so far:',await st());
await p.screenshot({path:'/tmp/real.png'});console.log('errors',JSON.stringify(errs));await b.close()})();
