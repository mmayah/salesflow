'use strict';
/* winsvc.js — تسجيل خدمة ويندوز حقيقية (sc.exe) مع بديل مهمة مجدولة وتشخيص مكتوب.
   الاستخدام: node winsvc.js install | remove | status  */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');
const SVC = 'ElNahasServer';
const DIAG = path.join(DATA, 'install-diagnosis.txt');
const isWin = process.platform === 'win32';
const nodeExe = process.pkg ? process.execPath : path.join(ROOT, 'node.exe');

function sc(args) { return execFileSync('sc', args, { encoding: 'utf8', windowsHide: true, timeout: 60000 }); }
function diag(line) { try { fs.mkdirSync(DATA, { recursive: true }); fs.appendFileSync(DIAG, '[' + new Date().toISOString() + '] ' + line + '\n', 'utf8'); } catch (_) { } }
function q(v) { return '"' + String(v).replace(/"/g, '') + '"'; }

function serviceState() {
  if (!isWin) return { supported: false, state: 'non-windows' };
  try { const o = sc(['query', SVC]); const m = /STATE\s*:\s*\d+\s+(\w+)/.exec(o); return { supported: true, installed: true, state: m ? m[1] : 'UNKNOWN' }; }
  catch (e) { return { supported: true, installed: false, state: 'NOT_INSTALLED', err: String(e.stderr || e.message || '').slice(0, 200) }; }
}

function taskState() {
  if (!isWin) return { installed: false };
  try { execFileSync('schtasks', ['/Query', '/TN', SVC], { encoding: 'utf8', windowsHide: true, timeout: 20000 }); return { installed: true }; }
  catch (e) { return { installed: false }; }
}

function install() {
  if (!isWin) { console.log('windows only'); return 2; }
  fs.rmSync(DIAG, { force: true });
  let svcOk = false, why = '';
  try {
    const bin = q(nodeExe) + ' ' + q(path.join(ROOT, 'server.js')) + ' --no-open --service';
    try { sc(['delete', SVC]); } catch (_) { }
    sc(['create', SVC, 'binPath=', bin, 'start=', 'auto', 'obj=', 'LocalSystem', 'DisplayName=', 'El-Nahas Hospital Server']);
    sc(['description', SVC, 'El-Nahas Hospital server (starts before any user logs in)']);
    sc(['failure', SVC, 'reset=', '0', 'actions=', 'restart/10000/restart/10000/restart/10000']);
    try { sc(['start', SVC]); } catch (e) { diag('sc start error: ' + String(e.stderr || e.message).slice(0, 200)); }
    let st = 'START_PENDING';
    for (let i = 0; i < 12; i++) { const s = serviceState(); st = s.state || ''; if (st === 'RUNNING' || st === 'STOPPED') break; execFileSync(process.execPath, ['-e', 'setTimeout(()=>{},1000)']); }
    if (st === 'RUNNING') { svcOk = true; diag('service RUNNING'); }
    else { why = 'service state=' + st + ' (node.exe لا يستجيب لمدير الخدمات — يحتاج غلاف خدمة)'; diag(why); try { sc(['delete', SVC]); } catch (_) { } }
  } catch (e) { why = 'sc create failed: ' + String(e.stderr || e.message || '').slice(0, 240); diag(why); }
  if (svcOk) { console.log('SERVICE OK'); return 0; }
  /* fallback: مهمة مجدولة SYSTEM عند بدء التشغيل */
  try {
    const vbs = path.join(ROOT, 'run-hidden.vbs');
    execFileSync('schtasks', ['/Create', '/TN', SVC, '/SC', 'ONSTART', '/RU', 'SYSTEM', '/RL', 'HIGHEST', '/TR', 'wscript.exe "' + vbs + '"', '/F'], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
    diag('FALLBACK: scheduled task ElNahasServer (SYSTEM, ONSTART) created');
    console.log('FALLBACK TASK OK');
    return 0;
  } catch (e) { diag('fallback task failed: ' + String(e.stderr || e.message || '').slice(0, 240)); console.log('FAILED'); return 1; }
}

function remove() {
  if (!isWin) return 2;
  try { sc(['stop', SVC]); sc(['delete', SVC]); } catch (_) { }
  try { execFileSync('schtasks', ['/Delete', '/TN', SVC, '/F'], { windowsHide: true }); } catch (_) { }
  return 0;
}

const cmd = process.argv[2] || 'status';
if (cmd === 'install') process.exit(install());
else if (cmd === 'remove') process.exit(remove());
else { console.log(JSON.stringify({ service: serviceState(), task: taskState() }, null, 2)); }
