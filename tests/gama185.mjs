/* فحص 0.36.185: لوجو GAMA الأفقي في صفحة إعدادات المطور + كارت GAMA (فاتح/غامق) + نسخة الطباعة */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=12300+Math.floor(Math.random()*400);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-g185-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1100,900','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 const d=r.result||{};if(d.exceptionDetails){console.log('EXC '+String((d.exceptionDetails.exception||{}).description||'').slice(0,220));return null}
 return d.result?d.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1100,height:900,deviceScaleFactor:1,mobile:false});
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
let pass=0,fail=0;const ok=(c,t)=>{if(c){pass++;console.log('✔ '+t)}else{fail++;console.log('✖ '+t)}};

/* ٠) 0.36.186: كل ملف SVG للوجو تحت ٣٠ كيلو ومفيهوش خط مضمّن */
const IMG='/tmp/repo/docs/nahhas/img';
for(const fn of ['gama-logo.svg','gama-logo-white.svg','gama-icon.svg']){
 const fp=path.join(IMG,fn);const sz=fs.statSync(fp).size;const body=fs.readFileSync(fp,'utf8');
 ok(sz<30*1024,fn+' تحت ٣٠ كيلو ('+(sz/1024).toFixed(1)+' كيلو)');
 ok(body.indexOf('base64')<0,fn+' مفيهوش خط مضمّن base64');
 ok(body.indexOf('<text')<0,fn+' النص متحول لمسارات (مفيش <text>)');
}

/* ١) الملفات موجودة والأفقي (577×148) */
const f=await ev(`(async()=>{const load=src=>new Promise(r=>{const i=new Image();i.onload=()=>r({w:i.naturalWidth,h:i.naturalHeight});i.onerror=()=>r(null);i.src=src});
 const a=await load('img/gama-logo.svg'),b=await load('img/gama-logo-white.svg');
 return JSON.stringify({a,b})})()`);
const F=JSON.parse(f||'{}');
ok(F.a&&F.a.w>F.a.h*2,'اللوجو أفقي (نسخة الخلفية الفاتحة '+F.a.w+'×'+F.a.h+')');
ok(F.b&&F.b.w===F.a.w&&F.b.h===F.a.h,'نسختين بنفس المقاس (غامق/فاتح)');

/* ٢) صفحة إعدادات المطور — جلسة مطوّر + اللوجو الفاتح على الخلفية الغامقة */
await ev(`(async()=>{const uk='nahhas.users',sk='nahhas.session';
 const us=JSON.parse(localStorage.getItem(uk));us.users=us.users.filter(x=>x.u!=='gama');
 us.users.push({u:'gama',name:'GAMA SOLUTIONS',role:'dev',salt:'x',hash:'x',perm:{pages:[],acts:[]},created:new Date().toISOString()});
 localStorage.setItem(uk,JSON.stringify(us));localStorage.setItem(sk,JSON.stringify({u:'gama',t:Date.now()}));return 1})()`);
await send('Page.reload');await sleep(4800);
const a=await ev(`(async()=>{go('devset');await new Promise(r=>setTimeout(r,1000));
 const head=document.querySelector('.gama-head');
 const img=head?head.querySelector('img.gama-logo.scr-only'):null;
 const prt=head?head.querySelector('img.gama-logo.prt-only'):null;
 const r=img?img.getBoundingClientRect():null;
 const bg=head?getComputedStyle(head).backgroundColor+'|'+getComputedStyle(head).backgroundImage:'';
 return JSON.stringify({route:location.hash,src:img?img.getAttribute('src'):'',prtSrc:prt?prt.getAttribute('src'):'',
  w:r?Math.round(r.width):0,h:r?Math.round(r.height):0,scr:img?getComputedStyle(img).display:'',
  prtDisp:prt?getComputedStyle(prt).display:'',bg:bg.slice(0,60)})})()`);
const A=JSON.parse(a||'{}');
ok(A.route==='#devset','صفحة إعدادات المطور فتحت للمطوّر');
ok(A.src==='img/gama-logo-white.svg','على الخلفية الغامقة بيستخدم النسخة الفاتحة ('+A.src+')');
ok(A.w>=120&&A.h>=30,'اللوجو ظاهر بمقاس واضح ('+A.w+'×'+A.h+')');
ok(A.prtSrc==='img/gama-logo.svg'&&A.prtDisp==='none','نسخة الطباعة الغامقة موجودة ومخفية على الشاشة');
ok(A.bg.indexOf('rgba(0, 0, 0, 0)')<0||A.bg.indexOf('linear-gradient')>0,'خلفية الرأس غامقة ('+A.bg.slice(0,40)+')');

/* ٣) كارت GAMA في الإعدادات — فاتح ثم غامق */
const b=await ev(`(async()=>{
 const raw0=JSON.parse(localStorage.getItem('nahhas.v1'));raw0.cfg.ui=raw0.cfg.ui||{};raw0.cfg.ui.dark=false;
 localStorage.setItem('nahhas.v1',JSON.stringify(raw0));applyUI();
 go('settings');await new Promise(r=>setTimeout(r,900));
 const p=[...document.querySelectorAll('.panel')].find(x=>x.textContent.indexOf('GAMA SOLUTIONS')>=0);
 const i1=p?p.querySelector('img.gama-logo'):null;
 const light=i1?i1.getAttribute('src'):'';
 const raw=JSON.parse(localStorage.getItem('nahhas.v1'));raw.cfg.ui.dark=true;localStorage.setItem('nahhas.v1',JSON.stringify(raw));applyUI();
 go('settings');await new Promise(r=>setTimeout(r,900));
 const p2=[...document.querySelectorAll('.panel')].find(x=>x.textContent.indexOf('GAMA SOLUTIONS')>=0);
 const i2=p2?p2.querySelector('img.gama-logo'):null;
 const dark=i2?i2.getAttribute('src'):'';
 const rect=i2?i2.getBoundingClientRect():null;
 return JSON.stringify({light,dark,w:rect?Math.round(rect.width):0,dataDark:document.documentElement.getAttribute('data-dark')})})()`);
const B=JSON.parse(b||'{}');
ok(B.light==='img/gama-logo.svg','كارت GAMA على الخلفية الفاتحة = النسخة الغامقة ('+B.light+')');
ok(B.dark==='img/gama-logo-white.svg','كارت GAMA في الوضع الغامق = النسخة الفاتحة ('+B.dark+')');
ok(B.w>=120,'اللوجو ظاهر في الكارت بمقاس واضح ('+B.w+'px)');

/* ٤) الهيدر في وضع المطوّر بيستخدم النسخة الفاتحة (خلفية الهيدر غامقة) */
const c=await ev(`(async()=>{go('devset');await new Promise(r=>setTimeout(r,800));
 const lg=document.querySelector('.blogo');
 return JSON.stringify({src:lg?lg.getAttribute('src'):'',wide:lg?lg.classList.contains('blogo-wide'):false})})()`);
const C=JSON.parse(c||'{}');
ok(C.src==='img/gama-logo-white.svg'&&C.wide===true,'لوجو الهيدر في وضع المطوّر فاتح وأفقي ('+C.src+')');

console.log('\n===== فحص لوجو GAMA 0.36.185: '+pass+' نجح · '+fail+' فشل =====');
try{ch.kill()}catch(e){}
process.exit(fail?1:0);
