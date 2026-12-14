/* ============================================================
   بناء نسخة الويب: بيجمّع src/ + core/ + modules/ في index.html واحد
   التشغيل:  node build.mjs
   الناتج:   build/index.html  +  server/public/index.html
   ============================================================ */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, 'src');
const read = f => fs.readFileSync(path.join(here, f), 'utf8');
const readSrc = f => fs.readFileSync(path.join(src, f), 'utf8');

/* ترتيب الملفات: كور ← وحدات ← بيانات ← التطبيق */
const SCRIPTS = [
  'core/registry.js',
  'core/store.js',
  'modules/clinic/index.js',
  'modules/clinic/reports.js',
  'modules/clinic/drugs.js',
  'modules/clinic/patients.js',
  'modules/clinic/queue.js',
  'modules/clinic/booking.js',
  'modules/clinic/visit.js',
  'modules/clinic/settings.js',
  'templates-data.js',
  'drugs-data.js'
];

let html = readSrc('index.html');
const bundle = SCRIPTS.map(f => '/* ===== ' + f + ' ===== */\n' + read(f)).concat(['/* ===== app.js ===== */\n' + readSrc('app.js')]).join('\n\n');

html = html.replace(/<script src="[^"]+"><\/script>\s*/g, '');
html = html.replace('</body>', '<script>\n' + bundle + '\n</script>\n</body>');
html = html.replace('<link rel="stylesheet" href="fonts.css">', '<style id="fonts">' + readSrc('fonts.css') + '</style>');
html = html.replace('<link rel="stylesheet" href="app.css">', '<style>\n' + readSrc('app.css') + '\n</style>');

fs.mkdirSync(path.join(here, 'build'), { recursive: true });
fs.writeFileSync(path.join(here, 'build/index.html'), html);
fs.writeFileSync(path.join(here, 'server/public/index.html'), html);
['manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'sw.js'].forEach(f => {
  try { fs.copyFileSync(path.join(here, f), path.join(here, 'build', f)); fs.copyFileSync(path.join(here, f), path.join(here, 'server/public', f)); } catch (e) { }
});
console.log('built', (html.length / 1024).toFixed(1) + ' KB — scripts:', SCRIPTS.length + 1);
