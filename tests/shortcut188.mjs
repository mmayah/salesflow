/* فحص الاختصارات والتشغيل — 0.36.188h
   (١) ملف الاختصارات VBScript: كل مسار بين علامات تنصيص سليمة، والتنصيص الداخلي مضاعف.
   (٢) الملف بيتكتب UTF-16LE والمسار العربي بيرجع زي ما هو (ده اللي كان بيتحول لـ????).
   (٣) التشغيل: مسار فيه مسافات + شرطة + عربي، والأرجومنتس توصل سليمة.
   (٤) مفيش cmd/start في كود التثبيت. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require2 = createRequire(import.meta.url);
const SRC = fs.readFileSync('/tmp/repo/server-nahhas/setup.js', 'utf8');
const { shortcutVbs, launchDetached } = require2('/tmp/repo/server-nahhas/setup.js');

let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log((c ? '✔ ' : '✖ ') + m); };

/* مسارات قاسية: مسافات + شرطات + عربي + علامة تنصيص */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'sh188-'));
const hardDir = path.join(TMP, 'Program Files', 'El-Nahas Server', 'مستشفى النحاس');
fs.mkdirSync(hardDir, { recursive: true });
const exe = path.join(hardDir, 'El-Nahas-Server.exe');
const desk = path.join(TMP, 'Desktop', 'ElNahas Hospital.lnk');
const smLnk = path.join(TMP, 'Start Menu', 'ElNahas', 'ElNahas Hospital.lnk');
const smSrv = path.join(TMP, 'Start Menu', 'ElNahas', 'ElNahas Server.lnk');
const icon = path.join(hardDir, 'icon.ico');

const vbs = shortcutVbs([
  { lnk: desk, target: exe, workDir: hardDir, args: '', icon },
  { lnk: smLnk, target: exe, workDir: hardDir, args: '', icon },
  { lnk: smSrv, target: exe, workDir: hardDir, args: '--no-open --service', icon }
]);

/* (١) سلامة التنصيص */
const mkLines = vbs.split('\r\n').filter(l => l.startsWith('Mk '));
ok(mkLines.length === 3, '(١) فيه ٣ أوامر Mk');
ok(mkLines.every(l => (l.match(/"/g) || []).length % 2 === 0), '(١) علامات التنصيص متوازنة في كل سطر');
ok(mkLines.every(l => l.includes('"' + exe + '"')), '(١) مسار الـEXE كامل بين علامات تنصيص');
ok(mkLines[0].includes('"' + desk + '"'), '(١) مسار اختصار الديسكتوب كامل');
ok(mkLines[2].includes('"--no-open --service"'), '(١) الأرجومنتس بين علامات تنصيص');
ok(!/\bcmd\b|(^|\s)start\s/i.test(mkLines.join('\n')), '(١) مفيش cmd/start في ملف الاختصارات');

/* (٢) الترميز UTF-16LE */
const vbsFile = path.join(TMP, 'mk.vbs');
fs.writeFileSync(vbsFile, '\ufeff' + vbs, 'utf16le');
const raw = fs.readFileSync(vbsFile);
ok(raw[0] === 0xFF && raw[1] === 0xFE, '(٢) الملف بيبدأ بـBOM UTF-16LE (FF FE)');
const back = fs.readFileSync(vbsFile, 'utf16le');
ok(back.includes('مستشفى النحاس'), '(٢) المسار العربي بيرجع زي ما هو (مش ????');
ok(back.includes('El-Nahas Server'), '(٢) الاسم الإنجليزي اللي فيه مسافة سليم');

/* (٣) التشغيل بمسار صعب */
fs.writeFileSync(exe, '#!/bin/bash\nprintf "%s\\n" "$@" > "' + path.join(TMP, 'args.txt') + '"\n', { mode: 0o755 });
launchDetached(exe, ['--no-open', '--service'], hardDir, {});
await new Promise(r => setTimeout(r, 900));
let got = '';
try { got = fs.readFileSync(path.join(TMP, 'args.txt'), 'utf8').trim(); } catch (_) { }
ok(got === '--no-open\n--service', '(٣) العملية اشتغلت من مسار فيه مسافات وشرطة وعربي، والأرجومنتس وصلت: ' + JSON.stringify(got));

/* (٣ب) نفس الشيء للعميل */
const clientDir = path.join(hardDir, 'client');
fs.mkdirSync(clientDir, { recursive: true });
const clientExe = path.join(clientDir, 'ElNahas.exe');
fs.writeFileSync(clientExe, '#!/bin/bash\nprintf "%s\\n" "$@" > "' + path.join(TMP, 'cargs.txt') + '"\n', { mode: 0o755 });
launchDetached(clientExe, ['--url=http://localhost:8080/'], clientDir, {});
await new Promise(r => setTimeout(r, 900));
let cgot = '';
try { cgot = fs.readFileSync(path.join(TMP, 'cargs.txt'), 'utf8').trim(); } catch (_) { }
ok(cgot === '--url=http://localhost:8080/', '(٣ب) العميل اشتغل والعنوان وصل سليم: ' + JSON.stringify(cgot));

/* (٤) كود التثبيت ما بيعتمدش على cmd/start */
ok(!/'cmd'\s*,/.test(SRC), '(٤) مفيش تشغيل عبر cmd في setup.js');
ok(!/Start-Process[^\n]*Verb RunAs[^\n]*shortcut/i.test(SRC), '(٤) الاختصارات مش بتتعمل بـPowerShell');

console.log('\n===== اختصارات وتشغيل 0.36.188h: ' + (fails ? fails + ' فشل' : 'كله نجح') + ' =====');
process.exit(fails ? 1 : 0);
