'use strict';
/* service.js — تشغيل السيرفر تلقائيًا مع الويندوز
   بيعمل مهمة مجدولة (Scheduled Task) باسم ElNahasServer بتشتغل مع بداية تشغيل الجهاز
   بحساب SYSTEM (من غير ما الجهاز يطلب باسورد)، ولو البرنامج وقع بترجعه لوحدها.
   على غير ويندوز بيرجع supported:false (الاختبار على لينكس بيمشي عادي). */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const TASK = 'ElNahasServer';

function makeService(ctx) {
  const { ROOT, DATA, log } = ctx;
  const isWin = process.platform === 'win32';
  const xmlFile = path.join(DATA, 'service-task.xml');

  function sch(args) {
    return execFileSync('schtasks', args, { encoding: 'utf8', windowsHide: true, timeout: 60000 });
  }

  /* 0.36.188f: الحالة الحقيقية — مش مجرد وجود المهمة.
     بنقرا XML المهمة ونتأكد إن الأمر اللي هيتنفذ موجود فعلًا على القرص،
     وإن فيه Trigger (بداية تشغيل/دخول). مهمة قديمة بتشير لمسار مش موجود = «مش مفعّل». */
  function status() {
    if (!isWin) return { supported: false, installed: false, note: 'التشغيل التلقائي متاح على ويندوز بس.' };
    let xml = '';
    /* ممكن schtasks يرجّع XML بترميز UTF-16 — بنشيل النولات قبل القراءة */
    try { xml = String(sch(['/Query', '/TN', TASK, '/XML']) || '').replace(/\u0000/g, ''); }
    catch (e) {
      const msg = String((e && (e.stderr || e.message)) || '');
      if (/Access is denied|5\b/i.test(msg) && !/cannot find|not exist|غير موجود/i.test(msg)) {
        return { supported: true, installed: false, reason: 'مش قادر يقرا حالة المهمة (صلاحيات)' };
      }
      return { supported: true, installed: false, reason: 'المهمة مش موجودة' };
    }
    const cmd = (/<Command>([\s\S]*?)<\/Command>/i.exec(xml) || [])[1] || '';
    const args = (/<Arguments>([\s\S]*?)<\/Arguments>/i.exec(xml) || [])[1] || '';
    const unesc = t => String(t).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();
    const command = unesc(cmd);
    const arguments_ = unesc(args);
    const hasTrigger = /<BootTrigger|<LogonTrigger/i.test(xml);
    let st = '', nx = '';
    try {
      const out = sch(['/Query', '/TN', TASK, '/FO', 'LIST', '/V']);
      st = ((/Status:\s*(.+)/i.exec(out) || [])[1] || '').trim();
      nx = ((/Next Run Time:\s*(.+)/i.exec(out) || [])[1] || '').trim();
    } catch (_) { }
    const exeOk = !!command && (command === 'node.exe' || fs.existsSync(command));
    const installed = exeOk && hasTrigger;
    return {
      supported: true, installed, state: st, next: nx, command, args: arguments_,
      reason: installed ? '' : (!command ? 'المهمة فاضية' : (!exeOk ? ('المهمة بتشير لملف مش موجود: ' + command) : 'المهمة مفيهاش تشغيل مع بداية الجهاز'))
    };
  }

  function userId() {
    const d = process.env.USERDOMAIN || process.env.COMPUTERNAME || '.';
    const u = process.env.USERNAME || '';
    return u ? (d + '\\' + u) : '';
  }

  function taskXml(port) {
    /* 0.36.188f: في النسخة المحزومة الأمر هو الـEXE نفسه — مفيش node.exe ولا server.js على القرص */
    const nodeExe = process.pkg ? process.execPath
      : (fs.existsSync(path.join(ROOT, 'node.exe')) ? path.join(ROOT, 'node.exe') : 'node.exe');
    const taskArgs = process.pkg ? ('--port=' + (+port || 8080) + ' --no-open --service')
      : ('server.js --port=' + (+port || 8080) + ' --no-open');
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    return '<?xml version="1.0" encoding="UTF-16"?>\n'
      + '<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">\n'
      + '  <RegistrationInfo><Author>El-Nahas</Author><Description>El Nahas Hospital Server</Description></RegistrationInfo>\n'
      /* 0.36.188n: بحساب المستخدم (مش SYSTEM) — عشان DPAPI يفضل متسق بين التثبيت والتشغيل */
      + '  <Triggers><LogonTrigger><Enabled>true</Enabled><Delay>PT20S</Delay></LogonTrigger></Triggers>\n'
      + '  <Principals><Principal id="Author"><UserId>' + esc(userId()) + '</UserId><LogonType>InteractiveToken</LogonType><RunLevel>HighestAvailable</RunLevel></Principal></Principals>\n'
      + '  <Settings>\n'
      + '    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>\n'
      + '    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>\n'
      + '    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>\n'
      + '    <AllowHardTerminate>true</AllowHardTerminate>\n'
      + '    <StartWhenAvailable>true</StartWhenAvailable>\n'
      + '    <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>\n'
      + '    <IdleSettings><StopOnIdleEnd>false</StopOnIdleEnd><RestartOnIdle>false</RestartOnIdle></IdleSettings>\n'
      + '    <AllowStartOnDemand>true</AllowStartOnDemand>\n'
      + '    <Enabled>true</Enabled><Hidden>false</Hidden><RunOnlyIfIdle>false</RunOnlyIfIdle><WakeToRun>false</WakeToRun>\n'
      + '    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit><Priority>7</Priority>\n'
      + '    <RestartOnFailure><Interval>PT1M</Interval><Count>999</Count></RestartOnFailure>\n'
      + '  </Settings>\n'
      + '  <Actions Context="Author"><Exec>\n'
      + '    <Command>' + esc(nodeExe) + '</Command>\n'
      + '    <Arguments>' + esc(taskArgs) + '</Arguments>\n'
      + '    <WorkingDirectory>' + esc(ROOT) + '</WorkingDirectory>\n'
      + '  </Exec></Actions>\n'
      + '</Task>\n';
  }

  /* إنشاء المهمة بصلاحية مسؤول: بنكتب سكربت صغير ونشغّله مرفوع (UAC)، وبعدين نتأكد فعليًا */
  function elevatedCreate() {
    const ps1 = path.join(DATA, 'svc-install.ps1');
    const done = path.join(DATA, 'svc-install.done');
    try { fs.rmSync(done, { force: true }); } catch (_) { }
    const q = v => "'" + String(v).replace(/'/g, "''") + "'";
    const script = [
      "$ErrorActionPreference='Stop'",
      'try {',
      '  schtasks /Create /TN ' + TASK + ' /XML ' + q(xmlFile) + ' /F | Out-Null',
      '  if ($LASTEXITCODE -ne 0) { throw ("schtasks exit " + $LASTEXITCODE) }',
      "  'OK' | Set-Content -LiteralPath " + q(done) + " -Encoding ASCII",
      '} catch {',
      "  ('ERR ' + $_.Exception.Message) | Set-Content -LiteralPath " + q(done) + ' -Encoding UTF8',
      '}'
    ].join('\r\n');
    fs.writeFileSync(ps1, '\ufeff' + script, 'utf8');
    const psCmd = "Start-Process -FilePath 'powershell.exe' -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File'," + "'" + ps1.replace(/'/g, "''") + "'" + ')';
    try {
      execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psCmd], { windowsHide: true, timeout: 180000 });
    } catch (e) {
      return 'ERR مش قادر يفتح نافذة الصلاحيات: ' + String((e && (e.message || e.code)) || '').slice(0, 160);
    }
    let res = '';
    try { res = fs.readFileSync(done, 'utf8').trim(); } catch (_) { res = 'ERR مفيش نتيجة'; }
    return res;
  }

  function install(port) {
    if (!isWin) throw new Error('التشغيل التلقائي متاح على ويندوز بس');
    const x = taskXml(port);
    /* schtasks بيقرا XML بترميز UTF-16 */
    fs.writeFileSync(xmlFile, Buffer.from('\ufeff' + x, 'utf16le'));
    let first = '';
    try { sch(['/Create', '/TN', TASK, '/XML', xmlFile, '/F']); }
    catch (e) { first = String((e && (e.stderr || e.message)) || '').slice(0, 300); log('service create (direct) failed:', first); }
    let st = status();
    if (!st.installed) {
      log('service: trying elevated create');
      const res = elevatedCreate();
      log('service elevated create ->', res.slice(0, 200));
      if (/^ERR/.test(res)) throw new Error('مش قادر يفعّل التشغيل التلقائي: ' + res.replace(/^ERR\s*/, '').slice(0, 200));
      st = status();
    }
    if (!st.installed) throw new Error('المهمة اتعملت بس التحقق فشل: ' + (st.reason || 'مش معروف'));
    log('service installed + verified on port', port, 'cmd=', st.command);
    return st;
  }

  function remove() {
    if (!isWin) throw new Error('التشغيل التلقائي متاح على ويندوز بس');
    try { sch(['/Delete', '/TN', TASK, '/F']); } catch (e) { log('service delete:', String(e.message).slice(0, 200)); }
    log('service removed');
    return status();
  }

  return { status, install, remove, isWin, TASK };
}

module.exports = { makeService };
