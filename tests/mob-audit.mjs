/* فحص الموبايل: أهداف اللمس < 44px + الشاشات اللي فيها تمرير أفقي + سكرين شوتس.
   الاستخدام: node tests/mob-audit.mjs [390x844] */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const [W,H]=String(process.env.VP||'390x844').split('x').map(Number);
const DBG=Number(process.env.DBG||10211);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-mob-'));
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

const routes=['today','patients','queue','invoices','reports','pharmacy','settings'];
const invId=await ev("(store().invoices||[])[0].id");
const pid=await ev("(store().patients||[])[0].id");
routes.push('inv-'+invId);
routes.push('patient-'+pid);
routes.push('pharmret-'+invId);
const out={};
for(const r of routes){
  await ev("go('"+r+"');1");await sleep(1300);
  const res=await ev(`(()=>{
    const small=[];let total=0;
    const sel='button,a[href],input:not([type=hidden]),select,textarea,[onclick],.chip,.tab,.setcard,.qbtn2';
    document.querySelectorAll(sel).forEach(el=>{
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const st=getComputedStyle(el);if(st.visibility==='hidden'||st.display==='none'||+st.opacity===0)return;
      total++;
      if(r.height<43.5||r.width<43.5){
        small.push({t:(el.textContent||'').trim().slice(0,22),c:(el.className||'').toString().slice(0,26),w:Math.round(r.width),h:Math.round(r.height)});
      }});
    const de=document.documentElement;
    return {total,smallCount:small.length,small:small.slice(0,12),hScroll:de.scrollWidth>de.clientWidth+1,scrollW:de.scrollWidth,clientW:de.clientWidth};
  })()`);
  out[r]=res;
  const shot=await send('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync('/tmp/mob-'+W+'-'+r.replace(/[^a-z0-9-]/gi,'_')+'.png',Buffer.from(shot.result.data,'base64'));
}
console.log(JSON.stringify(out,null,1));
try{ch.kill()}catch(e){}
process.exit(0);
