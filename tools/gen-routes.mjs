/* يولّد قائمة المسارات المعروفة من الكود نفسه ويكتبها بين علامتي ROUTES في docs/nahhas/app.js */
import fs from 'node:fs';
const P = '/home/sandbox/sf/docs/nahhas/app.js';
const s = fs.readFileSync(P, 'utf8');
const set = new Set();
for (const m of s.matchAll(/route\s*===\s*'([A-Za-z0-9_-]+)'/g)) set.add(m[1]);
for (const m of s.matchAll(/route\s*===\s*"([A-Za-z0-9_-]+)"/g)) set.add(m[1]);
for (const m of s.matchAll(/go\(\s*'([A-Za-z0-9_-]+)'/g)) set.add(m[1]);
for (const m of s.matchAll(/^\['([A-Za-z0-9_-]+)','/gm)) set.add(m[1]);
for (const m of s.matchAll(/case\s+'([A-Za-z0-9_-]+)'\s*:/g)) set.add(m[1]);
const list = [...set].filter(x => x && !/^\d+$/.test(x)).sort();
const body = 'const KNOWN_ROUTES={' + list.map(x => JSON.stringify(x) + ':1').join(',') + '};';
const re = /\/\*ROUTES:BEGIN\*\/[\s\S]*?\/\*ROUTES:END\*\//;
if (!re.test(s)) { console.error('علامات ROUTES مش موجودة'); process.exit(1); }
const out = s.replace(re, '/*ROUTES:BEGIN*/\n' + body + '\n/*ROUTES:END*/');
fs.writeFileSync(P, out);
console.log('مسارات معروفة: ' + list.length);
