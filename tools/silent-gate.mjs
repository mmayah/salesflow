/* بوابة «الزر الصامت» — تفشل لو:
   ١) خطوة تابعة مفتوحة قبل سابقتها في شاشة الحجز
   ٢) زر أساسي مفعّل ومدخلاته ناقصة (حجز/استقبال/صرف)
   التشغيل: node tools/silent-gate.mjs   (خروج 1 = رسوب) */
import path from 'node:path';
import { openApp, sleep } from './lib/harness.mjs';

const root = path.join(process.cwd(), 'docs', 'nahhas');
const app = await openApp({ root, demoFile: path.join(root, 'demo-data.js'), width: 1300, height: 950 });
const ev = async (e) => { try { return await Promise.race([app.ev(e), new Promise((_, rj) => setTimeout(() => rj(new Error('t')), 25000))]) } catch (err) { return 'ERR:' + err.message } };
const bad = [];
const check = (name, ok, detail) => { if (!ok) bad.push(name + (detail ? ' — ' + detail : '')); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' | ' + detail : '')); };

try {
  await app.raw('Page.navigate', { url: app.base + '/index.html' }, app.sid);
  await sleep(1500);
  await app.seed('admin'); await sleep(3000);

  /* ---------- ١) شاشة الحجز ---------- */
  // بلا تخصص: الخطوتان ٢ و٣ معطّلتان ولا أزرار أطباء
  const s1 = await ev(`(async function(){
    const _s=store();const _p=(_s.patients||[])[0];
    bookFor(_p.id); await new Promise(r=>setTimeout(r,1200));
    const t=document.body.innerText;
    return JSON.stringify({q:(typeof qClinic!=='undefined'?qClinic:'x'),doc:(typeof bookDoc!=='undefined'?bookDoc:'x'),
      step2:/٢\\. اختر الطبيب/.test(t), off2:/معطّل — اختر التخصص أولًا/.test(t),
      off3:/معطّل — يفتح بعد اختيار الطبيب/.test(t), chips:document.querySelectorAll('#bookdocbar button').length})})()`);
  let o1 = {}; try { o1 = JSON.parse(s1) } catch (e) { o1 = { err: s1 } }
  check('الحجز: لا تخصص مختار مسبقًا', o1.q === null, 'qClinic=' + String(o1.q));
  check('الحجز: خطوة الطبيب معطّلة قبل التخصص', o1.off2 === true && (o1.chips || 0) === 0, 'chips=' + String(o1.chips));
  check('الحجز: خطوة الموعد معطّلة قبل الطبيب', o1.off3 === true);

  // تخصص مختار بلا طبيب: الزر الأساسي معطّل وسببه مكتوب
  const s2 = await ev(`(async function(){
    const s=store();const cl=(s.clinics||[])[0];
    if(!cl)return JSON.stringify({err:'لا عيادات'});
    bookFor((s.patients||[])[0].id); await new Promise(r=>setTimeout(r,900));
    qClinic=+cl.id;bookClinicChosen=true;bookDoc=0;bookTime='';render(); await new Promise(r=>setTimeout(r,900));
    const b=[...document.querySelectorAll('button')].filter(x=>/حجز في قائمة الانتظار/.test(x.textContent))[0]||null;
    const t=document.body.innerText;
    return JSON.stringify({clinic:qClinic,disabled:!!(b&&b.hasAttribute('disabled')),reason:/اختر الطبيب أولًا/.test(t),
      slots:document.querySelectorAll('.slot').length})})()`);
  let o2 = {}; try { o2 = JSON.parse(s2) } catch (e) { o2 = { err: s2 } }
  check('الحجز: زر الحجز معطّل قبل اختيار الطبيب', o2.disabled === true, JSON.stringify(o2).slice(0, 120));
  check('الحجز: سبب التعطيل مكتوب للمستخدم', o2.reason === true);
  check('الحجز: لا مواعيد معروضة قبل الطبيب', (o2.slots || 0) === 0, 'slots=' + String(o2.slots));

  // طبيب مختار بلا موعد: الزر معطّل وسببه مكتوب
  const s3 = await ev(`(async function(){
    const s=store();const cl=(s.clinics||[])[0];
    const doc=(s.doctors||[]).filter(d=>true)[0];
    if(!doc)return JSON.stringify({err:'لا أطباء'});
    bookDoc=+doc.id;bookTime='';render(); await new Promise(r=>setTimeout(r,800));
    const b=[...document.querySelectorAll('button')].filter(x=>/حجز في قائمة الانتظار/.test(x.textContent))[0]||null;
    const t=document.body.innerText;
    return JSON.stringify({disabled:!!(b&&b.hasAttribute('disabled')),reason:/اختر موعدًا/.test(t)})})()`);
  let o3 = {}; try { o3 = JSON.parse(s3) } catch (e) { o3 = { err: s3 } }
  check('الحجز: زر الحجز معطّل قبل اختيار الموعد', o3.disabled === true, JSON.stringify(o3).slice(0, 120));
  check('الحجز: سبب انتظار الموعد مكتوب', o3.reason === true);

  /* ---------- ٢) نموذج الاستقبال: الغرض إجباري ---------- */
  const s4 = await ev(`(async function(){
    go('patient-new'); await new Promise(r=>setTimeout(r,900));
    const f=document.querySelector('form');if(!f)return JSON.stringify({err:'لا نموذج'});
    const pu=f.querySelector('[name=purpose]');
    if(!pu)return JSON.stringify({err:'لا حقل غرض'});
    const before=(store().patients||[]).length;
    // نملأ كل الحقول الإجبارية عدا الغرض ثم نرسل
    f.querySelector('[name=name]').value='سامي عبد الله محمد';
    f.querySelector('[name=phone]').value='01012345678';
    f.querySelector('[name=sex]').value='ذكر';
    const g=f.querySelector('[name=gov]');g.value=store().govs[0].name;g.dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise(r=>setTimeout(r,300));
    const mk=f.querySelector('[name=markaz]');mk.value=(store().govs[0].centers||[])[0]||'';
    f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
    await new Promise(r=>setTimeout(r,1500));
    const t=(document.querySelector('.swal2-html-container')||{}).textContent||'';
    const after=(store().patients||[]).length;
    return JSON.stringify({required:pu.hasAttribute('required'),warn:/الغرض/.test(t),before:before,after:after})})()`);
  let o4 = {}; try { o4 = JSON.parse(s4) } catch (e) { o4 = { err: s4 } }
  check('الاستقبال: الغرض حقل إجباري', o4.required === true, JSON.stringify(o4).slice(0, 120));
  check('الاستقبال: لا تسجيل ملف بدون غرض', o4.before === o4.after && o4.warn === true, 'before=' + o4.before + ' after=' + o4.after + ' warn=' + o4.warn);

  /* ---------- ٣) شاشة الصرف: زر الصرف لا يظهر بلا أصناف ---------- */
  const s5 = await ev(`(async function(){
    disPid=null;disLines=[];go('dispense'); await new Promise(r=>setTimeout(r,900));
    const t=document.body.innerText;
    const btn=[...document.querySelectorAll('button')].filter(x=>/صرف \\+ فاتورة/.test(x.textContent))[0]||null;
    return JSON.stringify({noLines:!/صرف \\+ فاتورة/.test(t)})})()`);
  let o5 = {}; try { o5 = JSON.parse(s5) } catch (e) { o5 = { err: s5 } }
  check('الصرف: لا زر صرف بلا أصناف', o5.noLines === true, JSON.stringify(o5).slice(0, 120));
} finally {
  app.close();
}
console.log('\nالنتيجة: ' + (bad.length ? ('رسوب ' + bad.length + ' فحصًا') : 'سليم — لا أزرار صامتة ولا خطوات مفتوحة قبل سابقتها'));
if (bad.length) { bad.forEach(b => console.log(' - ' + b)); process.exit(1) }
