/* اختبار تبديل الـEXE (self-update) — 0.36.188
   بيتأكد إن: الملف الجديد بيتحط مكان القديم، القديم بيتشال، public/ القديمة بتتحرك جانبًا،
   package.json القديم بيتحرك، والنتيجة بتتكتب في data/update/last-result.json.
   ولو الملف الجديد ناقص: مفيش أي تغيير والنتيجة ok:false. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const SELF = '/tmp/repo/server-nahhas/selfupdate.js';
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log((c ? '✔ ' : '✖ ') + m); };

function mk() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'selfupd-'));
  fs.writeFileSync(path.join(d, 'ElNahas-Server'), 'OLD-BINARY');
  fs.writeFileSync(path.join(d, 'new-setup.exe'), 'NEW-BINARY');
  fs.mkdirSync(path.join(d, 'public'));
  fs.writeFileSync(path.join(d, 'public', 'index.html'), 'old');
  fs.writeFileSync(path.join(d, 'package.json'), '{"version":"0.36.188"}');
  return d;
}
import { createRequire } from 'node:module';
const require2 = createRequire(import.meta.url);
const self = require2(SELF);

async function run(dir, newExe) {
  process.env.NH_NO_SPAWN = '1';
  process.env.NH_SELF_DIR = dir;
  process.env.NH_SELF_EXE = path.join(dir, 'ElNahas-Server');
  const code = await self.run(['--apply-exe', '0', newExe, '8099', path.join(dir, 'apply.log'), '0.36.188', '0.36.189']);
  return { status: code };
}

/* ---------- ١) الحالة الناجحة ---------- */
{
  const d = mk();
  const r = await run(d, path.join(d, 'new-setup.exe'));
  ok(r.status === 0, '(١) العملية خلصت بنجاح (exit ' + r.status + ')');
  ok(fs.readFileSync(path.join(d, 'ElNahas-Server'), 'utf8') === 'NEW-BINARY', '(١) الملف الجديد بقى مكان القديم');
  ok(!fs.existsSync(path.join(d, 'new-setup.exe')), '(١) ملف التحديث المؤقت اتشال');
  ok(!fs.existsSync(path.join(d, 'public')), '(١) public/ القديمة اتحركت جانبًا');
  ok(fs.readdirSync(d).some(f => /^public\.old-/.test(f)), '(١) لقيت نسخة public.old-*');
  ok(!fs.existsSync(path.join(d, 'package.json')), '(١) package.json القديم اتحرك (مش هيحجب رقم النسخة الجديد)');
  ok(fs.readdirSync(d).some(f => /^package\.old-.*\.json$/.test(f)), '(١) لقيت package.old-*.json');
  ok(!fs.readdirSync(d).some(f => /^\.update-old-/.test(f)), '(١) مفيش ملف قديم متسايب');
  let res = null;
  try { res = JSON.parse(fs.readFileSync(path.join(d, 'data', 'update', 'last-result.json'), 'utf8')); } catch (_) {}
  ok(res && res.ok === true && res.mode === 'exe' && res.to === '0.36.189', '(١) last-result.json = ok/mode=exe/to=0.36.189');
  const log = fs.readFileSync(path.join(d, 'apply.log'), 'utf8');
  ok(/old exe renamed/.test(log) && /new exe in place/.test(log), '(١) السجل فيه خطوات التبديل');
}

/* ---------- ٢) الملف الجديد ناقص ---------- */
{
  const d = mk();
  const r = await run(d, path.join(d, 'missing.exe'));
  ok(r.status === 1, '(٢) العملية رجعت فشل (exit ' + r.status + ')');
  ok(fs.readFileSync(path.join(d, 'ElNahas-Server'), 'utf8') === 'OLD-BINARY', '(٢) الملف القديم زي ما هو — مفيش تغيير');
  ok(fs.existsSync(path.join(d, 'public', 'index.html')), '(٢) public/ القديمة في مكانها');
  let res = null;
  try { res = JSON.parse(fs.readFileSync(path.join(d, 'data', 'update', 'last-result.json'), 'utf8')); } catch (_) {}
  ok(res && res.ok === false, '(٢) last-result.json = ok:false');
}

/* ---------- ٣) البصمة: الملف الجديد بيتبدل كامل (مش جزء) ---------- */
{
  const d = mk();
  const big = Buffer.alloc(300 * 1024, 7);
  fs.writeFileSync(path.join(d, 'new-setup.exe'), big);
  await run(d, path.join(d, 'new-setup.exe'));
  const got = fs.statSync(path.join(d, 'ElNahas-Server')).size;
  ok(got === big.length, '(٣) الحجم بعد التبديل = ' + got + ' (المطلوب ' + big.length + ')');
}

console.log('\n===== تبديل الـEXE 0.36.188: ' + (fails ? fails + ' فشل' : 'كله نجح') + ' =====');
process.exit(fails ? 1 : 0);
