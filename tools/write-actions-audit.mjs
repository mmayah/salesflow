#!/usr/bin/env node
/* 0.36.253: فحص «أزرار بتكتب من غير تأكيد»
   بيدوّر على كل دالة في app.js بتضيف سجل جديد لمجموعة بيانات (invoices/orders/charges/pays/prepays/subs/dispenses/...)
   ويصنّفها: نموذج (فورم) · تأكيد صريح · ولا حاجة (خطر).
   الاستخدام: node tools/one-click-audit.mjs [--json]   |   exit code = عدد المواضع من غير تأكيد ولا نموذج */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'docs/nahhas/app.js'), 'utf8');
const lines = src.split('\n');

const COLLS = ['invoices', 'orders', 'charges', 'pays', 'prepays', 'subs', 'memberships', 'dispenses', 'disp', 'claims', 'appts', 'refunds', 'expenses', 'returns', 'moves', 'po'];
const PUSH = new RegExp('\\.(' + COLLS.join('|') + ')\\.push\\(', 'g');
const CONFIRM = /SA\(\)\.fire|swal\(|nhConfirm\(|confirm\(|prompt2\(|openForm|inv-new|go\('inv-new'\)|showConfirm/;
const FORM = /(save|submit|form|saveNew|invSave|addNew)/i;

/* كل تعريف دالة top-level أو window.X= */
const defs = [];
const re = /^(?:window\.([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function)?\s*\(?|function\s+([A-Za-z_$][\w$]*)\s*\()/;
for (let i = 0; i < lines.length; i++) {
  const m = re.exec(lines[i]);
  if (!m) continue;
  const name = m[1] || m[2];
  if (!name) continue;
  /* جسم الدالة: من السطر ده لحد أول سطر يبدأ بـ } في العمود صفر (تعريف top-level) */
  let end = i + 1;
  let depth = 0, started = false;
  for (let j = i; j < lines.length && j < i + 400; j++) {
    for (const ch of lines[j]) { if (ch === '{') { depth++; started = true; } else if (ch === '}') depth--; }
    if (started && depth <= 0) { end = j; break; }
    end = j;
  }
  defs.push({ name, start: i + 1, end: end + 1, body: lines.slice(i, end + 1).join('\n') });
}

const rows = [];
for (const d of defs) {
  const body = d.body;
  const hits = [...body.matchAll(PUSH)];
  if (!hits.length) continue;
  const colls = [...new Set(hits.map((h) => h[1]))];
  const hasConfirm = CONFIRM.test(body);
  const isForm = FORM.test(d.name);
  const lineOf = d.start + (body.slice(0, hits[0].index).split('\n').length - 1);
  rows.push({
    fn: d.name, line: lineOf, colls,
    kind: isForm ? 'نموذج' : (hasConfirm ? 'تأكيد' : 'بلا تأكيد'),
    ok: isForm || hasConfirm
  });
}

/* أزرار inline في onclick بتعمل push مباشرة (سطر واحد) — أخطر حالة */
const inline = [];
for (let i = 0; i < lines.length; i++) {
  const l = lines[i];
  const m = l.match(/onclick=\\?["']([^"']{0,400})\\?["']/);
  if (!m) continue;
  if (PUSH.test(m[1])) { inline.push({ line: i + 1, code: m[1].slice(0, 90) }); }
  PUSH.lastIndex = 0;
}

/* مين منهم مربوط بزر فعليًا (onclick) ومين دالة داخلية بينادي عليها فورم؟
   الشرط الحقيقي: «كل زر بيكتب حالة لازم يمر بنموذج أو تأكيد». الدالة الداخلية مش زر. */
const onclickNames = new Set();
for (const m of src.matchAll(/onclick=\\?["']([^"']{0,300})/g)) {
  for (const c of m[1].matchAll(/([A-Za-z_$][\w$]*)\s*\(/g)) onclickNames.add(c[1]);
}
const byName = new Map(rows.map((r) => [r.fn, r]));
for (const r of rows) {
  r.exposed = onclickNames.has(r.fn);
  if (!r.ok && r.exposed) {
    /* لو الدالة بتستدعي دالة تانية فيها نموذج/تأكيد، تعتبر محمية */
    const callees = [...new Set([...String(defs.find((d) => d.name === r.fn).body).matchAll(/\b([A-Za-z_$][\w$]*)\s*\(/g)].map((x) => x[1]))]
      .filter((n) => n !== r.fn && byName.has(n));
    r.viaCallee = callees.find((n) => byName.get(n).ok) || '';
    if (r.viaCallee) { r.ok = true; r.kind = 'تأكيد عبر ' + r.viaCallee; }
  }
  if (!r.exposed) r.kind = r.kind === 'بلا تأكيد' ? 'داخلي' : r.kind;
}
const bad = rows.filter((r) => !r.ok && r.exposed);
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ sites: rows.length, unconfirmed: bad.length, inlineButtons: inline.length, rows, inline }, null, 1));
} else {
  console.log('فحص أزرار الكتابة: ' + rows.length + ' موضع · مربوطة بزر: ' + rows.filter((r) => r.exposed).length + ' · أزرار من غير تأكيد ولا نموذج: ' + bad.length + ' · inline بتكتب مباشرة: ' + inline.length);
  console.log('الدالة'.padEnd(26) + 'سطر'.padEnd(8) + 'بيكتب في'.padEnd(20) + 'زر؟'.padEnd(6) + 'الحماية');
  for (const r of rows.sort((a, b) => a.line - b.line)) {
    console.log(String(r.fn).padEnd(26) + String(r.line).padEnd(8) + r.colls.join(',').padEnd(20) + (r.exposed ? 'نعم' : '—').padEnd(6) + r.kind);
  }
  if (inline.length) inline.forEach((x) => console.log('  ⚠ onclick سطر ' + x.line + ': ' + x.code));
}
process.exit(bad.length + inline.length);
