import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=9795;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-aud2-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1440,900','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
for(const r of ['er','morgue','ambulance','chat']){
 await ev("go('"+r+"');1");await sleep(600);
 console.log(r,JSON.stringify(await ev("(()=>{const t=(document.getElementById('app')||document.body).innerText.replace(/\\s+/g,' ').trim();return {txt:t.slice(0,150),btns:[...document.querySelectorAll('#app button')].length}})()")));
}
console.log('numbers',JSON.stringify(await ev("(()=>{const s=store();const invs=(s.invoices||[]).filter(v=>!v.canceled&&!v.deleted);"
 +"const tot=invs.reduce((t,v)=>t+invTotal(v),0);const due=invs.reduce((t,v)=>t+Math.max(0,invDue(s,v)),0);"
 +"const paid=invs.reduce((t,v)=>t+invPaid(s,v),0);const ppUsed=invs.reduce((t,v)=>t+(+v.ppUse||0),0);const retUsed=invs.reduce((t,v)=>t+(+v.retUse||0),0);"
 +"const cashToday=cashIn(s,TODAY());const expToday=(s.expenses||[]).filter(e=>e.date===TODAY()).reduce((t,e)=>t+(+e.amt||0),0);"
 +"return {invTotal:tot,invPaid:paid,ppUsed:ppUsed,retUsed:retUsed,due:due,check:Math.round((tot-paid-ppUsed-retUsed-due)*100)/100,"
 +"cashToday:cashToday.net,expToday:expToday,prepayOpen:(s.prepays||[]).reduce((t,p)=>t+prepayOpen(p),0)}})()")));
try{ch.kill()}catch(e){}
process.exit(0);
