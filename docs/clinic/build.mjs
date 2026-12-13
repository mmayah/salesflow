import fs from 'fs';
const dir = '/downloads/clinic';
let html = fs.readFileSync(dir + '/index.html', 'utf8');

const read = f => fs.readFileSync(dir + '/' + f, 'utf8');

/* ملفات الجافاسكريبت بالترتيب (كور ← وحدات ← بيانات ← التطبيق) */
const SCRIPTS = [
  'core/registry.js',
  'core/store.js',
  'modules/clinic/index.js',
  'modules/clinic/reports.js',
  'drugs-data.js',
  'app.js'
];

/* استبدال كل <script src="..."> بملف واحد مضمّن */
const bundle = SCRIPTS.map(f => '/* ===== ' + f + ' ===== */\n' + read(f)).join('\n\n');
html = html.replace(/<script src="[^"]+"><\/script>\s*/g, '');
html = html.replace('</body>', '<script>\n' + bundle + '\n</script>\n</body>');

/* CSS مضمّن */
const fonts = read('fonts.css');
const css = read('app.css');
html = html.replace('<link rel="stylesheet" href="fonts.css">', '<style id="fonts">' + fonts + '</style>');
html = html.replace('<link rel="stylesheet" href="app.css">', '<style>\n' + css + '\n</style>');

fs.mkdirSync(dir + '/build', { recursive: true });
fs.writeFileSync(dir + '/build/index.html', html);

/* نسخة السيرفر المحلي */
const srvPub = dir + '/server/public';
fs.mkdirSync(srvPub, { recursive: true });
fs.writeFileSync(srvPub + '/index.html', html);
['manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'sw.js'].forEach(f => {
  try { fs.copyFileSync(dir + '/' + f, srvPub + '/' + f); } catch (e) { }
});

console.log('built', (html.length / 1024).toFixed(1) + ' KB — scripts:', SCRIPTS.length);
