/* فحص صدق شاشة «التشغيل التلقائي» — 0.36.188f
   بيحاكي schtasks بمحرك وهمي على لينكس، ويتأكد إن الحالة «مفعّل» مش بتتقال غير لما
   المهمة تكون موجودة وبتشير لملف موجود وعندها Trigger. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require2 = createRequire(import.meta.url);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log((c ? '✔ ' : '✖ ') + m); };

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'svc188-'));
const STATE = path.join(TMP, 'state'); fs.mkdirSync(STATE, { recursive: true });
const BIN = path.join(TMP, 'bin'); fs.mkdirSync(BIN, { recursive: true });

/* schtasks وهمي: بيحفظ الـXML ويرجّعه، وبيقلد رسالة «مش موجود» */
fs.writeFileSync(path.join(BIN, 'schtasks'), `#!/bin/bash
S="${STATE}"
case "$*" in
  *"/Create"*) for a in "$@"; do case "$a" in *.xml) cp "$a" "$S/task.xml";; esac; done; exit 0 ;;
  *"/Delete"*) rm -f "$S/task.xml"; exit 0 ;;
  *"/XML"*) if [ -f "$S/task.xml" ]; then cat "$S/task.xml"; exit 0; else echo "ERROR: The system cannot find the file specified." >&2; exit 1; fi ;;
  *"/Query"*) if [ -f "$S/task.xml" ]; then printf 'TaskName: \\\\ElNahasServer\\nStatus:  Ready\\nNext Run Time: 12/18/2026 00:00:00\\n'; exit 0; else echo "ERROR: cannot find" >&2; exit 1; fi ;;
esac
exit 0
`, { mode: 0o755 });

process.env.PATH = BIN + ':' + process.env.PATH;
Object.defineProperty(process, 'platform', { value: 'win32', configurable: true });

const { makeService } = require2('/tmp/repo/server-nahhas/service.js');
const DATA = path.join(TMP, 'data'); fs.mkdirSync(DATA, { recursive: true });
const svc = makeService({ ROOT: TMP, DATA, log: m => { if (process.env.DBG) console.log('   [log] ' + m); } });

/* ١) مفيش مهمة خالص */
{
  const st = svc.status();
  ok(st.supported === true, '(١) مدعوم على ويندوز');
  ok(st.installed === false, '(١) مفيش مهمة → installed=false');
  ok(/مش موجودة/.test(st.reason || ''), '(١) السبب واضح: ' + st.reason);
}

/* ٢) مهمة بتشير لملف مش موجود (زي حالة محمد) */
{
  const xml = '<?xml version="1.0"?><Task><Triggers><BootTrigger/></Triggers>'
    + '<Actions><Exec><Command>C:\\ElNahas\\ElNahas-Server.exe</Command><Arguments>--no-open</Arguments></Exec></Actions></Task>';
  fs.writeFileSync(path.join(STATE, 'task.xml'), xml);
  const st = svc.status();
  ok(st.installed === false, '(٢) مسار مش موجود → installed=false');
  ok(/مش موجود/.test(st.reason || ''), '(٢) السبب بيقول المسار مش موجود: ' + st.reason);
}

/* ٣) مهمة سليمة (الأمر موجود + BootTrigger) */
{
  const realExe = path.join(TMP, 'ElNahas-Server.exe');
  fs.writeFileSync(realExe, 'x');
  const xml = '<?xml version="1.0"?><Task><Triggers><BootTrigger/></Triggers>'
    + '<Actions><Exec><Command>' + realExe + '</Command></Exec></Actions></Task>';
  fs.writeFileSync(path.join(STATE, 'task.xml'), xml);
  const st = svc.status();
  ok(st.installed === true, '(٣) مهمة سليمة → installed=true');
  ok(st.command === realExe, '(٣) الأمر اللي اتقرا: ' + st.command);
}

/* ٤) مهمة من غير Trigger */
{
  const realExe = path.join(TMP, 'ElNahas-Server.exe');
  fs.writeFileSync(path.join(STATE, 'task.xml'), '<?xml version="1.0"?><Task><Actions><Exec><Command>' + realExe + '</Command></Exec></Actions></Task>');
  const st = svc.status();
  ok(st.installed === false, '(٤) مهمة مفيهاش تشغيل مع بداية الجهاز → installed=false');
  ok(/بداية الجهاز/.test(st.reason || ''), '(٤) السبب: ' + st.reason);
}

/* ٥) install بيكتب مهمة سليمة، وبعدها الحالة installed=true */
{
  fs.rmSync(path.join(STATE, 'task.xml'), { force: true });
  const st = svc.install(8080);
  ok(st && st.installed === true, '(٥) بعد install الحالة installed=true (متحققة)');
  const xml = fs.readFileSync(path.join(STATE, 'task.xml'), 'utf8').replace(/\u0000/g, '');
  ok(/<Command>/.test(xml) && /<LogonTrigger/.test(xml), '(٥) المهمة فيها Command وLogonTrigger (بحساب المستخدم)');
  ok(!/S-1-5-18/.test(xml), '(٥) مش SYSTEM — عشان DPAPI يفضل متسق');
  ok(!/server\.js/.test(xml) || /node/.test(xml), '(٥) الأمر مش بيعتمد على server.js من غير محرك');
}

console.log('\n===== صدق حالة التشغيل التلقائي 0.36.188f: ' + (fails ? fails + ' فشل' : 'كله نجح') + ' =====');
process.exit(fails ? 1 : 0);
