#!/usr/bin/env node
/* build-demo.mjs — يولّد docs/nahhas/demo/ من نسخة المنتج docs/nahhas/
   الاستخدام: node tools/build-demo.mjs
   المدخلات:
     docs/nahhas/                ← نسخة المنتج (المصدر الوحيد)
     docs/nahhas/demo-src/demo-data.js ← بيانات الديمو (ثابتة في المستودع)
   المخرجات:
     docs/nahhas/demo/           ← نسخة كاملة بمفاتيح تخزين مستقلة
   القاعدة: ممنوع تعديل demo/ بالإيد — أي تعديل في المنتج بيتنقل هنا بالبناء. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'docs', 'nahhas');
const OUT = path.join(SRC, 'demo');
const DATA = path.join(SRC, 'demo-src', 'demo-data.js');
const SKIP = new Set(['demo', 'demo-src']);

/* 0.36.420: تاريخ الأساس الثابت للنسخة التجريبية (ساعة الديمو) — جزء من بصمة البيانات */
const DEMO_BASE_SALT = 'nh-base:2026-12-23|';

const KEYMAP = [
  ['nahhas.v1', 'nahhas.v1.demo'],
  ['nahhas.users', 'nahhas.users.demo'],
  ['nahhas.session', 'nahhas.session.demo'],
];

function copyTree(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (e.name.startsWith('.') || SKIP.has(e.name)) continue;
    if (/^app\.\d+[\d.]*\.js$/.test(e.name)) continue;
    if (/^style\.\d+[\d.]*\.css$/.test(e.name)) continue;   /* نسخ قديمة متجمّدة — مش جزء من المنتج */
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyTree(a, b);
    else fs.copyFileSync(a, b);
  }
}

function rewriteKeys(file) {
  let s = fs.readFileSync(file, 'utf8');
  let n = 0;
  for (const [from, to] of KEYMAP) {
    const re = new RegExp("'" + from.replace(/\./g, '\\.') + "'", 'g');
    const hits = (s.match(re) || []).length;
    if (hits) { s = s.replace(re, "'" + to + "'"); n += hits; }
  }
  fs.writeFileSync(file, s);
  return n;
}

const main = () => {
  if (!fs.existsSync(DATA)) {
    console.error('✖ مفيش ' + path.relative(ROOT, DATA) + ' — حط ملف بيانات الديمو هناك الأول');
    process.exit(1);
  }
  fs.rmSync(OUT, { recursive: true, force: true });
  copyTree(SRC, OUT);
  fs.copyFileSync(DATA, path.join(OUT, 'demo-data.js'));
  /* 0.36.352: النسخة الجذرية كانت بتاخد رقم الإصدار بس من غير المحتوى —
     فكانت بتفضل على بيانات قديمة (حركات بلا بيان مثلًا) والصفحة الرئيسية بتحمّلها.
     بقى المحتوى واحد في الاتنين، ومفيش نسختين بيتفرقوا. */
  fs.copyFileSync(DATA, path.join(SRC, 'demo-data.js'));
  /* 0.36.207: بوابة إلزامية — «فحص الدفاتر» على نسخة الديمو لازم يطلع صفر مشاكل،
     وإلا البناء يفشل ومفيش نسخة تخرج وفيها فرق محاسبي. */
  const _chk = path.join(ROOT, 'tools', 'check-demo-books.mjs');
  if (fs.existsSync(_chk)) {
    try { execFileSync(process.execPath, [_chk], { stdio: 'inherit' }); }
    catch (e) { console.error('✖ البناء اتوقف: فحص الدفاتر على الديمو فيه مشاكل'); process.exit(1); }
  }
  /* 0.36.276: بوابة النص — أي لفظ عامي في الكود (شاشات/منبثقات/توستات/أخطاء) يوقف البناء */
  const _arb = path.join(ROOT, 'tools', 'arabic-audit.mjs');
  if (fs.existsSync(_arb)) {
    try { execFileSync(process.execPath, [_arb], { stdio: 'inherit' }); }
    catch (e) { console.error('✖ البناء اتوقف: فحص النص العربي لقى ألفاظًا عامية'); process.exit(1); }
  }
  /* نسخة البيانات بتتغير مع نسخة البرنامج — الزائر القديم بياخد البيانات الجديدة */
  const _ver = (fs.readFileSync(path.join(SRC, 'version.json'), 'utf8').match(/"ver"\s*:\s*"([^"]+)"/) || [])[1] || '';
  if (_ver) {
    /* 0.36.305: النسخة الجذرية docs/nahhas/demo-data.js كانت بتفضل على رقم قديم —
       الصفحة الرئيسية (/nahhas/) هي اللي بتحمّلها، فالبانر كان بيقول «البيانات من نسخة 0.36.303»
       والبرنامج 0.36.304. بقى الاتنين بيتكتبوا بنفس الرقم، والبناء بيتأكد قبل ما يخلص. */
    for (const df of [path.join(OUT, 'demo-data.js'), path.join(SRC, 'demo-data.js')]) {
      let ds = fs.readFileSync(df, 'utf8');
      ds = ds.replace(/window\.__NH_DEMO_VER\s*=\s*"[^"]*"/, 'window.__NH_DEMO_VER="' + _ver + '-demo"');
      /* 0.36.306: الرقم الداخلي في البيانات كان قاعد على 0.36.259-demo — بيستخدم كاحتياطي لو الغلاف
         مش موجود، فبقى بنفس رقم الغلاف عشان مفيش رقمين يتناقضوا جوه نفس الملف. */
      ds = ds.replace(/"ver"\s*:\s*"[^"]*-demo"/, '"ver":"' + _ver + '-demo"');
      fs.writeFileSync(df, ds);
    }
  }
  /* 0.36.372: بصمة محتوى البيانات — بانر «البيانات قديمة» يقارنها بدل رقم النسخة،
     فما يظهرش مع كل نشر والبيانات نفسها ما اتغيرتش. البصمة على المحتوى بعد حجب أرقام النسخ. */
  if (_ver) {
    const _gen = (txt) => { let h = 5381; for (let i = 0; i < txt.length; i++) h = ((h * 33) ^ txt.charCodeAt(i)) >>> 0; return h.toString(16).padStart(8, '0'); };
    for (const df of [path.join(OUT, 'demo-data.js'), path.join(SRC, 'demo-data.js')]) {
      let ds = fs.readFileSync(df, 'utf8');
      /* 0.36.420: خط الأساس الثابت يدخل في البصمة مرة واحدة — فالمتصفحات التي عندها بيانات
       مزحوزة من نسخة أقدم تستبدلها بخط الأساس الثابت، وبعدها البصمة ثابتة لا تتغير مع أي إصدار. */
    const base = DEMO_BASE_SALT + ds
        .replace(/window\.__NH_DEMO_VER\s*=\s*"[^"]*";?/g, '')
        .replace(/window\.__NH_DATA_GEN\s*=\s*"[^"]*";?/g, '')
        .replace(/0\.\d+\.\d+/g, 'V');
      const gen = _gen(base);
      if (/window\.__NH_DATA_GEN\s*=\s*"/.test(ds)) ds = ds.replace(/window\.__NH_DATA_GEN\s*=\s*"[^"]*"/, 'window.__NH_DATA_GEN="' + gen + '"');
      else ds = ds.replace(/(window\.__NH_DEMO_VER\s*=\s*"[^"]*";)/, '$1\nwindow.__NH_DATA_GEN="' + gen + '";');
      fs.writeFileSync(df, ds);
    }
    const _g = (fs.readFileSync(path.join(OUT, 'demo-data.js'), 'utf8').match(/window\.__NH_DATA_GEN\s*=\s*"([^"]*)"/) || [])[1] || '';
    if (!_g) { console.error('✖ بصمة بيانات الديمو لم تُكتب'); process.exit(1); }
    console.log('✔ بصمة بيانات الديمو: ' + _g);
  }
  /* مفاتيح التخزين بتتغير في كل ملفات JS (app.js و cloud.js) — مش app.js بس */
  let hits = 0;
  for (const f of fs.readdirSync(OUT)) {
    if (!f.endsWith('.js')) continue;
    hits += rewriteKeys(path.join(OUT, f));
  }
  const ver = (fs.readFileSync(path.join(SRC, 'version.json'), 'utf8').match(/"ver"\s*:\s*"([^"]+)"/) || [])[1] || '';
  /* تأكيد إن رقم حزمة البيانات = رقم البرنامج في النسختين — وإلا البناء يفشل */
  if (_ver) {
    for (const df of [path.join(OUT, 'demo-data.js'), path.join(SRC, 'demo-data.js')]) {
      const m = fs.readFileSync(df, 'utf8').match(/window\.__NH_DEMO_VER\s*=\s*"([^"]*)"/);
      const got = m ? m[1] : '';
      if (got !== _ver + '-demo') { console.error('✖ رقم حزمة البيانات مش مطابق: ' + df + ' = ' + got + ' والمطلوب ' + _ver + '-demo'); process.exit(1); }
      const inner = (fs.readFileSync(df, 'utf8').match(/"ver"\s*:\s*"([^"]*)"/) || [])[1] || '';
      if (inner !== _ver + '-demo') { console.error('✖ الرقم الداخلي للبيانات مش مطابق: ' + df + ' = ' + inner + ' والمطلوب ' + _ver + '-demo'); process.exit(1); }
    }
    const idx = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
    if (idx.indexOf('app.js?v=' + _ver) < 0) { console.error('✖ index.html مش مربوط بنسخة ' + _ver); process.exit(1); }
    console.log('✔ نسخة البيانات = نسخة البرنامج = ' + _ver + ' (الجذر والديمو)');
  }
  const seedFile = path.join(OUT, 'demo-seed.js');
  if (!fs.existsSync(seedFile)) console.error('✖ demo-seed.js مش موجود في نسخة المنتج');
  fs.writeFileSync(path.join(OUT, '.demo-build.json'),
    JSON.stringify({ built: new Date().toISOString(), ver, keys: hits }, null, 1) + '\n');
  const bytes = fs.readdirSync(OUT).length;
  console.log('✔ اتبنى الديمو في docs/nahhas/demo — نسخة ' + ver + ' · ' + hits + ' مفتاح تخزين اتغير · ' + bytes + ' عنصر في الجذر');
};

main();
