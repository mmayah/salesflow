/* build.mjs — يبني نسخة الخادم: يأخذ البرنامج من docs/nahhas ويضيف طبقة الخادم.
   التشغيل:  node build.mjs            (يبني public/)
             node build.mjs --zip      (يبني ويعمل ملف التوزيع في dist/)
   مصدر البرنامج واحد: docs/nahhas. الملفات المولّدة في public/ متولّدة، متعدلهاش بإيدك. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, '..', 'docs', 'nahhas');
const OUT = path.join(HERE, 'public');
const PKG = JSON.parse(fs.readFileSync(path.join(HERE, 'package.json'), 'utf8'));
const VER = PKG.version;

const die = m => { console.error('✖ ' + m); process.exit(1); };
const SHARED = process.env.SHARED_UPDATE || path.join(HERE, '..', 'shared', 'server-update');
const SHARED_FILES = ['updater.js', 'apply-update.js', 'rollback.js', 'rollback-now.js'];

/* ---------- ملفات التحديث المشتركة (نفسها مع العيادة) ---------- */
if (!fs.existsSync(SHARED)) die('مجلد الملفات المشتركة غير موجود: ' + SHARED);
for (const f of SHARED_FILES) {
  const src = path.join(SHARED, f);
  if (!fs.existsSync(src)) die('ناقص في المشترك: ' + f);
  fs.copyFileSync(src, path.join(HERE, f));
}
console.log('✔ ملفات التحديث المشتركة اتزامنت (' + SHARED_FILES.length + ' ملف)');
const read = p => fs.readFileSync(p, 'utf8');

function once(src, from, to, label) {
  const i = src.indexOf(from);
  /* 0.36.205: لو الباتش متطبق انتهى في المصدر، نكمّل من غير ما نقف */
  if (i < 0 && src.indexOf(to) >= 0) return src;
  if (i < 0) die('الباتش غير لاقي مكانه: ' + label);
  if (src.indexOf(from, i + 1) >= 0) die('الباتش مكرر في البرنامج: ' + label);
  return src.slice(0, i) + to + src.slice(i + from.length);
}
function between(src, startMark, endMark, to, label) {
  const i = src.indexOf(startMark);
  if (i < 0) die('الباتش غير لاقي بدايته: ' + label);
  const j = src.indexOf(endMark, i);
  if (j < 0) die('الباتش غير لاقي نهايته: ' + label);
  return src.slice(0, i) + to + src.slice(j + endMark.length);
}

/* ---------- نسخ الملفات ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const f of ['style.css', 'fonts.css', 'manifest.json', 'sw.js']) fs.copyFileSync(path.join(SRC, f), path.join(OUT, f));
/* صفحات ثابتة بتخص نسخة الخادم (كود الدخول بالـQR) */
for (const f of ['join.html', 'qrcode.js', 'portal.html']) { const src = path.join(HERE, 'public-src', f); if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT, f)); }
fs.writeFileSync(path.join(OUT, 'version.json'), JSON.stringify({ ver: VER, at: new Date().toISOString() }), 'utf8');
/* 0.36.434: مجلد البيانات المرجعية (الأماكن) يُنشر مع الواجهة حتى يُقرأ من الخادم */
for (const d of ['fonts', 'img', 'vendor', 'docs', 'refdata']) { const _p = path.join(SRC, d); if (fs.existsSync(_p)) fs.cpSync(_p, path.join(OUT, d), { recursive: true }); }
fs.copyFileSync(path.join(HERE, 'client', 'net.js'), path.join(OUT, 'net.js'));
/* 0.36.438: لا يُبنى حزمة فيها خطأ صياغة — فحص صياغة إجباري على app.js وnet.js وserver.js */
for (const f of [path.join(SRC, 'app.js'), path.join(SRC, 'whatsnew.js'), path.join(HERE, 'client', 'net.js'), path.join(HERE, 'server.js')]) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
  catch (e) { die('خطأ صياغة في ' + path.relative(path.join(HERE, '..'), f) + '\n' + String(e.stderr || e.message).split('\n').slice(0, 6).join('\n')); }
}
console.log('✔ فحص الصياغة: app.js · whatsnew.js · net.js · server.js سليمة');

/* ---------- 0.36.191: الموقع العام للمستشفى (نفس مصدر docs/nahhas-site) ---------- */
const SITEWEB = path.join(HERE, '..', 'docs', 'nahhas-site');
if (fs.existsSync(path.join(SITEWEB, 'index.html'))) {
  fs.cpSync(SITEWEB, path.join(OUT, 'site'), { recursive: true });
  console.log('✔ الموقع العام اتنسخ لـ public/site');
} else {
  console.log('! مجلد الموقع docs/nahhas-site غير موجود — اتخطى');
}

/* ---------- app.js ---------- */
let app = read(path.join(SRC, 'app.js'));

app = once(app,
  "function storeBase(){let s;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}\n if(!s||typeof s!=='object'){s=emptyState();if(!_pvOn())localStorage.setItem(KEY,JSON.stringify(s))}",
  "function storeBase(){let s=NH.state();\n if(!s||typeof s!=='object'){s=emptyState();if(!_pvOn())NH.init(s)}",
  'store');

app = once(app,
  "const save0=s=>{\n if(window.__nhRO)return false;\n const _g=window.__nhWriteGate('save');\n if(!_g.ok)return false;\n const out=_prepSave(s);localStorage.setItem(KEY,JSON.stringify(out));localStorage.setItem(KEY+'.mt',String(Date.now()));localStorage.setItem(KEY+'.dirty','1');if(window.cloudPush)cloudPush();\n return true};",
  "const save0=s=>{\n if(window.__nhRO)return false;\n const _g=window.__nhWriteGate('save');\n if(!_g.ok)return false;\n const out=_prepSave(s);NH.save(out);\n return true};",
  'save');

app = once(app,
  "function uiGet(){let s;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}",
  "function uiGet(){let s=NH.state();",
  'uiGet');

app = once(app,
  "const usersStore=()=>{let x;try{x=JSON.parse(localStorage.getItem(UKEY))}catch(e){}\n if(!x||!Array.isArray(x.users))x={ver:1,users:[]};",
  "const usersStore=()=>{let x=NH.users();\n if(!x||!Array.isArray(x.users))x={ver:1,users:[]};",
  'usersStore');

app = once(app, "const saveUsers=x=>localStorage.setItem(UKEY,JSON.stringify(x));", "const saveUsers=x=>NH.saveUsers(x);", 'saveUsers');
app = once(app, "const session=()=>{try{return JSON.parse(localStorage.getItem(SKEY))}catch(e){return null}};", "const session=()=>NH.session();", 'session');
app = once(app, "const setSession=u=>localStorage.setItem(SKEY,JSON.stringify({u,t:Date.now()}));", "const setSession=u=>NH.setSession(u);", 'setSession');
app = once(app, "const clearSession=()=>localStorage.removeItem(SKEY);", "const clearSession=()=>NH.clearSession();", 'clearSession');

app = once(app,
  "async function verifyPass(pass,acc){try{return (await pbk(pass,acc.salt))===acc.hash}catch(e){return false}}",
  "async function verifyPass(pass,acc){return await NH.verify(pass,acc)}",
  'verifyPass');

/* الدخول: التحقق على الخادم */
app = between(app,
  "  const us=usersStore(),acc=us.users.find(x=>x.u.toLowerCase()===un.toLowerCase());",
  "setSession(acc.u);route='today';render()}}",
  "  const r=await NH.login(un,pw);\n  if(!r.ok)return renderLogin(r.msg);\n  setSession(r.u);route='today';render()}}",
  'login');

/* أول مرة: بعد إنشاء المدير، ندخل به على الخادم */
app = once(app,
  "  saveUsers(us);setSession(un);route='today';render();toast('تم حساب المدير')}}",
  "  saveUsers(us);const lr=await NH.login(un,p1);if(lr.ok)setSession(lr.u);route='today';render();toast('تم حساب المدير')}}",
  'setup-submit');

app = once(app, "بياناتك تُحفظ على الجهاز.", "بياناتك تُحفظ على الخادم — لا توجد نسخة على الأجهزة.", 'setup-hint');

app = once(app,
  "function bootAuth(){const us=usersStore();if(!us.users.length)return renderSetup();",
  "function bootAuth(){if(NH.needSetup())return renderSetup();",
  'bootAuth');

/* أرقام السجلات: كل جهاز لماذا مدى أرقام مستقل، فمفيش تصادم بين الأجهزة */
app = between(app,
  "function nid(s,k){",
  " v++;if(!s._id)s._id={};s._id[k]=v;return v}",
  "function nid(s,k){if(!s._id)s._id={};\n const slot=NH.slot()||1,lo=slot*1000000,key='d'+slot+'_'+k;\n let v=+(s._id[key])||0;if(!v)v=lo;\n for(const it of (s[k]||[])){const x=+it.id;if(x>v&&x<lo+1000000)v=x}\n v++;s._id[key]=v;return v}",
  'nid');

/* النسخة الاحتياطية: من وإلى الخادم — التشفير على المتصفح بمفتاح الجهاز */
app = between(app,
  "window.backupNow=async()=>{",
  "toast('اتنزلت نسخة مشفّرة: '+name);render()};",
  "window.backupNow=async()=>{\n /* 0.36.107: النسخة بتتشفّر على الخادم بمفتاحه — لا يوجد باسورد على المستخدم ولا يوجد ملف مفتوح */\n if(!(window.NH&&NH.backupFile))return warn('النسخة الاحتياطية بتيجي من الخادم في النسخة هذه','النسخة');\n try{\n  const r=await NH.backupFile();\n  bkSave(r.blob,r.name);\n  localStorage.setItem(BKAT,String(Date.now()));\n  toast('اتنزلت نسخة مشفّرة: '+r.name);render();\n }catch(e){warn((e&&e.message)||'لا أستطيع تنزيل النسخة','النسخة الاحتياطية')}};",
  'backupNow');

app = between(app,
  "window.backupRestore=async ev=>{",
  "try{setTimeout(()=>{try{location.reload()}catch(e){}},1500)}catch(e){}};",
  "window.backupRestore=async ev=>{\n const f=ev.target&&ev.target.files&&ev.target.files[0];if(!f)return;\n const clear=()=>{try{ev.target.value=''}catch(e){}};\n /* 0.36.107: ملف النسخة بيوصل مشفر للخادم، والخادم بيفكه بمفتاحه — من غير باسورد */\n if(window.NH&&NH.restoreUpload){\n  let buf=null;try{buf=await f.arrayBuffer()}catch(e){}\n  if(!buf){clear();return warn('لا أستطيع قراءة الملف','النسخة')}\n  const go2=async key=>{try{const r=await NH.restoreUpload(buf,key);clear();toast('تم الاسترجاع — نسخة البيانات '+(r.version||''));setTimeout(()=>{try{location.reload()}catch(e){}},1200);return true}catch(e){if(e.needKey&&!key){const ok=await ask('هذه النسخة مشفّرة ومفتاح الخادم لا يفتحها (أي أنها من جهاز أو تنصيب آخر).\\n\\nهل لديك مفتاح استرجاع؟','فتح النسخة','عندي مفتاح');if(!ok){clear();return true}const k=await prompt2('الصق مفتاح الاسترجاع (التي حُفظ في صفحة GAMA)','');if(k===null){clear();return true}return await go2(String(k).trim())}clear();warn((e&&e.message)||'لم يتم الاسترجاع','النسخة');return true}};\n  return await go2('');\n }\n let p=null;try{p=JSON.parse(await f.text())}catch(e){}\n if(!p||typeof p!=='object'){clear();return warn('هذا الملف ليس نسخة من البرنامج','النسخة')}\n if(p.enc==='AES-GCM'){const u=await bkUnseal(p);if(!u){clear();return}p=u}\n else{const okp=await ask('هذه النسخة غير مشفّرة — أي شخص يجد الملف يستطيع قراءة بيانات المرضى. ستُستعاد كما هي، وبعدها أنشئ نسخة مشفّرة.','نسخة غير محمية','متابعة');if(!okp){clear();return}}\n if(!p.data||!Array.isArray(p.data.patients)){clear();return warn('هذا الملف ليس نسخة من البرنامج','النسخة')}\n const d=p.data,cnt=(d.patients||[]).length+' مريض · '+(d.invoices||[]).length+' فاتورة · '+(d.items||[]).length+' صنف · '+(d.moves||[]).length+' حركة مخزن';\n const sz=(f.size>=1048576?Math.round(f.size/1048576*10)/10+' م.ب':Math.round(f.size/1024)+' ك.ب');\n const when=(p.at?new Date(p.at).toLocaleString('ar-EG'):'—');\n const ok=await ask('النسخة: '+String(p.ver||'؟')+'\\nتاريخ النسخة: '+when+'\\nحجم الملف: '+sz+'\\nالمحتوى: '+cnt+'\\n\\nكل البيانات التي على الخادم الآن ستُستبدل بهذه النسخة. تأكد من ذلك.','استرجاع نسخة؟','نعم، استعادة');\n clear();\n if(!ok)return;\n const _pre=bkPreSnapshot();\n if(!_pre.ok)return warn('لا أستطيع إنشاء نسخة أمان قبل الاسترجاع — بياناتك الحالية كما هي. جرّب تفريغ مساحة على الجهاز.','النسخة الأمان');\n const rr=await NH.restore(p);\n if(!rr.ok)return warn(rr.msg||'لا أستطيع استرجاع النسخة','النسخة');\n warn('تم الاسترجاع بنجاح ✅<br><br><b>سجّل الدخول مرة أخرى بكلمة السر</b> — الجلسة تُغلق بعد الاسترجاع لحماية البيانات.','تم الاسترجاع');\n try{setTimeout(()=>{try{location.reload()}catch(e){}},1500)}catch(e){}};",
  'backupRestore');

/* التشغيل: بانتظار الخادم قبل أي شيء */
app = once(app, "applyUI();bootAuth();", "NH.boot();", 'boot');

/* 0.36.400: رقم النسخة الظاهر مصدره واحد — الصفحة تحقنه، والبناء يضمن أن الاحتياطي = الإصدار */
if (!/const APP_VER=\(function\(\)\{[^]*?\}\)\(\);|const APP_VER='[0-9.]+';/.test(app)) die('غير لاقي APP_VER في app.js');
app = app.replace(/\|\|'[0-9.]+'\}\)\(\)/g, "||'" + VER + "'})()");
app = app.replace(/const APP_VER='[0-9.]+';/, "const APP_VER='" + VER + "';");

fs.writeFileSync(path.join(OUT, 'app.js'), app, 'utf8');

/* ---------- index.html ---------- */
let html = read(path.join(SRC, 'index.html'));
const before = html;
/* 0.36.205: نسخة الويب بقت تحمّل nh-local.js (بديل net.js) وcloud.js أُزيل — الخادم يُزيل nh-local ويحط net.js */
html = html.replace(/<script src="nh-local\.js(?:\?v=[^"]*)?"><\/script>/g, '');
html = html.replace(/<script src="app(?:\.[0-9.]+)?\.js(?:\?v=[^"]*)?"><\/script>(?:<script type="module" src="cloud\.js(?:\?v=[^"]*)?"><\/script>)?/,
  '<script src="net.js?v=' + VER + '"></script><script src="app.js?v=' + VER + '"></script>');
html = html.replace(/style(?:\.[0-9.]+)?\.css(?:\?v=[0-9.]+)?/g, 'style.css?v=' + VER);
if (html === before) die('غير لاقي سكربتات index.html');
html = html.replace(/\?v=[0-9.]+/g, '?v=' + VER);
/* 0.36.172: نسخة المستشفى من غير أي بيانات تجريبية — الملفات تُزال من الحزمة خالص (حمل أقل ١ ميجا) */
html = html.replace(/<script src="demo-data\.js[^"]*"><\/script>/g, '');
html = html.replace(/<script src="demo-seed\.js[^"]*"><\/script>/g, '');
fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');
for (const f of ['demo-data.js', 'demo-seed.js']) { try { fs.rmSync(path.join(OUT, f), { force: true }); } catch (e) {} }
/* 0.36.153: نفس أرقام الكاش بستربنج تُكتب في نسخة الويب المنشورة (docs/nahhas) — نسخة المصدر مثل ما هي */
try {
  let srcHtml = read(path.join(SRC, 'index.html'));
  srcHtml = srcHtml.replace(/\?v=[0-9.]+/g, '?v=' + VER);
  fs.writeFileSync(path.join(SRC, 'index.html'), srcHtml, 'utf8');
} catch (e) {}

/* ---------- 0.36.83: شاشة الأجهزة (خادم) ---------- */
app = once(app, "else if(route==='books-check')h=VBooksCheck();",
  "else if(route==='books-check')h=VBooksCheck();\n else if(route==='devices')h=VDevices();", 'route-devices');

app = once(app, "function VBooksCheck(){",
`function VDevices(){
 if(typeof NH==='undefined'||!NH.devices)return '<p class=hint>شاشة الأجهزة متاحة في نسخة الخادم فقط.</p>';
 if(!window.__devData){NH.devices().then(function(d){window.__devData=d||{ok:false};render()});
  return '<div class=panel><h3>🖥️ الأجهزة</h3><p class=hint>بيتحميل…</p></div>'}
 const d=window.__devData;
 if(!d.ok)return '<div class=panel><h3>🖥️ الأجهزة</h3><p class=hint>'+esc(d.error||'لا أستطيع أجيب قائمة الأجهزة')+'</p>'
  +'<button class="add sm grey" onclick="devRefresh()">حاول تاني</button></div>';
 const list=d.devices||[];
 let h='<div class=mtop><h3>🖥️ الأجهزة ('+list.length+' / '+d.limit+')</h3><button class="add sm" onclick="devRefresh()">🔄 تحديث</button></div>';
 h+='<div class=panel><div class=invrow><span class=no>الأدمن من جهاز واحد<div class=hint>مقفول = الأدمن يدخل من أي جهاز. مفتوح = جلسة الأدمن مربوطة بجهاز واحد فقط.</div></span>'
  +'<span class=m><label class=chk><input type=checkbox '+(d.single?'checked':'')+' onchange="devSingle(this.checked)"> '+(d.single?'مفتوح':'مقفول')+'</label></span></div></div>';
 h+=list.length?'<table class=ptbl><tr><th>الجهاز</th><th>IP</th><th>آخر ظهور</th><th>المستخدم</th><th>الحالة</th><th></th></tr>'
  +list.map(x=>'<tr><td><b>'+esc(x.name||'جهاز')+'</b><div class=hint dir=ltr>'+esc(String(x.fp||'').slice(0,14))+'</div></td>'
   +'<td dir=ltr>'+esc(x.ip||'—')+'</td><td><small>'+esc(x.last||'—')+'</small></td><td>'+esc(x.user||'—')+'</td>'
   +'<td>'+(x.blocked?'<span class=over>محجوب</span>':(x.sessions?'<span class=ok>متصل</span>':'<span class=hint>غير متصل</span>'))+'</td>'
   +'<td><button class="add sm grey" onclick="devAct(\''+esc(x.fp)+'\',\''+(x.blocked?'unblock':'block')+'\')">'+(x.blocked?'فك الحجب':'حجب')+'</button> '
   +'<button class="add sm grey" onclick="devAct(\''+esc(x.fp)+'\',\'kick\')">اطرد</button></td></tr>').join('')+'</table>'
  :'<p class=hint>لا يوجد أجهزة مسجلة بعد.</p>';
 return h}
window.devRefresh=function(){window.__devData=null;render()};
window.devAct=async function(fp,action){
 const r=await NH.devAction(fp,action);
 if(r&&r.ok){window.__devData=null;render();toast(action==='kick'?'اتطرد الجهاز':(action==='block'?'اتحجب الجهاز':'اتفك الحجب'))}
 else warn((r&&r.error)||'لا أستطيع أنفذ','الأجهزة')};
window.devSingle=async function(on){
 const r=await NH.devAction('','single',on);
 if(r&&r.ok){window.__devData=null;render();toast(on?'الإعداد اتفعّل — الأدمن من جهاز واحد':'الإعداد أُغلق — الأدمن من أي جهاز')}
 else warn((r&&r.error)||'لا أستطيع أغيّر الإعداد','الأجهزة')};
function VBooksCheck(){`, 'screen-devices');

/* ---------- فحص ---------- */
const checks = [
  ['app.js فيه NH.save', fs.readFileSync(path.join(OUT, 'app.js'), 'utf8').includes('NH.save(out)') && !fs.readFileSync(path.join(OUT, 'app.js'), 'utf8').includes("localStorage.setItem(KEY,JSON.stringify(out))")],
  ['app.js فيه NH.boot', fs.readFileSync(path.join(OUT, 'app.js'), 'utf8').includes('\nNH.boot();')],
  ['index.html فيه net.js', fs.readFileSync(path.join(OUT, 'index.html'), 'utf8').includes('net.js?v=')],
  ['index.html لا توجد cloud.js', !fs.readFileSync(path.join(OUT, 'index.html'), 'utf8').includes('cloud.js')],
  ['لا توجد localStorage للبيانات في app.js', !fs.readFileSync(path.join(OUT, 'app.js'), 'utf8').includes("localStorage.getItem(KEY)")],
  ['product.json موجود', fs.existsSync(path.join(HERE, 'product.json'))],
  ['product.json بيقول إن المنتج مستشفى', JSON.parse(fs.readFileSync(path.join(HERE, 'product.json'), 'utf8')).tagPrefix === 'nahhas-server-'],
  ['service.js موجود (server.js بيعمله require)', fs.existsSync(path.join(HERE, 'service.js'))],
  ["كل ملفات require الذي في server.js موجودة", (function () { const src = fs.readFileSync(path.join(HERE, 'server.js'), 'utf8'); const m = src.match(/require\(['"]\.\/([^'"]+)['"]\)/g) || []; return m.every(x => { const n = x.replace(/.*\.\//, '').replace(/['"]\)$/, ''); return fs.existsSync(path.join(HERE, n)) || fs.existsSync(path.join(HERE, n + '.js')); }); })()]
];
let bad = 0;
for (const [n, ok] of checks) { console.log((ok ? '✔ ' : '✖ ') + n); if (!ok) bad++; }
if (bad) die('الفحص فشل');

/* ---------- التوزيع ---------- */
if (process.argv.includes('--zip')) {
  const full = process.argv.includes('--full');
  const dist = path.join(HERE, 'dist');
  const stage = path.join(dist, 'El-Nahas-Server');
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(stage, { recursive: true });
  for (const f of ['server.js', 'snapshot.js', 'cloud.js', 'dpapi.js', 'mail.js', 'bk.js', 'bkkey.js', 'site-public.js', 'updater.js', 'apply-update.js', 'rollback.js', 'rollback-now.js', 'selfupdate.js', 'product.json', 'service.js', 'setup.js', 'instance.js', 'wintask.js', 'package.json', 'start.cmd', 'start.bat', 'stop.bat', 'status.bat', 'setup-autostart.bat', 'remove-autostart.bat', 'reset-admin.bat', 'setup-quick-login.bat', 'run-hidden.vbs', 'splash.ps1', 'watchdog.bat', 'اختبر-التشغيل-التلقائي.bat', 'ابدأ-من-هنا.txt', 'diagnose.cmd', 'network-setup.cmd', 'check.cmd', 'rollback.cmd', 'create-dev-account.cmd', '1-انشئ-حساب-المطور.cmd', 'README-AR.txt', 'TEST-3-DEVICES-AR.txt', 'CLOUD-SETUP-AR.txt']) {
    if (!fs.existsSync(path.join(HERE, f))) continue;
    let t = fs.readFileSync(path.join(HERE, f), 'utf8').replace(/\r\n/g, '\n');
    if (f.endsWith('.cmd') || f.endsWith('.bat')) t = t.replace(/\n/g, '\r\n');          // ويندوز بيحب CRLF في الدوس
    else if (f.endsWith('.txt')) t = '\ufeff' + t.replace(/\n/g, '\r\n');   // BOM لأجل Notepad يقرا العربي صح
    else t = t.replace(/\n/g, '\r\n');
    fs.writeFileSync(path.join(stage, f), t, 'utf8');
  }
  fs.cpSync(OUT, path.join(stage, 'public'), { recursive: true });
  /* 0.36.188q: دليلين المستشفى (PDF) جنب البرنامج مثل المثبّت */
  if (fs.existsSync(path.join(HERE, 'docs'))) fs.cpSync(path.join(HERE, 'docs'), path.join(stage, 'docs'), { recursive: true });
  // الكود المصدري: لأجل أي تعديل قادم يتبني من جديد
  fs.mkdirSync(path.join(stage, 'source'), { recursive: true });
  fs.copyFileSync(path.join(HERE, 'build.mjs'), path.join(stage, 'source', 'build.mjs'));
  fs.copyFileSync(path.join(HERE, 'server.js'), path.join(stage, 'source', 'server.js'));
  fs.copyFileSync(path.join(HERE, 'bk.js'), path.join(stage, 'source', 'bk.js'));
  fs.cpSync(path.join(HERE, 'client'), path.join(stage, 'source', 'client'), { recursive: true });
  if (full) {
    // المحرك مضغوط (node.7z) ومعاه أداة فكّه (7zr.exe) — بهذه الطريقة الباكدج بيبقى أصغر من 25 ميجا
    const node7z = path.join(HERE, 'node.7z');
    const z7r = path.join(HERE, '7zr.exe');
    if (!fs.existsSync(node7z) || !fs.existsSync(z7r)) die('النسخة الكاملة بحاجة node.7z و 7zr.exe جنب build.mjs');
    fs.copyFileSync(node7z, path.join(stage, 'node.7z'));
    fs.copyFileSync(z7r, path.join(stage, '7zr.exe'));
  }
  const zipName = 'El-Nahas-Server-' + VER + (full ? '-full' : '') + '.zip';
  /* 0.36.217: علامة الاعتماد — الـupdater مبيعرضش أي إصدار من غير ملف stable.txt في الريلز،
     ومحتواه يجب أن يكون نفس رقم الإصدار. الباني بيكتبه مع كل بناء لأن ما يتنسيش. */
  try {
    fs.writeFileSync(path.join(dist, 'stable.txt'), VER + '\n');
    console.log('✔ ' + path.join(dist, 'stable.txt') + '  (علامة الاعتماد: ' + VER + ')');
  } catch (e) { console.log('⚠ لا أستطيع أكتب stable.txt: ' + e.message); }
  /* 0.36.98: ملف تحديث صغير للكود فقط — من غير المحرك (node.7z) وأداة فكّه والمصدر.
     الـupdater بيجرّبه الأول لما يكون المحرك موجود عند المستخدم، فالتحديث بيبقى ~2 ميجا بدل 23. */
  try {
    execFileSync('zip', ['-r', '-q', path.join(dist, zipName), 'El-Nahas-Server'], { cwd: dist });
    const sz = (fs.statSync(path.join(dist, zipName)).size / 1048576).toFixed(2);
    console.log('✔ ' + path.join(dist, zipName) + '  (' + sz + ' MB)');
    try {
      const appDir = path.join(dist, 'app-only');
      fs.rmSync(appDir, { recursive: true, force: true });
      fs.mkdirSync(appDir, { recursive: true });
      fs.cpSync(stage, path.join(appDir, 'El-Nahas-Server'), {
        recursive: true,
        filter: (src) => !/[\\/]node\.7z$/.test(src) && !/[\\/]7zr\.exe$/.test(src) && !/[\\/]source([\\/]|$)/.test(src)
      });
      const appZip = 'El-Nahas-Server-' + VER + '-app.zip';
      execFileSync('zip', ['-r', '-q', path.join(dist, appZip), 'El-Nahas-Server'], { cwd: appDir });
      const asz = (fs.statSync(path.join(dist, appZip)).size / 1048576).toFixed(2);
      console.log('✔ ' + path.join(dist, appZip) + '  (' + asz + ' MB)');
      /* 0.36.213: تحديث بالفروق — الملفات التي تغيّرت فقط، مقارنةً بمانيفست آخر بناء */
      try {
        const walkFiles = (root, rel) => {
          const out = [];
          for (const e of fs.readdirSync(root, { withFileTypes: true })) {
            const r = rel ? rel + '/' + e.name : e.name;
            if (e.isDirectory()) out.push.apply(out, walkFiles(path.join(root, e.name), r));
            else out.push(r);
          }
          return out;
        };
        const appRoot = path.join(appDir, 'El-Nahas-Server');
        const cur = {};
        for (const f of walkFiles(appRoot, '')) {
          const buf = fs.readFileSync(path.join(appRoot, f));
          cur[f] = createHash('sha256').update(buf).digest('hex');
        }
        const manDir = path.join(HERE, 'update');
        fs.mkdirSync(manDir, { recursive: true });
        const manF = path.join(manDir, 'last-manifest.json');
        let prev = null;
        try { prev = JSON.parse(fs.readFileSync(manF, 'utf8')); } catch (e) { prev = null; }
        if (prev && prev.files && prev.ver && prev.ver !== VER) {
          const changed = Object.keys(cur).filter(f => prev.files[f] !== cur[f]);
          const deleted = Object.keys(prev.files).filter(f => !cur[f]);
          if (changed.length && changed.length < Object.keys(cur).length) {
            const dDir = path.join(dist, 'delta-only');
            fs.rmSync(dDir, { recursive: true, force: true });
            fs.mkdirSync(dDir, { recursive: true });
            for (const f of changed) {
              const dst = path.join(dDir, f);
              fs.mkdirSync(path.dirname(dst), { recursive: true });
              fs.copyFileSync(path.join(appRoot, f), dst);
            }
            fs.writeFileSync(path.join(dDir, '_delta.json'), JSON.stringify({ from: prev.ver, to: VER, deleted: deleted }, null, 2), 'utf8');
            const dZip = 'El-Nahas-Server-' + VER + '-delta.zip';
            execFileSync('zip', ['-r', '-q', path.join(dist, dZip), '.'], { cwd: dDir });
            const dsz = (fs.statSync(path.join(dist, dZip)).size / 1048576).toFixed(2);
            console.log('✔ ' + path.join(dist, dZip) + '  (' + dsz + ' MB · من ' + prev.ver + ' · ' + changed.length + ' ملف متغير · ' + deleted.length + ' محذوف)');
            fs.rmSync(dDir, { recursive: true, force: true });
          } else {
            console.log('ℹ لا يوجد ملفات متغيرة كفاية لعمل تحديث بالفروق');
          }
        }
        fs.writeFileSync(manF, JSON.stringify({ ver: VER, at: new Date().toISOString(), files: cur }, null, 0), 'utf8');
      } catch (e) { console.log('ℹ تحديث الفروق غير أُنشئ: ' + e.message); }
      /* 0.36.109: فحص إجباري — أي ملف كود في النسخة الكاملة يجب أن يكون في ملف التحديث الصغير، وإلا البناء يفشل */
      {
        const chk = path.join(dist, '.chk-app');
        fs.rmSync(chk, { recursive: true, force: true });
        fs.mkdirSync(chk, { recursive: true });
        execFileSync('unzip', ['-q', path.join(dist, appZip), '-d', chk]);
        const listAll = (root, base) => {
          const out = [];
          const walk = (d, rel) => {
            for (const e of fs.readdirSync(d, { withFileTypes: true })) {
              const r = rel ? rel + '/' + e.name : e.name;
              if (e.isDirectory()) walk(path.join(d, e.name), r); else out.push(r);
            }
          };
          walk(root, base || '');
          return out;
        };
        const fullFiles = listAll(stage).filter(f => !/^node\.7z$/.test(f) && !/^7zr\.exe$/.test(f) && !/^source\//.test(f));
        const appFiles = new Set(listAll(path.join(chk, 'El-Nahas-Server')));
        const missing = fullFiles.filter(f => !appFiles.has(f));
        fs.rmSync(chk, { recursive: true, force: true });
        if (missing.length) die('ملف التحديث الصغير ناقص ملفات: ' + missing.join(', ') + ' — البناء اتوقف');
        console.log('✔ فحص ملف التحديث الصغير: ' + appFiles.size + ' ملف، لا يوجد ناقص');
      }
      fs.rmSync(appDir, { recursive: true, force: true });
    } catch (e) { console.log('ℹ ملف التحديث الصغير غير أُنشئ: ' + e.message); }
  } catch (e) {
    console.log('ℹ لا توجد zip هنا — ارفع الفولدر ' + stage);
  }
}
/* 0.36.43: فحص آلي — أي شاشة أو دالة اتكتبت ومحدش بينادي عليها بتفشل البناء */
try{
  const src = fs.readFileSync(path.join(SRC, 'app.js'), 'utf8');
  const countOf = (n) => (src.match(new RegExp('\\b' + n + '\\b', 'g')) || []).length;
  const defs = new Set([...src.matchAll(/\nfunction ([A-Za-z_][A-Za-z0-9_]*)\s*\(/g)].map(m => m[1]));
  const screens = [...defs].filter(n => /^V[A-Z]/.test(n));
  const deadScreens = screens.filter(n => countOf(n) <= 1);
  const deadFns = [...defs].filter(n => !/^V[A-Z]/.test(n) && countOf(n) <= 1);
  if (deadScreens.length) {
    console.log('✖ شاشات ميتة (لا يوجد أي نداء عليها): ' + deadScreens.join(' · '));
    process.exit(1);
  }
  if (deadFns.length) console.log('ℹ دوال غير مستخدمة (تنبيه غير خطأ): ' + deadFns.join(' · '));
  console.log('✔ فحص الموت: ' + screens.length + ' شاشة كلها مربوطة، لا يوجد شاشة يتيمة');
} catch (e) { console.log('ℹ تعذر فحص الكود: ' + (e && e.message || e)); }
console.log('✔ اتبنت نسخة الخادم ' + VER + ' في ' + OUT);
/* 0.199: التجريبي بيتولّد من نسخة المنتج أوتوماتيك — غير نسخ يدوي */
try {
  const demo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'tools', 'build-demo.mjs');
  if (fs.existsSync(demo)) execFileSync(process.execPath, [demo], { stdio: 'inherit' });
} catch (e) { console.log('ℹ تعذر توليد التجريبي: ' + (e && e.message || e)); }
