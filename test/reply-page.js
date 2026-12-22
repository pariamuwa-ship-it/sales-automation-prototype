// Browser check: a Yes tapped on WhatsApp (sent to /api/reply by the panel) moves the lead to Engagement. Run with test/mock-server.js on port 3111.
const {chromium}=require('/opt/node22/lib/node_modules/playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1100,height:800}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.clock.install();await p.goto('http://localhost:3111/');await p.waitForTimeout(500);
await p.fill('#pwIn','pw123');await p.click('#fPw .btn.primary');await p.waitForTimeout(400);
await p.clock.runFor(2000);
await p.click('#bAdd');await p.fill('#aName','Reply Tester');await p.fill('#aPhone','9876543210');await p.click('#wzNext');await p.fill('#aIndQ','Pet shop');await p.click('#aBiz');await p.waitForTimeout(250);await p.fill('#aBiz','Test Traders');await p.click('#wzNext');await p.click('#wzAdd');
await p.clock.runFor(6000);await p.waitForTimeout(300);
const snap=()=>p.evaluate(()=>{window.dispatchEvent(new Event('beforeunload'));const s=JSON.parse(localStorage.getItem('amuwa_sales_proto_v1'));const l=s.leads.find(x=>x.name==='Reply Tester');return{stage:l.stage,eng:l.eng,waiting:l.steps.filter(x=>x.status==='waiting').map(x=>x.stage+':'+x.ch+':'+x.day).join(','),reply:l.lastReply&&l.lastReply.kind}});
console.log('before:',JSON.stringify(await snap()));
const hook={entry:[{changes:[{value:{messages:[{id:'wamid.T1',from:'919876543210',type:'button',button:{text:'Yes'}}]}}]}]};
const r=await fetch('http://localhost:3111/api/reply?key=sec',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(hook)});console.log('panel call:',r.status,JSON.stringify(await r.json()));
for(let i=0;i<4;i++){await p.clock.runFor(5000);await p.waitForTimeout(300)}
console.log('after:',JSON.stringify(await snap()));
await p.keyboard.press('Escape');await p.click('#bell');await p.waitForTimeout(150);console.log('bell mentions reply:',(await p.textContent('#drop')).includes('Reply Tester replied Yes'));
console.log('errors',JSON.stringify(errs));await b.close()})();
