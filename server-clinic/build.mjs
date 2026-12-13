/* build.mjs — يبني نسخة السيرفر من البرنامج اللي في docs/clinic.
   التشغيل:  node build.mjs            (يبني public/)
             node build.mjs --zip      (يبني ويعمل ملف التوزيع في dist/)
             node build.mjs --zip --full   (ومعاه المحرك node.7z عشان يشتغل من غير إنترنت)
   مصدر البرنامج واحد: docs/clinic. الملفات المولّدة في public/ متولّدة، متعدلهاش بإيدك. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.env.CLINIC_SRC || path.join(HERE, '..', 'docs', 'clinic');
const OUT = path.join(HERE, 'public');
const PKG = JSON.parse(fs.readFileSync(path.join(HERE, 'package.json'), 'utf8'));
const VER = PKG.version;
const die = m => { console.error('✖ ' + m); process.exit(1); };
const SHARED = process.env.SHARED_UPDATE || path.join(HERE, '..', 'shared', 'server-update');
const SHARED_FILES = ['updater.js', 'apply-update.js', 'rollback.js', 'rollback-now.js'];

/* ---------- ملفات التحديث المشتركة (نفسها مع المستشفى) ---------- */
if (!fs.existsSync(SHARED)) die('مجلد الملفات المشتركة مش موجود: ' + SHARED);
for (const f of SHARED_FILES) {
  const src = path.join(SHARED, f);
  if (!fs.existsSync(src)) die('ناقص في المشترك: ' + f);
  fs.copyFileSync(src, path.join(HERE, f));
}
console.log('✔ ملفات التحديث المشتركة اتزامنت (' + SHARED_FILES.length + ' ملف)');
const read = p => fs.readFileSync(p, 'utf8');

/* ---------- نسخ ملفات الواجهة ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const f of ['index.html', 'manifest.json', 'sw.js', 'icon.svg', 'icon-192.png', 'icon-512.png']) {
  const p = path.join(SRC, f);
  if (!fs.existsSync(p)) die('ناقص في البرنامج: ' + f);
  fs.copyFileSync(p, path.join(OUT, f));
}
for (const f of ['join.html', 'qrcode.js']) {
  const p = path.join(HERE, 'public-src', f);
  if (fs.existsSync(p)) fs.copyFileSync(p, path.join(OUT, f));
}
fs.writeFileSync(path.join(OUT, 'version.json'), JSON.stringify({ ver: VER, at: new Date().toISOString() }), 'utf8');

/* ---------- فحص ---------- */
const html = read(path.join(OUT, 'index.html'));
const checks = [
  ['الواجهة فيها مزامنة السيرفر (api/health)', html.includes('api/health')],
  ['الواجهة فيها صفحة الانضمام', fs.existsSync(path.join(OUT, 'join.html'))],
  ['الواجهة فيها manifest (PWA)', fs.existsSync(path.join(OUT, 'manifest.json'))],
  ['الواجهة فيها service worker', html.includes("serviceWorker.register")],
  ['البرنامج فيه كل الشاشات', ['modules/clinic/visit.js', 'modules/clinic/queue.js', 'modules/clinic/patients.js'].every(m => html.includes(m))],
  ['server.js بيفتح SQLite', read(path.join(HERE, 'server.js')).includes("require('node:sqlite')")],
  ['server.js فيه نسخ احتياطي', read(path.join(HERE, 'server.js')).includes('function backup(')],
  ['product.json موجود', fs.existsSync(path.join(HERE, 'product.json'))]
];
let bad = 0;
for (const [n, ok] of checks) { console.log((ok ? '✔ ' : '✖ ') + n); if (!ok) bad++; }
if (bad) die('الفحص فشل');

/* ---------- التوزيع ---------- */
if (process.argv.includes('--zip')) {
  const full = process.argv.includes('--full');
  const dist = path.join(HERE, 'dist');
  const stage = path.join(dist, 'Clinic-Server');
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(stage, { recursive: true });
  const files = ['server.js', 'updater.js', 'apply-update.js', 'rollback.js', 'rollback-now.js',
    'product.json', 'package.json', 'start.cmd', 'rollback.cmd', 'README-AR.txt'];
  for (const f of files) {
    if (!fs.existsSync(path.join(HERE, f))) continue;
    let t = fs.readFileSync(path.join(HERE, f), 'utf8').replace(/\r\n/g, '\n');
    if (f.endsWith('.cmd')) t = t.replace(/\n/g, '\r\n');
    else if (f.endsWith('.txt')) t = '\ufeff' + t.replace(/\n/g, '\r\n');
    else t = t.replace(/\n/g, '\r\n');
    fs.writeFileSync(path.join(stage, f), t, 'utf8');
  }
  fs.cpSync(OUT, path.join(stage, 'public'), { recursive: true });
  /* الكود المصدري عشان أي تعديل جاي يتبني من جديد */
  fs.mkdirSync(path.join(stage, 'source'), { recursive: true });
  fs.copyFileSync(path.join(HERE, 'build.mjs'), path.join(stage, 'source', 'build.mjs'));
  for (const f of ['server.js', 'updater.js', 'apply-update.js', 'rollback.js', 'rollback-now.js', 'product.json']) {
    if (fs.existsSync(path.join(HERE, f))) fs.copyFileSync(path.join(HERE, f), path.join(stage, 'source', f));
  }
  if (full) {
    /* المحرك: جنب build.mjs، أو في مشروع سيرفر المستشفى (نفس الملف) */
    const pick = f => [path.join(HERE, f), path.join(HERE, '..', 'server-nahhas', f)].find(x => fs.existsSync(x));
    const node7z = pick('node.7z'), z7r = pick('7zr.exe');
    if (!node7z || !z7r) die('النسخة الكاملة محتاجة node.7z و 7zr.exe');
    fs.copyFileSync(node7z, path.join(stage, 'node.7z'));
    fs.copyFileSync(z7r, path.join(stage, '7zr.exe'));
  }
  const zipName = 'Clinic-Server-' + VER + (full ? '-full' : '') + '.zip';
  try {
    execFileSync('zip', ['-r', '-q', path.join(dist, zipName), 'Clinic-Server'], { cwd: dist });
    const sz = (fs.statSync(path.join(dist, zipName)).size / 1048576).toFixed(2);
    console.log('✔ ' + path.join(dist, zipName) + '  (' + sz + ' MB)');
  } catch (e) {
    console.log('ℹ مفيش zip هنا — ارفع الفولدر ' + stage);
  }
}
console.log('✔ اتبنت نسخة السيرفر ' + VER + ' في ' + OUT);
