/* فحص أهداف اللمس في كل الشاشات: أي عنصر تفاعلي < 44px = فشل.
   node tests/touch44.mjs [360x800] */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const [W,H]=String(process.env.VP||'360x800').split('x').map(Number);
const MIN=Number(process.env.MIN||43.5);
const DBG=Number(process.env.DBG||10251);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-t44-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size='+W+','+H,'--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);

const probe=`(()=>{
 const small=[];let total=0;
 const q='button,a[href],input:not([type=hidden]),select,textarea,[onclick],[role=button],summary,.chip,.cbtn,.st,.tab,.x,.icon-btn';
 document.querySelectorAll(q).forEach(el=>{
  const r=el.getBoundingClientRect();if(!r.width||!r.height)return;
  const st=getComputedStyle(el);
  if(st.visibility==='hidden'||st.display==='none'||+st.opacity===0)return;
  total++;
  if(r.height<${MIN}||r.width<${MIN}){
   const path=(el.tagName.toLowerCase())+((el.id)?('#'+el.id):'')+((el.className&&String(el.className).trim())?('.'+String(el.className).trim().split(/\\s+/).slice(0,2).join('.')):'');
   small.push({p:path,t:(el.textContent||'').trim().slice(0,16),w:Math.round(r.width),h:Math.round(r.height)})}
 });
 return {total,smallCount:small.length,small:small.slice(0,6)};
})()`;

const pages=String(await ev("PAGE_DEF.map(p=>p[0]).join(',')")).split(',');
const extra=['inv-'+(await ev("(store().invoices||[])[0].id")),'patient-'+(await ev("(store().patients||[])[0].id")),'pharmret-'+(await ev("(store().invoices||[])[0].id")),'or-new'];
let grand=0,totalEl=0;const badPages=[];
for(const r of pages.concat(extra)){
 if(r==='or-new'){await ev("PK.or.pid=(store().patients||[])[0].id;1")}
 await ev("go('"+r+"');1");await sleep(r==='or-new'?900:260);
 const res=await ev(probe);
 if(!res)continue;
 totalEl+=res.total;grand+=res.smallCount;
 if(res.smallCount){badPages.push(r+' ('+res.smallCount+')');if(badPages.length<=12)console.log('✖ '+r+' — '+res.smallCount+'/'+res.total+' · '+JSON.stringify(res.small))}
}
console.log('TOTAL elements='+totalEl+' small='+grand+' pages_with_small='+badPages.length);
console.log(badPages.slice(0,25).join(' · '));
try{ch.kill()}catch(e){}
process.exit(grand?1:0);
