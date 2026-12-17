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

/* 0.36.188: PowerShell بالـEncodedCommand — أي مسار أو اسم عربي بيوصل سليم مهما كانت لغة الويندوز */
function psEncoded(cmd) {
  return Buffer.from(String(cmd), 'utf16le').toString('base64');
}
function ps(cmd, opts) {
  if (!isWin()) return '';
  opts = opts || {};
  try {
    return execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', psEncoded(cmd)],
      { encoding: 'utf8', windowsHide: opts.show ? false : true, timeout: opts.timeout || 60000 });
  } catch (e) {
    if (opts.quiet) return '';
    log('!! powershell: ' + (e && e.message));
    return '';
  }
}
/* 0.36.188: هل إحنا شغالين كمسؤول؟ (بدون PowerShell عشان أسرع) */
function isElevated() {
  if (!isWin()) return true;
  try {
    execFileSync('net', ['session'], { stdio: 'ignore', windowsHide: true, timeout: 8000 });
    return true;
  } catch (e) { return false; }
}
/* 0.36.188: نرفع نفسنا بطلب موافقة إدارية، ونرجّع true لو العملية الجديدة اتشغلت */
function elevateSelf() {
  try {
    const exe = process.execPath;
    const args = process.argv.slice(1).filter(a => a !== '--no-elevate');
    const list = args.map(a => "'" + String(a).replace(/'/g, "''") + "'").join(',');
    const cmd = 'Start-Process -FilePath ' + "'" + String(exe).replace(/'/g, "''") + "'" +
      (list ? ' -ArgumentList ' + list : '') + ' -Verb RunAs';
    ps(cmd, { show: true, quiet: true, timeout: 60000 });
    return true;
  } catch (e) { return false; }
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
  /* 0.36.188: التثبيت محتاج صلاحيات إدارية (اختصارات · تشغيل تلقائي · فايروول · Defender) */
  const elevated = isElevated();
  if (isWin() && !elevated && !process.argv.includes('--no-elevate')) {
    log('');
    log('التثبيت محتاج موافقة إدارية (عشان الاختصارات والتشغيل التلقائي والفايروول).');
    log('الويندوز هيسألك دلوقتي «هل تسمح للتطبيق ده يعمل تغييرات؟» — اضغط «نعم».');
    log('لو رفضت، التثبيت هيكمل بس من غير تشغيل تلقائي ومن غير فتح البورت للأجهزة التانية.');
    const relaunched = elevateSelf();
    if (relaunched) {
      log('');
      log('كمّل التثبيت في النافذة التانية اللي فتحت بصلاحيات إدارية — اقفل النافذة دي.');
      return 0;
    }
    log('!! ماقدرتش أطلب الصلاحيات تلقائيًا. اقفل الملف وافتحه بزر اليمين ← «تشغيل كمسؤول».');
    log('   هكمّل دلوقتي بصلاحيات عادية.');
  }
  if (isWin() && elevated) log('الصلاحيات: مسؤول ✓');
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
  log('هيثبت في: ' + TARGET);
  log('الخطوات: نسخ الملفات → اختصارات → تشغيل تلقائي → تشغيل البرنامج. خد دقيقة تقريبًا.');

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
  /* 0.36.188: أدوات التشخيص — start.cmd بيفضل مفتوح ويعرض آخر ٢٠ سطر لو السيرفر وقع */
  ['start.cmd', 'diagnose.cmd', 'check.cmd', 'network-setup.cmd', 'rollback.cmd'].forEach(f => { if (copyOut(f, path.join(TARGET, f))) n++; });
  log('files copied: ' + n);

  /* 2) نسخة السيرفر نفسها */
  const self = process.execPath;
  const srvExe = path.join(TARGET, isWin() ? 'ElNahas-Server.exe' : 'ElNahas-Server');
  /* 0.36.188b: نسخة موثّقة. ممنوع أي أداة تعدّل الـEXE بعد النسخ (rcedit/UPX/توقيع):
     دي بتعيد كتابة PE وتقص الـsnapshot الملزوق في آخر الملف، فيطلع «pkg: Error reading from file». */
  try {
    if (process.pkg && path.resolve(self).toLowerCase() !== path.resolve(srvExe).toLowerCase()) {
      const want = fs.statSync(self).size;
      let got = -1;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          fs.copyFileSync(self, srvExe);
          got = fs.existsSync(srvExe) ? fs.statSync(srvExe).size : -1;
          if (got === want) { log('server copied: ' + srvExe + ' (' + got + ' bytes)'); break; }
          log('!! server copy size mismatch ' + got + '/' + want + ' (attempt ' + attempt + ')');
        } catch (e) { log('!! copy attempt ' + attempt + ' failed: ' + (e && e.message)); }
        try { fs.rmSync(srvExe, { force: true }); } catch (_) { }
      }
      if (got !== want) log('!! SERVER EXE INCOMPLETE: ' + got + ' of ' + want + ' bytes — التثبيت مش سليم');
      else log('server exe verified: ' + got + ' bytes');
    }
  } catch (e) { log('!! could not copy server exe: ' + e.message); }

  /* 3) اختصارات + تشغيل تلقائي + استثناءات (ويندوز بس) */
  if (isWin()) {
    /* 0.36.188: مجلد قائمة ابدأ بيتعمل من Node (عربي سليم) والاختصارات بـEncodedCommand */
    const smDir = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs', APPNAME);
    try { fs.mkdirSync(smDir, { recursive: true }); } catch (e) { log('!! start menu folder: ' + (e && e.message)); }
    const desk = path.join(process.env.USERPROFILE || '', 'Desktop', APPNAME + '.lnk');
    const smLnk = path.join(smDir, APPNAME + '.lnk');
    const useClient = fs.existsSync(clientExe);
    const target = useClient ? clientExe : srvExe;
    const workDir = useClient ? clientDir : TARGET;
    const argLine = useClient ? '' : '--open';
    const q = v => "'" + String(v).replace(/'/g, "''") + "'";
    const script = 'function Mk($lnk,$tgt,$wd,$args,$icon){ $ws=New-Object -ComObject WScript.Shell; $s=$ws.CreateShortcut($lnk); ' +
      '$s.TargetPath=$tgt; if($wd){$s.WorkingDirectory=$wd}; if($args){$s.Arguments=$args}; if($icon){$s.IconLocation=$icon}; $s.Save() }; ' +
      'Mk ' + q(desk) + ' ' + q(target) + ' ' + q(workDir) + ' ' + q(argLine) + ' ' + q(path.join(TARGET, 'icon.ico')) + '; ' +
      'Mk ' + q(smLnk) + ' ' + q(target) + ' ' + q(workDir) + ' ' + q(argLine) + ' ' + q(path.join(TARGET, 'icon.ico')) + '; ' +
      'Write-Output ("desk=" + (Test-Path ' + q(desk) + ')); Write-Output ("start=" + (Test-Path ' + q(smLnk) + '))';
    const out = ps(script, { quiet: true });
    log('shortcuts: ' + (out ? out.trim().replace(/\s+/g, ' ') : 'failed'));
    if (out.indexOf('desk=True') < 0) log('!! الاختصار على الديسكتوب ماتعملش — ' + (useClient ? 'ElNahas.exe' : srvExe));
    try {
      execFileSync('schtasks', ['/End', '/TN', 'ElNahasServer'], { windowsHide: true, timeout: 20000 });
    } catch (_) { }
    try {
      execFileSync('schtasks', ['/Delete', '/TN', 'ElNahasServer', '/F'], { windowsHide: true, timeout: 20000 });
    } catch (_) { }
    /* 0.36.188f: مفيش «تم» على حاجة ما اتأكدنهاش — بنسأل schtasks بعد الإنشاء */
    try {
      execFileSync('schtasks', ['/Create', '/TN', 'ElNahasServer', '/TR', `"${srvExe}" --no-open --service`, '/SC', 'ONSTART', '/RU', 'SYSTEM', '/RL', 'HIGHEST', '/F'], { windowsHide: true, timeout: 30000 });
    } catch (e) {
      const m = String((e && (e.stderr || e.message)) || '').replace(/\s+/g, ' ').slice(0, 160);
      log('!! التشغيل التلقائي فشل: ' + m);
    }
    try {
      const q = execFileSync('schtasks', ['/Query', '/TN', 'ElNahasServer', '/XML'], { encoding: 'utf8', windowsHide: true, timeout: 30000 });
      const cmd = ((/<Command>([\s\S]*?)<\/Command>/i.exec(q) || [])[1] || '').trim();
      const cmdOk = cmd && (fs.existsSync(cmd) || /node\.exe$/i.test(cmd));
      if (cmdOk) log('auto-start task: ElNahasServer (ONSTART, SYSTEM) — متأكد منه: ' + cmd);
      else log('!! مهمة التشغيل التلقائي بتشير لمسار مش موجود: ' + cmd + ' — البرنامج هيشتغل عادي بس مش هيقوم لوحده مع الجهاز');
    } catch (e) {
      log('!! مهمة التشغيل التلقائي مش موجودة بعد الإنشاء — البرنامج هيشتغل عادي بس مش هيقوم لوحده مع الجهاز');
    }
    if (doExcl) {
      ps(`Add-MpPreference -ExclusionPath '${TARGET}'`);
      /* 0.36.188: البورت ممكن يتزحلق لو 8080 مشغول — القاعدة بتغطي المدى كله */
      ps(`if (-not (Get-NetFirewallRule -DisplayName 'El-Nahas-Server' -ErrorAction SilentlyContinue)) { New-NetFirewallRule -DisplayName 'El-Nahas-Server' -Direction Inbound -Action Allow -Protocol TCP -LocalPort ${PORT}-${PORT + 10} -Profile Any | Out-Null }`);
      log('exclusions: Defender folder + firewall TCP ' + PORT + '-' + (PORT + 10));
    }
  } else {
    log('(non-Windows: shortcuts/task/firewall skipped)');
  }

  /* 4) تشغيل السيرفر والانتظار لحد ما يرد فعلًا — البورت ممكن يتغير لو 8080 مشغول */
  log('');
  log('--- تشغيل السيرفر ---');
  let url = clientUrl || ('http://localhost:' + PORT + '/');
  if (!clientUrl) {
    try {
      if (fs.existsSync(srvExe)) {
        if (isWin()) {
          /* 0.36.188g: من غير cmd/start خالص — أي تمرير لعلامات تنصيص جوّه start
             كان بيتفسّر غلط ويطلع «Windows cannot find 'Server\'». detached+windowsHide:false
             بيدي العملية كونسول خاص بيها فيها بانر السيرفر وأي خطأ. */
          const c = spawn(srvExe, ['--no-open', '--service'],
            { detached: true, stdio: 'ignore', cwd: TARGET, windowsHide: false });
          c.on('error', e => log('!! could not start server: ' + (e && e.message)));
          c.unref();
          log('السيرفر بدأ في نافذة ظاهرة — بستنى يرد…');
        } else {
          const child = spawn(srvExe, ['--no-open', '--service'], { detached: true, stdio: 'ignore', cwd: TARGET });
          child.on('error', e => log('!! could not start server: ' + (e && e.message)));
          child.unref();
          log('السيرفر بدأ — بستنى يرد…');
        }
      } else {
        log('(dev mode: no server exe to start — running from source)');
      }
    } catch (e) { log('!! could not start server: ' + e.message); }
  } else {
    log('client mode — server address: ' + clientUrl);
    try { fs.writeFileSync(path.join(TARGET, 'server-url.txt'), clientUrl, 'utf8'); } catch (_) { }
  }
  /* 0.36.188: بنسأل كل بورت في المدى — أول واحد بيرد بـ/api/hello هو السيرفر بتاعنا */
  if (!clientUrl) {
    const found = await waitServer(PORT, PORT + 10, 30000);
    if (found) {
      url = 'http://localhost:' + found.port + '/';
      log('السيرفر رد على البورت ' + found.port + (found.port !== PORT ? ' (البورت ' + PORT + ' كان مشغول)' : ''));
      if (found.port !== PORT) log('!! البورت ' + PORT + ' مشغول ببرنامج تاني — البرنامج شغال على ' + found.port);
      try { fs.writeFileSync(path.join(TARGET, 'server-url.txt'), url, 'utf8'); } catch (_) { }
      try { fs.mkdirSync(clientDir, { recursive: true }); fs.writeFileSync(path.join(clientDir, 'server-url.txt'), url, 'utf8'); } catch (_) { }
      try { fs.writeFileSync(path.join(TARGET, 'data', 'server-url.json'), JSON.stringify({ port: found.port, url: url, at: new Date().toISOString() }, null, 2), 'utf8'); } catch (_) { }
    } else {
      log('');
      log('!! السيرفر مافتحش على أي بورت من ' + PORT + ' لـ' + (PORT + 10));
      try {
        const lf = path.join(TARGET, 'data', 'log.txt');
        if (fs.existsSync(lf)) {
          const lines = fs.readFileSync(lf, 'utf8').split(/\r?\n/).filter(Boolean).slice(-20);
          if (lines.length) { log('--- آخر ٢٠ سطر من سجل السيرفر ---'); lines.forEach(l => log('   ' + l)); }
        } else { log('   (مفيش سجل للسيرفر — يعني ماقدرش يبدأ أصلًا)'); }
      } catch (e) { }
      log('');
      log('شوف نافذة «El-Nahas Server» اللي فتحت — لو فيها رسالة حمرا، صوّرها وابعتها.');
      log('أو شغّله بإيدك من: ' + srvExe);
      log('=== التثبيت خلص بس البرنامج مافتحش ===');
      return 3;
    }
  }
  log('فتح البرنامج على: ' + url);
  /* 0.36.188: نفتح العميل (نافذة البرنامج) — والمتصفح بديل بس لو العميل مش موجود */
  let opened = false;
  if (isWin()) {
    try {
      if (fs.existsSync(clientExe)) {
        const c = spawn(clientExe, ['--url=' + url], { detached: true, stdio: 'ignore', cwd: clientDir });
        c.on('error', e => log('!! could not open client: ' + (e && e.message)));
        c.unref(); opened = true;
        log('البرنامج اتفتح في نافذته (ElNahas.exe)');
      }
    } catch (e) { log('!! client open failed: ' + (e && e.message)); }
    if (!opened) {
      try { execFileSync('cmd', ['/c', 'start', '', url], { windowsHide: true }); opened = true; log('البرنامج اتفتح في المتصفح (العميل مش موجود)'); } catch (_) { }
    }
  }
  log('');
  log(opened ? '=== تم التثبيت — البرنامج فتح ===' : '=== تم التثبيت — افتح البرنامج من الاختصار على الديسكتوب ===');
  log('العنوان: ' + url);
  return 0;
}

/* 0.36.188: بنستنى السيرفر يرد على /api/hello في أي بورت من المدى */
function probeHello(port) {
  return new Promise(resolve => {
    try {
      const req = require('http').get({ host: '127.0.0.1', port: port, path: '/api/hello', timeout: 1200 }, res => {
        let b = ''; res.setEncoding('utf8');
        res.on('data', d => { b += d; if (b.length > 4000) req.destroy(); });
        res.on('end', () => { try { const j = JSON.parse(b); resolve(!!(j && (j.app === 'nahhas-server' || j.product === 'nahhas' || (j.ok && j.ver)))); } catch (e) { resolve(false); } });
      });
      req.on('timeout', () => { req.destroy(); resolve(false); });
      req.on('error', () => resolve(false));
    } catch (e) { resolve(false); }
  });
}
async function waitServer(from, to, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    for (let p = from; p <= to; p++) if (await probeHello(p)) return { port: p };
    await new Promise(r => setTimeout(r, 700));
  }
  return null;
}

module.exports = { runInstall, validateDir, suggestLocal, probeHello, waitServer, psEncoded, isElevated, elevateSelf };
