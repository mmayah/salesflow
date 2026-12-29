/* 0.36.400: فحص «النسخة الظاهرة = الإصدار المنشور»
   رقم النسخة في الفوتر لازم يطلع من نفس مصدر رقم الإصدار، في كل بناء:
   الويب · الديمو · السيرفر · ونسخة البيانات. أي اختلاف = فشل. */
import fs from 'node:fs';

const read = p => fs.readFileSync(p, 'utf8');
const verOf = f => { try { return JSON.parse(read(f)).version || JSON.parse(read(f)).ver || ''; } catch (e) { return ''; } };
const appVer = f => { try { const m = read(f).match(/APP_VER\s*=\s*(?:\(function\(\)\{[^]*?return String\(window\.__NH_VER\|\|''\)\|\|'([0-9.]+)'\}|'([0-9.]+)')/); return m ? (m[1] || m[2]) : ''; } catch (e) { return ''; } };
const pageVer = f => { try { const m = read(f).match(/var V='([0-9.]+)'/); return m ? m[1] : ''; } catch (e) { return ''; } };
const pkgVer = f => { try { return JSON.parse(read(f)).version || ''; } catch (e) { return ''; } };

const checks = [
  ['docs/nahhas/version.json', verOf('docs/nahhas/version.json')],
  ['docs/nahhas/index.html (رقم الصفحة)', pageVer('docs/nahhas/index.html')],
  ['docs/nahhas/index.html (المحقون في app.js)', (read('docs/nahhas/index.html').match(/window\.__NH_VER=V/) ? pageVer('docs/nahhas/index.html') : '')],
  ['docs/nahhas/app.js (احتياطي APP_VER)', appVer('docs/nahhas/app.js')],
  ['server-nahhas/public/app.js (المبني)', appVer('server-nahhas/public/app.js')],
  ['server-nahhas/package.json', pkgVer('server-nahhas/package.json')],
  ['docs/nahhas/demo/version.json', verOf('docs/nahhas/demo/version.json')],
  ['docs/nahhas/demo/index.html', pageVer('docs/nahhas/demo/index.html')],
];

let bad = 0;
const want = checks[0][1];
for (const [name, v] of checks) {
  const ok = !!v && v === want;
  if (!ok) bad++;
  console.log((ok ? '✔' : '✘') + ' ' + name + ' = ' + (v || '(فاضي)'));
}
console.log(bad ? '✘ النسخة الظاهرة لا تساوي الإصدار المنشور — ' + bad + ' اختلاف' : '✔ النسخة الظاهرة = الإصدار المنشور = ' + want);
process.exit(bad ? 1 : 0);
