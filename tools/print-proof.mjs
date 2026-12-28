/* 0.36.395: نلتقط مستندات الطباعة كما يبنيها البرنامج، ثم نحوّلها PDF بـchrome */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { openApp, sleep } from '/home/sandbox/sf/tools/lib/harness.mjs';
const ROOT='/home/sandbox/sf/docs/nahhas';
const app=await openApp({root:ROOT,demoFile:ROOT+'/demo-data.js',width:1280,height:1000});
const ev=async e=>{try{return await app.ev(e)}catch(x){return 'ERR:'+x.message}};
const out={cases:{}};
const wrap=(inner,extra)=>'<!doctype html><html dir=rtl><head><meta charset=utf-8><base href="file://'+ROOT+'/">'
 +'<link rel="stylesheet" href="style.css"><style>@page{size:A4;margin:12mm}body{background:#fff}'+(extra||'')+'</style></head><body>'+inner+'</body></html>';
const toPdf=(name,html)=>{
 const f=ROOT+'/proof-'+name+'.html'; fs.writeFileSync(f,html);
 const pdf='/downloads/proof-'+name+'.pdf';
 try{
  execFileSync('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--no-pdf-header-footer','--print-to-pdf='+pdf,'file://'+f],{stdio:'ignore',timeout:60000});
  out.cases[name]={pdf:pdf,size:fs.existsSync(pdf)?fs.statSync(pdf).size:0,hasWm:/class="wm"/.test(html)};
 }catch(e){out.cases[name]={err:String(e.message).slice(0,120),hasWm:/class="wm"/.test(html)}}
};
try{
 await app.nav(''); await sleep(1200);
 const DEMO=fs.readFileSync(ROOT+'/demo-data.js','utf8');
 await ev(`(function(){const src=${JSON.stringify('__D__')};const w={};new Function('window',src)(w);const D=w.__NH_DEMO_DATA;
  localStorage.setItem('nahhas.v1',JSON.stringify(D.state));localStorage.setItem('nahhas.users',JSON.stringify({ver:1,users:D.users}));
  localStorage.setItem('nh.demo','1');localStorage.setItem('nahhas.session',JSON.stringify({u:'admin',t:Date.now()}));return 1})()`.replace('"__D__"',JSON.stringify(DEMO)));
 await app.nav(''); await sleep(1600);
 await ev(`(function(){const s=store();s.cfg=s.cfg||{};s.cfg.wm=Object.assign({},s.cfg.wm||{},{on:1,op:8});save(s);
   const _o=window.open.bind(window);window.open=function(){const w=_o('','_blank');window.__lastWin=w;return w};return 1})()`);
 const invId=await ev(`(function(){const s=store();const v=(s.invoices||[]).find(x=>!x.canceled);return v?v.id:0})()`);
 const payId=await ev(`(function(){const s=store();const v=(s.pays||[])[0];return v?v.id:0})()`);
 const invHtml=await ev(`(function(){try{return VInv(${invId})}catch(e){return 'ERR '+e.message}})()`);
 if(invHtml&&!String(invHtml).startsWith('ERR'))toPdf('a4-invoice',wrap(String(invHtml)));
 const genHtml=await ev(`(function(){try{return PRINT.doc({title:'سند قبض',sub:'إيصال تحصيل',body:'<table class=ptbl><tr><th>البيان</th><th>المبلغ</th></tr><tr><td>تحصيل من المريض</td><td>100</td></tr></table>',totals:[{k:'الإجمالي',v:100,grand:true}],signs:['المحاسب','المستلم']})}catch(e){return 'ERR '+e.message}})()`);
 if(genHtml&&!String(genHtml).startsWith('ERR'))toPdf('a4-generic',wrap(String(genHtml)));
 await ev(`(function(){try{payReceipt(${payId});return 1}catch(e){return 'ERR '+e.message}})()`); await sleep(900);
 const th=await ev(`(function(){try{const w=window.__lastWin;return w&&w.document?w.document.documentElement.outerHTML:''}catch(e){return 'ERR '+e.message}})()`);
 if(th&&String(th).length>200){
  let t=String(th).replace(/<script[\s\S]*?<\/script>/g,'');
  t=t.replace('<head>','<head><base href="file://'+ROOT+'/">');
  t=t.replace(/@page\{size:80mm auto;margin:3mm\}/,'@page{size:80mm 320mm;margin:3mm}');
  toPdf('thermal-pay',t);
 }
}catch(e){out.err=String(e&&e.message)}
finally{console.log(JSON.stringify(out,null,1));app.close()}
