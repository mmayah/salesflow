import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=9780;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-m2-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=390,844','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
const shot=async f=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(r.result.data,'base64'))};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
console.log('cards',JSON.stringify(await ev("(()=>{const cs=[...document.querySelectorAll('.card')].slice(0,6).map(c=>{const r=c.getBoundingClientRect();return {w:Math.round(r.width),top:Math.round(r.top)}});return {n:document.querySelectorAll('.card').length,sample:cs}})()")));
await shot('/tmp/m2-today.png');
await ev("go('patient-940001');1");await sleep(1400);
console.log('smallTargets',JSON.stringify(await ev("(()=>{const small=[];document.querySelectorAll('button,a.btn,.add').forEach(b=>{const r=b.getBoundingClientRect();if(r.width>0&&r.height>0&&r.height<40)small.push(Math.round(r.height)+':'+(b.textContent||'').trim().slice(0,12)+':'+b.tagName+':'+(b.parentElement?b.parentElement.id||b.parentElement.className:''))});return {n:small.length,ex:small.slice(0,8)}})()")));
await ev("patDraw('ledger',940001);1");await sleep(900);
console.log('st1',JSON.stringify(await ev("(()=>{const b=document.querySelector('#subtabs button');if(!b)return 'none';const c=getComputedStyle(b);return {h:Math.round(b.getBoundingClientRect().height),minH:c.minHeight,pad:c.padding,font:c.fontSize,cls:b.className}})()")));
console.log('drawer',JSON.stringify(await ev("(()=>{const b=document.querySelector('.pdr-box');const r=b?b.getBoundingClientRect():null;const f=document.querySelector('.pdr-body .fbtns');const fr=f?f.getBoundingClientRect():null;return {w:r?Math.round(r.width):0,h:r?Math.round(r.height):0,footTop:fr?Math.round(fr.top):0,vh:innerHeight}})()")));
await shot('/tmp/m2-drawer.png');
await ev("patDrawClose();1");await sleep(400);
await ev("go('settings-price');1");await sleep(1300);await shot('/tmp/m2-price.png');
console.log('priceTbl',JSON.stringify(await ev("(()=>{const t=document.querySelector('table.ptbl');const r=t?t.getBoundingClientRect():null;return {has:!!t,w:r?Math.round(r.width):0,sw:t?t.scrollWidth:0}})()")));
try{ch.kill()}catch(e){}
process.exit(0);
