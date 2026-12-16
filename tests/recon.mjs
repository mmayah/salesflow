import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=9811;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-rc-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1000','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
console.log(JSON.stringify(await ev("(()=>{const s=store();const invs=(s.invoices||[]).filter(v=>!v.canceled&&!v.deleted);"
 +"const tot=r2(invs.reduce((t,v)=>t+invTotal(v),0)),paid=r2(invs.reduce((t,v)=>t+invPaid(s,v),0)),"
 +"ppu=r2(invs.reduce((t,v)=>t+(+v.ppUse||0),0)),ret=r2(invs.reduce((t,v)=>t+(+v.retUse||0),0)),"
 +"due=r2(invs.reduce((t,v)=>t+Math.max(0,invDue(s,v)),0));"
 +"const ledDue=r2((s.patients||[]).reduce((t,p)=>t+Math.max(0,patTotalDue(s,p.id)),0));"
 +"const M=accMap(s,null,TODAY());const cashB=r2(accBalOf(M,accIdOf(s,ACCC.cash))),bankB=r2(accBalOf(M,accIdOf(s,ACCC.bank)));"
 +"const ci=cashIn(s,null,TODAY().slice(0,7));"
 +"const exM=r2((s.expenses||[]).filter(e=>!e.approved===false&&String(e.date).slice(0,7)===TODAY().slice(0,7)).reduce((t,e)=>t+(+e.amt||0),0));"
 +"return {invTotal:tot,invPaid:paid,ppUsed:ppu,retUsed:ret,invDue:due,checkInv:r2(tot-paid-ppu-ret-due),"
 +"ledgerDue:ledDue,checkLedger:r2(ledDue-due),cashBalance:cashB,bankBalance:bankB,monthIn:ci.net,monthExp:exM,"
 +"cashExpected:r2(cashB-bankB*0),patDuesFn:patDues(s)}})()")));
try{ch.kill()}catch(e){}
process.exit(0);
