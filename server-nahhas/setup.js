'use strict';
/* 0.36.182 — المثبّت المدمج: نفس ملف الـEXE بيقدر يثبّت نفسه.
   التشغيل:  ElNahas-Setup.exe --install [--dir=C:\ElNahas] [--exclude] [--client=URL]
   الملفات كلها جوّه الـEXE (public + package.json + product.json + دليلين PDF) — مفيش ZIP ولا خطوة يدوية. */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync, spawn } = require('child_process');

const SNAP = __dirname;                       /* جوّه الـpkg: مجلد اللقطة */
const TARGET_DEF = 'C:\\ElNahas';
const PORT = 8080;

function log(m) { try { console.log(m); } catch (_) { } }

function argVal(name, def) {
  const a = process.argv.find(x => x.startsWith('--' + name + '='));
  return a ? a.split('=').slice(1).join('=') : def;
}

function isWin() { return process.platform === 'win32'; }

/* 0.36.182: التحقق من مجلد التثبيت — ممنوع الشبكة أو مجلدات المزامنة، ولازم يكون قابل للكتابة */
const BAD_SYNC = ['onedrive', 'google drive', 'googledrive', 'dropbox', 'box sync', 'icloud', 'sharepoint', 'pcloud', 'mega'];
function validateDir(raw, opts) {
  opts = opts || {};
  const out = { ok: false, dir: '', why: '', hint: '' };
  let d = String(raw == null ? '' : raw).trim().replace(/^"|"$/g, '');
  if (!d) { out.why = 'مفيش مسار.'; out.hint = 'C:\\ElNahas'; return out; }
  if (isWin()) d = d.replace(/\//g, '\\').replace(/\\+$/, '');
  else d = d.replace(/\/+$/, '');
  out.dir = d;
  if (/^\\\\/.test(d)) { out.why = 'المسار على الشبكة (' + d + ').'; out.hint = 'قاعدة البيانات لازم تكون على قرص محلي جوه جهاز السيرفر — مش على مشاركة شبكة. اختار C:\\ElNahas أو D:\\ElNahas.'; return out; }
  const low = d.toLowerCase();
  const bad = BAD_SYNC.filter(k => low.indexOf(k) >= 0)[0];
  if (bad) { out.why = 'المسار جوه مجلد مزامنة سحابية (' + bad + ').'; out.hint = 'المزامنة السحابية بتقفل ملف قاعدة البيانات وتفسده. اختار مسار محلي برّه المزامنة، زي C:\\ElNahas أو D:\\ElNahas.'; return out; }
  if (isWin() && !/^[a-zA-Z]:\\/.test(d)) { out.why = 'المسار لازم يبدأ بحرف قرص، زي C:\\ElNahas.'; out.hint = 'C:\\ElNahas'; return out; }
  if (!opts.skipWrite && opts.testWrite !== false) {
    try {
      fs.mkdirSync(d, { recursive: true });
      const probe = path.join(d, '.nh-write-test');
      fs.writeFileSync(probe, 'ok');
      fs.unlinkSync(probe);
    } catch (e) {
      out.why = 'مش قادر أكتب في المكان ده (' + d + ').';
      out.hint = 'السبب: ' + (e && e.message ? e.message : 'صلاحيات') + ' — اختار مكان تاني أو شغّل المثبّت كمسؤول. جرّب C:\\ElNahas.';
      return out;
    }
  }
  out.ok = true;
  return out;
}

/* أقترح مسار محلي بديل: نفس المسار على قرص تاني موجود، وإلا C:\ElNahas */
function suggestLocal(dir) {
  const m = /^([a-zA-Z]):\\(.*)$/.exec(String(dir || ''));
  const cands = [];
  if (m) cands.push(m[2]);
  cands.push('ElNahas');
  if (isWin()) {
    const letters = 'CDEFGH'.split('');
    for (const L of letters) { try { if (fs.existsSync(L + ':\\')) return L + ':\\' + (m ? m[2] : 'ElNahas'); } catch (_) { } }
    return 'C:\\' + (m ? m[2] : 'ElNahas');
  }
  return path.join(require('os').tmpdir(), 'ElNahas');
}

function ask(question, def) {
  return new Promise(resolve => {
    const rl = require('readline').createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question + (def ? ' [' + def + ']: ' : ': '), a => { rl.close(); resolve(String(a || '').trim() || def || ''); });
  });
}

function ps(cmd) {
  if (!isWin()) return '';
  try { return execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', cmd], { encoding: 'utf8', windowsHide: true, timeout: 60000 }); }
  catch (e) { return ''; }
}

/* نسخ ملف من لقطة الـEXE (أو من القرص لو شغالين من السورس) */
function copyOut(rel, dest) {
  const srcs = [path.join(SNAP, rel), path.join(process.pkg ? path.dirname(process.execPath) : SNAP, rel)];
  for (const s of srcs) {
    try {
      if (!fs.existsSync(s)) continue;
      const buf = fs.readFileSync(s);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, buf);
      return buf.length;
    } catch (_) { }
  }
  return 0;
}

function walk(dir, base, out) {
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return out; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    const r = base ? base + '/' + e.name : e.name;
    if (e.isDirectory()) walk(p, r, out); else out.push(r);
  }
  return out;
}

async function runInstall() {
  const doExcl = process.argv.includes('--exclude');
  const clientUrl = argVal('client', '');
  const APPNAME = String(argVal('appname', 'برنامج المستشفى')).trim().slice(0, 60) || 'برنامج المستشفى';
  log('=== El Nahas Hospital — setup ===');
  let TARGET = argVal('dir', '');
  if (!TARGET) {
    log('مجلد التثبيت الافتراضي: ' + TARGET_DEF);
    if (process.stdin && process.stdin.isTTY && !process.argv.includes('--silent')) {
      const a = await ask('اكتب مجلد التثبيت (Enter = الافتراضي)', TARGET_DEF);
      TARGET = a || TARGET_DEF;
    } else { TARGET = TARGET_DEF; }
  }
  const chk = validateDir(TARGET);
  if (!chk.ok) {
    log('');
    log('!! ' + chk.why);
    log('   ' + chk.hint);
    const alt = suggestLocal(TARGET);
    log('   المسار المقترح: ' + alt);
    if (process.stdin && process.stdin.isTTY && !process.argv.includes('--silent')) {
      const a2 = await ask('اكتب مسار محلي تاني (Enter = ' + alt + ')', alt);
      const chk2 = validateDir(a2 || alt);
      if (!chk2.ok) { log('!! ' + chk2.why + ' ' + chk2.hint); return 2; }
      TARGET = chk2.dir;
    } else { return 2; }
  } else { TARGET = chk.dir; }
  log('target: ' + TARGET);

  /* 1) الملفات */
  fs.mkdirSync(path.join(TARGET, 'data'), { recursive: true });
  let n = 0;
  const pubFiles = walk(path.join(SNAP, 'public'), 'public', []);
  for (const rel of pubFiles) { if (copyOut(rel, path.join(TARGET, rel))) n++; }
  ['package.json', 'product.json', 'README-AR.txt'].forEach(f => { if (copyOut(f, path.join(TARGET, f))) n++; });
  /* 0.36.182: أيقونة النحاس (NH) — .ico متعدد المقاسات + أداة تثبيتها على الملف التنفيذي */
  const iconDst = path.join(TARGET, 'icon.ico');
  if (copyOut('icon.ico', iconDst)) n++;
  const rceDst = path.join(TARGET, 'rcedit.exe');
  if (copyOut('rcedit.exe', rceDst)) n++;
  /* 0.36.182: عميل ويندوز (WebView2) — نافذة البرنامج بدون متصفح */
  const clientDir = path.join(TARGET, 'client');
  const clientFiles = walk(path.join(SNAP, 'client'), 'client', []);
  for (const rel of clientFiles) { if (copyOut(rel, path.join(TARGET, rel))) n++; }
  const clientExe = path.join(clientDir, 'ElNahas.exe');
  log('client files: ' + clientFiles.length);
  try {
    fs.writeFileSync(path.join(clientDir, 'server-url.txt'), (clientUrl || ('http://localhost:' + PORT + '/')), 'utf8');
    fs.writeFileSync(path.join(clientDir, 'app-name.txt'), APPNAME, 'utf8');
    fs.writeFileSync(path.join(TARGET, 'app-name.txt'), APPNAME, 'utf8');
  } catch (_) { }
  ['دليل-تثبيت-السيرفر.pdf', 'اهم-20-خطوة-يومية.pdf'].forEach(f => { if (copyOut('docs/' + f, path.join(TARGET, f))) n++; });
  log('files copied: ' + n);

  /* 2) نسخة السيرفر نفسها */
  const self = process.execPath;
  const srvExe = path.join(TARGET, isWin() ? 'ElNahas-Server.exe' : 'ElNahas-Server');
  try {
    if (process.pkg && path.resolve(self).toLowerCase() !== path.resolve(srvExe).toLowerCase()) {
      fs.copyFileSync(self, srvExe);
      log('server copied: ' + srvExe);
    }
  } catch (e) { log('!! could not copy server exe: ' + e.message); }

  /* 2.5) أيقونة البرنامج على الملف التنفيذي (لو rcedit موجود) */
  if (isWin()) {
    try {
      if (fs.existsSync(rceDst) && fs.existsSync(iconDst) && fs.existsSync(srvExe)) {
        execFileSync(rceDst, [srvExe, '--set-icon', iconDst], { windowsHide: true, timeout: 60000 });
        log('icon applied to exe');
      }
    } catch (e) { log('!! icon not applied: ' + (e && e.message)); }
  }

  /* 3) اختصارات + تشغيل تلقائي + استثناءات (ويندوز بس) */
  if (isWin()) {
    ps(`$d='${srvExe}'; $ws=New-Object -ComObject WScript.Shell; ` +
      `$c='${clientExe}'; if(Test-Path $c){ $s=$ws.CreateShortcut([Environment]::GetFolderPath('Desktop')+'\\'+$nm+'.lnk'); $s.TargetPath=$c; $s.WorkingDirectory='${clientDir}'; $s.IconLocation='${TARGET}\\icon.ico'; $s.Save(); } else { $s=$ws.CreateShortcut([Environment]::GetFolderPath('Desktop')+'\\'+$nm+'.lnk'); $s.TargetPath=$d; $s.Arguments='--open'; $s.WorkingDirectory='${TARGET}'; $s.IconLocation='${TARGET}\\icon.ico'; $s.Save(); } ` +
      `$p=Join-Path $env:ProgramData 'Microsoft\\Windows\\Start Menu\\Programs'; ` +
      `$s2=$ws.CreateShortcut((Join-Path $p ('${APPNAME}'+'.lnk'))); if(Test-Path '${clientExe}'){ $s2.TargetPath='${clientExe}'; $s2.WorkingDirectory='${clientDir}'; } else { $s2.TargetPath=$d; $s2.Arguments='--open'; $s2.WorkingDirectory='${TARGET}'; } $s2.IconLocation='${TARGET}\\icon.ico'; $s2.Save();`);
    log('shortcuts: done');
    try {
      execFileSync('schtasks', ['/End', '/TN', 'ElNahasServer'], { windowsHide: true, timeout: 20000 });
    } catch (_) { }
    try {
      execFileSync('schtasks', ['/Delete', '/TN', 'ElNahasServer', '/F'], { windowsHide: true, timeout: 20000 });
    } catch (_) { }
    try {
      execFileSync('schtasks', ['/Create', '/TN', 'ElNahasServer', '/TR', `"${srvExe}" --no-open --service`, '/SC', 'ONSTART', '/RU', 'SYSTEM', '/RL', 'HIGHEST', '/F'], { windowsHide: true, timeout: 30000 });
      log('auto-start task: ElNahasServer (ONSTART, SYSTEM)');
    } catch (e) { log('!! task failed — run as administrator'); }
    if (doExcl) {
      ps(`Add-MpPreference -ExclusionPath '${TARGET}'`);
      ps(`if (-not (Get-NetFirewallRule -DisplayName 'El-Nahas-Server' -ErrorAction SilentlyContinue)) { New-NetFirewallRule -DisplayName 'El-Nahas-Server' -Direction Inbound -Action Allow -Protocol TCP -LocalPort ${PORT} -Profile Any | Out-Null }`);
      log('exclusions: Defender folder + firewall TCP ' + PORT);
    }
  } else {
    log('(non-Windows: shortcuts/task/firewall skipped)');
  }

  /* 4) تشغيل السيرفر */
  const url = clientUrl || ('http://localhost:' + PORT);
  if (!clientUrl) {
    try {
      if (fs.existsSync(srvExe)) {
        const child = spawn(srvExe, ['--no-open', '--service'], { detached: true, stdio: 'ignore', cwd: TARGET });
        child.on('error', e => log('!! could not start server: ' + (e && e.message)));
        child.unref();
        log('server started: ' + srvExe);
      } else {
        log('(dev mode: no server exe to start — running from source)');
      }
    } catch (e) { log('!! could not start server: ' + e.message); }
  } else {
    log('client mode — server address: ' + clientUrl);
    try { fs.writeFileSync(path.join(TARGET, 'server-url.txt'), clientUrl, 'utf8'); } catch (_) { }
  }
  log('open: ' + url);
  if (isWin()) { try { execFileSync('cmd', ['/c', 'start', '', url], { windowsHide: true }); } catch (_) { } }
  log('=== done ===');
  return 0;
}

module.exports = { runInstall, validateDir, suggestLocal };
