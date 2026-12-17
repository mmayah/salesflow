/* فحص 0.36.187: تحديث البرنامج — (أ) التاج بالبادئتين على الريبو الحقيقي (ب) ريلز ثابت latest
   (ج) رجوع للطريقة القديمة لو الريلز الثابت ناقص أو مش متسق (د) مفيش إصدارات (هـ) نفس النسخة (و) نسخة أحدث */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import http from 'node:http';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const SRC='/tmp/repo/server-nahhas';
const DIR=fs.mkdtempSync(path.join(os.tmpdir(),'upd187-'));
fs.copyFileSync(path.join(SRC,'updater.js'),path.join(DIR,'updater.js'));
fs.copyFileSync(path.join(SRC,'product.json'),path.join(DIR,'product.json'));
fs.writeFileSync(path.join(DIR,'node.exe'),'');   /* محاكاة جهاز ويندوز فيه المحرك → يختار app.zip */
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('✔ '+m)}else{fail++;console.log('✖ '+m)}};

let TOK='';try{TOK=fs.readFileSync(path.join(process.env.HOME,'.vault/github-token-salesflow-e673af/password'),'utf8').trim()}catch(e){}
const H=TOK?{Authorization:'token '+TOK,'User-Agent':'x'}:{'User-Agent':'x'};
const real=await (await fetch('https://api.github.com/repos/mmayah/salesflow/releases?per_page=30',{headers:H})).json();
if(!Array.isArray(real)){console.log('✖ مش قادر أقرا الريلز من GitHub');process.exit(1)}

function mk(ver,api){
  if(api)process.env.NH_UPDATE_API=api; else delete process.env.NH_UPDATE_API;
  delete require.cache[require.resolve(path.join(DIR,'updater.js'))];
  return require(path.join(DIR,'updater.js')).makeUpdater({ROOT:DIR,DATA:DIR,APP_VER:ver,log:()=>{},metaGet:()=>null,metaSet:()=>{}});}
function mock(builder,stableText){
  return new Promise(res=>{
    const s=http.createServer((q,a)=>{
      if(String(q.url).indexOf('stable')>=0){a.writeHead(200,{'Content-Type':'text/plain'});return a.end(stableText||'')}
      const base='http://127.0.0.1:'+s.address().port;
      a.writeHead(200,{'Content-Type':'application/json'});a.end(JSON.stringify(builder(base)));
    });
    s.listen(0,'127.0.0.1',()=>res(s));
  });
}
const verOf=t=>{const m=/^(?:v|nahhas-server-)(\d+\.\d+\.\d+)$/.exec(String(t));return m?m[1]:''};
const vcmp=(a,b)=>{const x=String(a).split('.').map(Number),y=String(b).split('.').map(Number);
 for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)-(y[i]||0)}return 0};
const newest=[...real].filter(r=>verOf(r.tag_name)&&(r.assets||[]).some(a=>/^stable\.txt$/i.test(a.name)))
 .sort((a,b)=>vcmp(verOf(b.tag_name),verOf(a.tag_name)))[0];
const NEWVER=verOf(newest.tag_name);
const assetOf=n=>((newest.assets||[]).find(a=>a.name===n)||{}).browser_download_url;
function fixedRelease(base){
  return {tag_name:'latest',draft:false,published_at:new Date().toISOString(),body:'ريلز ثابت للفحص',
    assets:[{name:'stable.txt',browser_download_url:base+'/stable.txt'},
      {name:'El-Nahas-Server-'+NEWVER+'-app.zip',browser_download_url:assetOf('El-Nahas-Server-'+NEWVER+'-app.zip')},
      {name:'El-Nahas-Server-'+NEWVER+'-full.zip',browser_download_url:assetOf('El-Nahas-Server-'+NEWVER+'-full.zip')}]};}
const older='0.36.150';
const legacy=real.filter(r=>verOf(r.tag_name));

/* أ) الريبو الحقيقي — التاج v وناهس-سيرفر الاتنين مقبولين */
const A=await mk(older).check().catch(e=>({err:e.message}));
ok(A.latest===NEWVER&&A.newer===true,'(أ) الريبو الحقيقي: من '+older+' شاف '+NEWVER+' (قبل الإصلاح كان «مفيش إصدارات»)');
ok(A.stable===true&&new RegExp('El-Nahas-Server-'+NEWVER.replace(/\./g,'\\.')+'-(app|full)\\.zip$').test(A.url||''),'(أ) معتمدة وفيها لينك ملف تحديث');

/* ب) الريلز الثابت */
const sB=await mock(b=>[fixedRelease(b)],NEWVER);
const B=await mk(older,'http://127.0.0.1:'+sB.address().port+'/rel').check().catch(e=>({err:e.message}));
ok(B.source==='fixed','(ب) الريلز الثابت اتقرا (source=fixed)');
ok(B.latest===NEWVER&&B.newer===true,'(ب) النسخة من stable.txt جوه الريلز الثابت = '+NEWVER);
ok(/-app\.zip$/.test(B.url||''),'(ب) اختار ملف الكود app.zip لما المحرك موجود');
sB.close();

/* ج) علامة مش متسقة → رجوع للقديمة */
const sC=await mock(b=>[fixedRelease(b),...legacy],'0.36.100');
const C=await mk(older,'http://127.0.0.1:'+sC.address().port+'/rel').check().catch(e=>({err:e.message}));
ok(C.source!=='fixed'&&C.latest===NEWVER,'(ج) ريلز ثابت مش متسق → رجع للطريقة القديمة وطلع '+NEWVER);
sC.close();

/* ج٢) بلا stable.txt → رجوع للقديمة */
const sC2=await mock(b=>{const f=fixedRelease(b);f.assets=f.assets.filter(a=>a.name!=='stable.txt');return [f,...legacy]},'');
const C2=await mk(older,'http://127.0.0.1:'+sC2.address().port+'/rel').check().catch(e=>({err:e.message}));
ok(C2.source!=='fixed'&&C2.latest===NEWVER,'(ج٢) ريلز ثابت بلا stable.txt → رجع للقديمة');
sC2.close();

/* د) مفيش إصدارات */
const sD=await mock(()=>[],'');
const D=await mk(older,'http://127.0.0.1:'+sD.address().port+'/rel').check().catch(e=>({err:e.message}));
ok(!!D.err&&D.err.indexOf('مفيش إصدارات')>=0,'(د) قايمة فاضية → رسالة واضحة');
sD.close();

/* هـ) نفس النسخة */
const sE=await mock(b=>[fixedRelease(b)],NEWVER);
const E=await mk(NEWVER,'http://127.0.0.1:'+sE.address().port+'/rel').check().catch(e=>({err:e.message}));
ok(E.latest===NEWVER&&E.newer===false,'(هـ) على نفس النسخة → مفيش تحديث معروض');
sE.close();

/* و) المستخدم على نسخة أحدث */
const sF=await mock(b=>[fixedRelease(b)],NEWVER);
const F=await mk('9.9.9','http://127.0.0.1:'+sF.address().port+'/rel').check().catch(e=>({err:e.message}));
ok(F.newer===false,'(و) لو المستخدم على نسخة أحدث مفيش تراجع');
sF.close();

/* ز) product.json فيه البادئتين والريلز الثابت */
const prod=JSON.parse(fs.readFileSync(path.join(SRC,'product.json'),'utf8'));
ok(Array.isArray(prod.tagPrefixes)&&prod.tagPrefixes.indexOf('v')>=0&&prod.tagPrefixes.indexOf('nahhas-server-')>=0,'(ز) product.json بيقبل تاج v والقديم');
ok(String(prod.fixedTag||'')==='latest','(ز) product.json فيه fixedTag=latest');

console.log('\n===== فحص التحديث 0.36.187: '+pass+' نجح · '+fail+' فشل =====');
process.exit(fail?1:0);
