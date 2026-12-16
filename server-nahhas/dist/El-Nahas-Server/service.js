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

  function status() {
    if (!isWin) return { supported: false, installed: false, note: 'التشغيل التلقائي متاح على ويندوز بس.' };
    try {
      const out = sch(['/Query', '/TN', TASK, '/FO', 'LIST', '/V']);
      const st = (/Status:\s*(.+)/i.exec(out) || [])[1] || '';
      const nx = (/Next Run Time:\s*(.+)/i.exec(out) || [])[1] || '';
      return { supported: true, installed: true, state: st.trim(), next: nx.trim() };
    } catch (e) {
      return { supported: true, installed: false };
    }
  }

  function taskXml(port) {
    const nodeExe = fs.existsSync(path.join(ROOT, 'node.exe')) ? path.join(ROOT, 'node.exe') : 'node.exe';
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    return '<?xml version="1.0" encoding="UTF-16"?>\n'
      + '<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">\n'
      + '  <RegistrationInfo><Author>El-Nahas</Author><Description>El Nahas Hospital Server</Description></RegistrationInfo>\n'
      + '  <Triggers><BootTrigger><Enabled>true</Enabled><Delay>PT20S</Delay></BootTrigger></Triggers>\n'
      + '  <Principals><Principal id="Author"><UserId>S-1-5-18</UserId><RunLevel>HighestAvailable</RunLevel></Principal></Principals>\n'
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
      + '    <Arguments>server.js --port=' + (+port || 8080) + ' --no-open</Arguments>\n'
      + '    <WorkingDirectory>' + esc(ROOT) + '</WorkingDirectory>\n'
      + '  </Exec></Actions>\n'
      + '</Task>\n';
  }

  function install(port) {
    if (!isWin) throw new Error('التشغيل التلقائي متاح على ويندوز بس');
    const x = taskXml(port);
    /* schtasks بيقرا XML بترميز UTF-16 */
    fs.writeFileSync(xmlFile, Buffer.from('\ufeff' + x, 'utf16le'));
    try {
      sch(['/Create', '/TN', TASK, '/XML', xmlFile, '/F']);
    } catch (e) {
      const msg = String((e && (e.stderr || e.message)) || '');
      log('service install failed:', msg.slice(0, 300));
      if (/access is denied|5\b/i.test(msg)) throw new Error('محتاج تفتح البرنامج مرة واحدة بصلاحية مسؤول (Run as administrator) عشان تتفعل الخدمة.');
      throw new Error('مش عارف يفعّل التشغيل التلقائي: ' + msg.slice(0, 200));
    }
    log('service installed on port', port);
    return status();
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
