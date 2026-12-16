import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=9799;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-db-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=390,844','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.split('\n')[0].slice(0,120))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
/* ١) صفحة أولى: تحميل طبيعي */
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4000);
console.log('first',JSON.stringify(await ev("(()=>{const s=JSON.parse(localStorage.getItem('nahhas.v1')||'{}');return {pat:(s.patients||[]).length,buttons:[...document.querySelectorAll('#nh-demo-bar button')].map(b=>b.textContent.trim())}})()")));
/* ٢) نحاكي متصفح فيه بيانات قديمة: نكتب حالة فيها مريض واحد ونجلس بلا جلسة */
await ev("(()=>{localStorage.setItem('nahhas.v1',JSON.stringify({patients:[{id:1,name:'قديم'}],cfg:{name:'قديم'}}));localStorage.removeItem('nahhas.session');return 1})()");
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/?x='+Date.now()});await sleep(4000);
console.log('stale',JSON.stringify(await ev("(()=>{const s=JSON.parse(localStorage.getItem('nahhas.v1')||'{}');const sess=JSON.parse(localStorage.getItem('nahhas.session')||'null');return {pat:(s.patients||[]).length,sess:sess?sess.u:null,buttons:[...document.querySelectorAll('#nh-demo-bar button')].map(b=>b.textContent.trim()),loggedIn:(curUser()||{}).u||''}})()")));
/* ٣) نضغط زرار التحميل (نوافق على التأكيد) */
console.log('click',JSON.stringify(await ev("(()=>{window.confirm=function(){return true};const b=[...document.querySelectorAll('#nh-demo-bar button')].find(x=>/حمّل البيانات/.test(x.textContent));if(!b)return 'no button';b.click();return 'clicked'})()")));
await sleep(3500);
console.log('after',JSON.stringify(await ev("(()=>{const s=JSON.parse(localStorage.getItem('nahhas.v1')||'{}');const sess=JSON.parse(localStorage.getItem('nahhas.session')||'null');return {pat:(s.patients||[]).length,inv:(s.invoices||[]).length,sess:sess?sess.u:null,who:(curUser()||{}).u||''}})()")));
console.log('errs',errs.slice(0,3));
try{ch.kill()}catch(e){}
process.exit(0);
