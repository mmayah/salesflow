import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=9805;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-pr-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1000','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.split('\n')[0].slice(0,120))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+JSON.stringify(r.result.exceptionDetails).slice(0,140);
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
/* صرف روشتة وقياس المخزون من الحركات */
console.log('disp',JSON.stringify(await ev("(async()=>{const s=store();const rx=(s.rxs||[]).filter(r=>r.status==='new')[0];"
 +"const item=+rx.lines[0].item;const before=stockQty(s,item);go('rx-'+rx.id);await new Promise(x=>setTimeout(x,1200));"
 +"const f=document.querySelector('form.fcard');f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));"
 +"await new Promise(x=>setTimeout(x,1600));const s2=store();return {item:item,before:before,after:stockQty(s2,item),delta:stockQty(s2,item)-before}})()")));
/* الطباعة: إخفاء الواجهة */
await send('Emulation.setEmulatedMedia',{media:'print'});
console.log('print',JSON.stringify(await ev("(()=>{const g=s=>{const e=document.querySelector(s);if(!e)return 'none-el';return getComputedStyle(e).display};"
 +"return {header:g('header'),nav:g('#nav'),subtabs:g('#subtabs'),bnav:g('#bnav'),demoBar:g('#nh-demo-bar'),bodyPad:getComputedStyle(document.body).paddingTop}})()")));
await send('Emulation.setEmulatedMedia',{media:''});
console.log('errs',errs.slice(0,3));
try{ch.kill()}catch(e){}
process.exit(0);
