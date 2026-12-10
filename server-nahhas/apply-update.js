'use strict';
/* apply-update.js — المساعد اللي بيكمّل التحديث بعد ما البرنامج يقفل
   بيستنى العملية القديمة تخرج، بيستبدل ملفات البرنامج بس (data ممنوعة)،
   ولو أي حاجة فشلت بيرجّع النسخة القديمة ويفتحها. وبعدين بيفتح البرنامج تاني
   على نفس البورت. مفيش أي بيانات بتتمسح. */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const A = process.argv.slice(2);
const PID = +A[0] || 0;
const ROOT = A[1];
const STAGE = A[2];
const BACKUP = A[3];
const PORT = +A[4] || 8080;
const LOGF = A[5];
const FROM = A[6] || '?';
const TO = A[7] || '?';

const SKIP = ['data', 'node.exe', 'node.exe.xz', 'node.7z', 'dist', 'backups'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
function log(msg) { try { fs.appendFileSync(LOGF, '[' + new Date().toISOString() + '] ' + msg + '\n'); } catch (_) {} }

function alive(pid) { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }

function copyTree(src, dst, tries) {
  tries = tries === undefined ? 20 : tries;
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (SKIP.includes(e.name)) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyTree(s, d, tries);
    else if (e.isFile()) {
      let last = null;
      for (let i = 0; i < tries; i++) {
        try { fs.copyFileSync(s, d); last = null; break; }
        catch (err) { last = err; if (!['EBUSY', 'EPERM', 'EACCES'].includes(err.code)) throw err; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400); }
      }
      if (last) throw last;
    }
  }
}

function startServer() {
  const args = ['server.js', '--port=' + PORT];
  const ch = spawn(process.execPath, args, { cwd: ROOT, detached: true, stdio: 'ignore', windowsHide: true });
  ch.unref();
  log('server started pid ' + ch.pid + ' port ' + PORT);
  return ch.pid;
}

(async () => {
  log('helper start: from ' + FROM + ' to ' + TO + ' root=' + ROOT);
  /* 1) استنى العملية القديمة تخرج */
  for (let i = 0; i < 20 && alive(PID); i++) await sleep(500);
  if (alive(PID)) {
    log('old process still alive after 10s — ending it');
    try { process.kill(PID); } catch (_) {}
    for (let i = 0; i < 12 && alive(PID); i++) await sleep(500);
  }
  await sleep(1200);
  log('old process gone (alive=' + alive(PID) + ')');
  /* 2) استبدال ملفات البرنامج */
  try {
    copyTree(STAGE, ROOT);
    log('program files replaced');
    /* 3) نظّف مجلد المرحلة */
    try { fs.rmSync(STAGE, { recursive: true, force: true }); } catch (_) {}
    startServer();
    log('update done OK');
  } catch (e) {
    log('replace failed: ' + (e && e.message) + ' — rolling back');
    try {
      copyTree(BACKUP, ROOT);
      log('rollback OK');
    } catch (e2) { log('rollback FAILED: ' + (e2 && e2.message)); }
    try { startServer(); } catch (e3) { log('start after rollback failed: ' + (e3 && e3.message)); }
  }
  await sleep(500);
  process.exit(0);
})();
