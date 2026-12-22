#!/usr/bin/env node
/* عدّاد النص العامي — يفحص واجهة النظام ويقول كام نص عامي فاضل، في أنهي شاشة، وأنهي ملف وسطر.
   الاستخدام:
     node tools/arabic-audit.mjs            تقرير فقط
     node tools/arabic-audit.mjs --fix      يصلّح الكلمات الآمنة تلقائيًا (بحدود كلمة عربية)
     node tools/arabic-audit.mjs --json     تقرير JSON
*/
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const FILES = ['docs/nahhas/app.js', 'docs/nahhas/index.html'];

/* كلمات عامية مصرية → فصحى. القيم null = محتاجة إعادة صياغة يدوية (مش بتتصلح آليًا). */
const MAP = {
  'اللي': 'التي', 'ده': 'هذا', 'دي': 'هذه', 'دول': 'هؤلاء', 'لسه': 'لم يزل', 'بقى': 'أصبح',
  'مفيش': 'لا يوجد', 'كده': 'كذلك', 'دلوقتي': 'الآن', 'النهاردة': 'اليوم', 'بكرة': 'غدًا',
  'حاجة': 'شيء', 'بتاع': 'الخاص بـ', 'دوس': 'اضغط', 'عشان': 'لأن', 'ليه': 'لماذا', 'فين': 'أين',
  'كام': 'كم', 'مستني': 'في الانتظار', 'مستنيين': 'في الانتظار', 'مستنية': 'معلّقة', 'جاي': 'قادم',
  'برضه': 'أيضًا', 'طيب': 'حسنًا', 'خلاص': 'انتهى', 'كمان': 'أيضًا', 'ازاي': 'كيف', 'أهو': 'ها هو',
  'مش متحفظ': 'غير محفوظ', 'مش مشفّر': 'غير مشفّر', 'مش شغال': 'لا يعمل', 'مش موجود': 'غير موجود',
  'مش مسموح': 'غير مسموح', 'مش داخل': 'غير مشمول', 'مش داخلة': 'غير مشمولة', 'مش منطقي': 'غير منطقي',
  'مش قادر': 'لا أستطيع', 'مش عارف': 'لا أعرف', 'مش كافي': 'غير كافٍ', 'مش كفاية': 'غير كافٍ',
  'مش متوصل': 'غير متصل', 'مش مفيد': 'غير مفيد', 'مش ساري': 'غير ساري', 'مش معروف': 'غير معروف',
  'منشان': 'لأجل', 'إيه': 'ما', 'زي': 'مثل', 'مش': null, 'محتاج': null, 'عايز': null, 'بتتحفظ': null,
  'بيحصل': null, 'بيعمل': null, 'بتعمل': null, 'هيعمل': null
};
const TOKENS = Object.keys(MAP).sort((a, b) => b.length - a.length);
const AR = '\\u0621-\\u064A\\u0640';
const reFor = (t) => new RegExp('(?<![' + AR + '])' + t + '(?![' + AR + '])', 'g');
const FIXABLE = TOKENS.filter((t) => MAP[t]);

const args = new Set(process.argv.slice(2));
const doFix = args.has('--fix');
const asJson = args.has('--json');

const screenOf = (line, prevScreens) => prevScreens || '—';

function scan(file) {
  const abs = path.join(ROOT, file);
  const lines = fs.readFileSync(abs, 'utf8').split('\n');
  const hits = [];
  let fn = '(خارج الدوال)';
  const out = [];
  lines.forEach((line, i) => {
    const mFn = /function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(line);
    if (mFn) fn = mFn[1];
    const mRoute = /route\s*===?\s*'([^']+)'/.exec(line);
    if (mRoute) fn = fn + ' / ' + mRoute[1];
    let newLine = line;
    let touched = false;
    const isCompare = /===|!==|\bcase\s|\.indexOf\(/.test(line);
    for (const t of TOKENS) {
      const re = reFor(t);
      const count = (line.match(re) || []).length;
      if (!count) continue;
      const pos = line.search(re);
      const openC = line.lastIndexOf('/*', pos);
      const closeC = line.lastIndexOf('*/', pos);
      const isComment = /^\s*(\/\*|\*|\/\/)/.test(line) || (openC >= 0 && openC > closeC);
      hits.push({ file, line: i + 1, screen: screenOf(line, fn), token: t, comment: isComment, text: line.trim().slice(0, 120) });
      if (doFix && FIXABLE.includes(t) && !isCompare) {
        newLine = newLine.replace(re, MAP[t]);
        touched = true;
      }
    }
    out.push(touched ? newLine : line);
  });
  return { hits, out };
}

let all = [];
const results = [];
for (const f of FILES) {
  const { hits, out } = scan(f);
  all = all.concat(hits);
  if (doFix) {
    const abs = path.join(ROOT, f);
    const before = fs.readFileSync(abs, 'utf8');
    const after = out.join('\n');
    if (after !== before) fs.writeFileSync(abs, after);
    results.push({ file: f, fixed: after !== before });
  }
}

if (doFix) {
  const after = [];
  for (const f of FILES) {
    const { hits } = scan(f);
    after.push(...hits);
  }
  if (asJson) {
    console.log(JSON.stringify({ fixed: results, before: all.length, after: after.length, remaining: after }, null, 1));
  } else {
    console.log('اتصلح: ' + results.filter((r) => r.fixed).map((r) => r.file).join(' · '));
    console.log('قبل: ' + all.length + ' موضع · بعد: ' + after.length + ' موضع');
    const byTok = {};
    after.forEach((h) => { byTok[h.token] = (byTok[h.token] || 0) + 1; });
    console.log('المتبقي بالكلمة: ' + Object.entries(byTok).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(' · '));
    const byScreen = {};
    after.forEach((h) => { const k = h.screen.split(' / ')[0]; byScreen[k] = (byScreen[k] || 0) + 1; });
    console.log('المتبقي بالشاشة: ' + Object.entries(byScreen).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => k + ' ' + v).join(' · '));
  }
  process.exit(0);
}

const vis = all.filter((h) => !h.comment);
const byTok = {};
vis.forEach((h) => { byTok[h.token] = (byTok[h.token] || 0) + 1; });
const byScreen = {};
vis.forEach((h) => { const k = h.screen.split(' / ')[0]; byScreen[k] = (byScreen[k] || 0) + 1; });
const byFile = {};
vis.forEach((h) => { byFile[h.file] = (byFile[h.file] || 0) + 1; });

if (asJson) {
  console.log(JSON.stringify({ total_visible: vis.length, total_all: all.length, byFile, byToken: byTok, byScreen, hits: vis }, null, 1));
} else {
  console.log('نص عامي ظاهر للمستخدم: ' + vis.length + ' موضع (وفي ' + (all.length - vis.length) + ' كمان في تعليقات الكود)');
  console.log('بالملف: ' + Object.entries(byFile).map(([k, v]) => k + ' = ' + v).join(' · '));
  console.log('بالكلمة: ' + Object.entries(byTok).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(' · '));
  console.log('أكتر 15 شاشة: ' + Object.entries(byScreen).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => k + ' ' + v).join(' · '));
  console.log('\nأول 40 موضع (ملف:سطر — الشاشة — النص):');
  vis.slice(0, 40).forEach((h) => console.log('  ' + h.file + ':' + h.line + ' — ' + h.screen + ' — ' + h.text));
}
