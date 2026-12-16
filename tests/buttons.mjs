import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=Number(process.env.DBG||9831);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-bt-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1100','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();let errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||(m.params.exceptionDetails.text||''));if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.split('\n')[0].slice(0,160))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};

const SEL='#app button,#app [onclick],#app .btn,#app a[href="#"]';
const LIST=`(()=>[...document.querySelectorAll(${JSON.stringify(SEL)})].filter(e=>e.offsetParent!==null))()`;
const SNAP=`(()=>{const a=document.getElementById('app');return {len:(a?a.innerText.length:0),bl:document.body.innerHTML.length,bc:document.body.children.length,url:location.hash,cf:window.__cf||0,act:document.querySelectorAll('#app .active,#app .on,#app .sel').length}})()`;
const CLEAN=`(()=>{document.querySelectorAll('.p2wrap,.swal2-container,.modalwrap,#p2,.p2box').forEach(e=>e.remove());window.__clickErr='';return 1})()`;
const LAB=`(e=>((e.innerText||e.title||e.getAttribute('aria-label')||e.className||'')+'').trim().replace(/\\s+/g,' ').slice(0,60))`;
const OC=`(e=>(e.getAttribute('onclick')||'').slice(0,90))`;

await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4200);
await ev(`(()=>{window.print=function(){};window.__cf=0;window.confirm=function(){window.__cf++;return false};
 window.alert=function(){};window.prompt=function(){return null};
 document.querySelectorAll('.dbwarn,#stale').forEach(e=>e.remove());return 1})()`);
const ALL=String(await ev("PAGE_DEF.map(p=>p[0]).join(',')")).split(',');
const SELP=(process.argv[2]||'').trim();const PAGES=SELP?SELP.split(',').filter(x=>ALL.includes(x)):ALL;
const CAP=Number(process.env.CAP||80);
const report={};
const goPage=async p=>{await ev(CLEAN);await ev("go('"+p+"');1");await sleep(240)};
for(const p of PAGES){
  const rows=[];const done=new Set();
  for(let guard=0;guard<CAP;guard++){
    await goPage(p);
    const inv=await ev(`(()=>{const A=${LIST};return A.map(e=>({l:${LAB}(e),o:${OC}(e)}))})()`);
    const keys=inv.map(x=>x.l+'||'+x.o);
    let k=-1;for(let j=0;j<keys.length;j++){if(!done.has(keys[j])){k=j;break}}
    if(k<0)break;
    const tgt=inv[k];done.add(keys[k]);
    const before=await ev(SNAP);
    const e0=errs.length;
    const clicked=await ev(`(()=>{const A=${LIST};const e=A[${k}];if(!e)return 0;try{e.click()}catch(x){window.__clickErr=String(x)}return 1})()`);
    await sleep(140);
    const after=await ev(SNAP);
    const newErr=errs.slice(e0);
    let st='OK';
    if(!clicked)st='MISSING';
    else if(newErr.length||(after&&after.ce))st='ERR';
    else if(after&&after.cf>before.cf)st='GUARDED';
    else if(after&&(after.bc>before.bc||Math.abs(after.bl-before.bl)>40))st='OK';
    else if(after&&after.len!==before.len)st='OK';
    else if(after&&after.url!==before.url)st='OK';
    else if(after&&after.act!==before.act)st='OK';
    else st='NOOP';
    rows.push({k,label:tgt.l,oc:tgt.o,st,err:(newErr[0]||'')});
    await ev(CLEAN);
  }
  report[p]={buttons:rows.length,tested:rows.length,err:rows.filter(r=>r.st==='ERR').length,noop:rows.filter(r=>r.st==='NOOP').length,guarded:rows.filter(r=>r.st==='GUARDED').length,rows};
  const bad=rows.filter(r=>r.st==='ERR'||r.st==='NOOP');
  console.log(JSON.stringify({page:p,tested:rows.length,err:report[p].err,noop:report[p].noop,guarded:report[p].guarded,sample:bad.slice(0,5).map(r=>r.st+':'+r.label+(r.err?' | '+r.err:''))}));
  errs=[];
}
fs.writeFileSync('/tmp/btn-'+(PAGES[0]||'all')+'.json',JSON.stringify(report,null,1));
const tot=Object.values(report).reduce((a,b)=>({pages:a.pages+1,buttons:a.buttons+b.buttons,tested:a.tested+b.tested,err:a.err+b.err,noop:a.noop+b.noop,guarded:a.guarded+b.guarded,missing:0}),{pages:0,buttons:0,tested:0,err:0,noop:0,guarded:0,missing:0});
console.log('TOTAL '+JSON.stringify(tot));
try{ch.kill()}catch(e){}
process.exit(0);
