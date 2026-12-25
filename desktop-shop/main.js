// برنامج المحل — نسخة Electron (Chromium كامل جوّاه: مش محتاج WebView2 ولا نت)
const { app, BrowserWindow, Menu, ipcMain, protocol, net, dialog, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

/* 2.1.67: اسم البرنامج GAMA SOLUTIONS — لكن مسار البيانات يفضل زي ما هو (مجلد Shop)
   عشان بيانات المحل المسجلة على الأجهزة القديمة ما تضيعش */
try { app.setName('GAMA SOLUTIONS'); } catch(e){}
try { app.setPath('userData', path.join(app.getPath('appData'), 'Shop')); } catch(e){}

const ORIGIN = 'https://shop.local';   // نفس الأصل اللي كانت بتفتح بيه نسخة WebView2 (مهم لبياناته القديمة)

protocol.registerSchemesAsPrivileged([
  { scheme: 'https', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

/* نقل بيانات النسخة القديمة (WebView2) لو موجودة — من غير ما نلمسها */
function migrateOldData() {
  try {
    const oldProfile = path.join(process.env.LOCALAPPDATA || '', 'Shop', 'data', 'webview', 'EBWebView', 'Default', 'IndexedDB');
    const newProfile = path.join(app.getPath('userData'), 'IndexedDB');
    if (fs.existsSync(oldProfile) && !fs.existsSync(newProfile)) {
      fs.mkdirSync(path.dirname(newProfile), { recursive: true });
      fs.cpSync(oldProfile, newProfile, { recursive: true });
      fs.writeFileSync(path.join(app.getPath('userData'), 'migrated-from-webview2.txt'),
        new Date().toISOString() + '\n' + oldProfile + '\n');
    }
  } catch (e) { /* النقل فشل: البرنامج بيفتح عادي ببيانات جديدة */ }
}

/* طباعة: مستند HTML على طابعة محددة (silent) أو نافذة طباعة النظام (dialog) */
async function printHtml(html, opts) {
  opts = opts || {};
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: false } });
  try {
    await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    const printers = await win.webContents.getPrintersAsync();
    const deviceName = opts.printer || (printers.find(p => p.isDefault) || {}).name || '';
    await new Promise((resolve, reject) => {
      win.webContents.print({
        silent: !!opts.silent,
        deviceName: opts.silent ? deviceName : undefined,
        printBackground: true,
        copies: Math.max(1, parseInt(opts.copies, 10) || 1)
      }, (ok, why) => ok ? resolve() : reject(new Error(why || 'print failed')));
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, why: String((e && e.message) || e) };
  } finally {
    try { win.destroy(); } catch (e) {}
  }
}

ipcMain.handle('shop:print', async (_e, payload) => {
  const r = await printHtml(payload.html, { silent: payload.silent, printer: payload.printer, copies: payload.copies });
  return JSON.stringify(r);
});

ipcMain.handle('shop:printers', async (e) => {
  try {
    const w = BrowserWindow.fromWebContents(e.sender);
    const list = await w.webContents.getPrintersAsync();
    return JSON.stringify(list.map(p => ({ name: p.name, default: !!p.isDefault, offline: false })));
  } catch (err) { return '[]'; }
});

/* فلتر ويندوز بصيغة «الاسم|*.sql;*.txt|كل الملفات|*.*» -> فلاتر نافذة الملفات */
function parseFilter(str) {
  const out = [];
  const parts = String(str || '').split('|');
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const name = parts[i].trim() || 'الملفات';
    const exts = parts[i + 1].split(';').map(x => x.trim().replace(/^\*/, '').replace(/^\./, '')).filter(Boolean);
    out.push({ name: name, extensions: exts.length ? exts : ['*'] });
  }
  if (!out.length) out.push({ name: 'كل الملفات', extensions: ['*'] });
  return out;
}

ipcMain.handle('shop:pickFile', async (e, filter) => {
  try {
    const w = BrowserWindow.fromWebContents(e.sender);
    const r = await dialog.showOpenDialog(w, { properties: ['openFile'], filters: parseFilter(filter) });
    if (r.canceled || !r.filePaths || !r.filePaths.length) return '';
    return r.filePaths[0];
  } catch (err) { return ''; }
});

/* مجلد النسخ الاحتياطي: اختيار المجلد + كتابة/قراءة/مسح الملفات بالمسار (نسخة ويندوز) */
ipcMain.handle('shop:pickFolder', async (e, start) => {
  try {
    const w = BrowserWindow.fromWebContents(e.sender);
    const r = await dialog.showOpenDialog(w, { properties: ['openDirectory', 'createDirectory'], defaultPath: start ? String(start) : undefined });
    if (r.canceled || !r.filePaths || !r.filePaths.length) return '';
    return r.filePaths[0];
  } catch (err) { return ''; }
});

ipcMain.handle('shop:writeTextFile', async (_e, full, text) => {
  try {
    const fp = String(full || '');
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    fs.writeFileSync(fp, String(text == null ? '' : text), 'utf8');
    return fs.statSync(fp).size;
  } catch (err) { throw new Error('تعذّر الكتابة في المسار: ' + String((err && err.message) || err)); }
});

ipcMain.handle('shop:readTextFile', async (_e, full) => {
  try { return fs.readFileSync(String(full || ''), 'utf8'); } catch (err) { return ''; }
});

ipcMain.handle('shop:deleteFile', async (_e, full) => {
  try { fs.unlinkSync(String(full || '')); return true; } catch (err) { return false; }
});

ipcMain.handle('shop:listFiles', async (_e, dir) => {
  try {
    const d = String(dir || '');
    if (!d || !fs.existsSync(d)) return '[]';
    const out = fs.readdirSync(d).map(function (name) {
      try {
        const st = fs.statSync(path.join(d, name));
        return { name: name, size: st.size, modified: st.mtime.toISOString() };
      } catch (e) { return { name: name, size: 0, modified: '' }; }
    });
    return JSON.stringify(out);
  } catch (err) { return '[]'; }
});

ipcMain.handle('shop:getDataDir', async () => {
  try { return app.getPath('userData'); } catch (err) { return ''; }
});

ipcMain.handle('shop:readFileB64', async (_e, p) => {
  try { return fs.readFileSync(String(p)).toString('base64'); } catch (err) { return ''; }
});

ipcMain.handle('shop:openBrowser', async () => {
  const { shell } = require('electron');
  shell.openPath(path.join(__dirname, 'app', 'shop.html'));
  return 'ok';
});

/* إغلاق البرنامج من جوه الصفحة (زرار «خروج») — بعد تأكيد المستخدم في الواجهة */
let allowClose = false;
ipcMain.handle('shop:quit', async () => {
  allowClose = true;
  app.quit();
  return 'ok';
});

/* إغلاق بالـX: تأكيد قبل الإغلاق — وبنعدّيها من غير سؤال وقت إغلاق الجهاز */
function confirmClose(win) {
  const r = dialog.showMessageBoxSync(win, {
    type: 'question',
    buttons: ['إغلاق', 'إلغاء'],
    defaultId: 1,
    cancelId: 1,
    noLink: true,
    title: 'إغلاق البرنامج',
    message: 'هل تريد إغلاق البرنامج؟',
    detail: 'لو فيه شغل مفتوح، اضغط «إلغاء» وارجع له.'
  });
  return r === 0;
}

function createWindow() {
  const w = new BrowserWindow({
    width: 1280, height: 800, title: 'GAMA SOLUTIONS', autoHideMenuBar: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  Menu.setApplicationMenu(null);
  w.once('ready-to-show', () => w.show());
  w.on('close', (e) => {
    if (allowClose) return;                 /* خروج من جوه البرنامج أو إغلاق الجهاز */
    e.preventDefault();
    if (confirmClose(w)) { allowClose = true; w.close(); }
  });
  w.loadURL(ORIGIN + '/shop.html');
}


/* اختبار ذاتي للطباعة: يفتح نافذة بمستند تجريبي ويطلب نافذة طباعة النظام (تستخدمه CI كدليل) */
async function selfTestPrint() {
  try {
    const w = new BrowserWindow({ width: 900, height: 650, title: 'اختبار الطباعة', show: true });
    const html = '<html dir="rtl"><body style="font-family:Tahoma;padding:24px"><h1>اختبار الطباعة - برنامج المحل</h1><p>فاتورة تجريبية: صنفان × 10 = 20 جنيه</p></body></html>';
    await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    await new Promise(r => setTimeout(r, 1200));
    const printers = await w.webContents.getPrintersAsync();
    console.log('SELFTEST_PRINTERS=' + printers.map(p => p.name).join('|'));
    w.webContents.print({ silent: false }, (ok, why) => console.log('SELFTEST_PRINT_CALLBACK ok=' + ok + ' why=' + why));
  } catch (e) { console.log('SELFTEST_PRINT_ERROR ' + String((e && e.message) || e)); }
}

/* اختبار ذاتي: يدخل بالحساب الافتراضي من شاشة الدخول الحقيقية */
async function selfTestLogin() {
  try {
    const w = BrowserWindow.getAllWindows()[0];
    const ver = await w.webContents.executeJavaScript('String(VERSION)');
    console.log('APP_VERSION=' + ver);
    const r = await w.webContents.executeJavaScript(`(function(){
      var f = document.querySelector('form[data-form="login"]');
      if (!f) return 'NO_LOGIN_SCREEN';
      f.elements.user.value = 'gama';
      f.elements.pass.value = 'mm';
      f.elements.pass.dispatchEvent(new Event('input', {bubbles:true}));
      FORMS.login(f);
      return 'SUBMITTED';
    })()`);
    console.log('SELFTEST_LOGIN=' + r);
    await new Promise(r2 => setTimeout(r2, 2500));
    const who = await w.webContents.executeJavaScript("(S.user && S.user.username) || ''");
    console.log('SELFTEST_LOGGED_IN_AS=' + who);
  } catch (e) { console.log('SELFTEST_LOGIN_ERROR ' + String((e && e.message) || e)); }
}

/* اختبار ذاتي: زرار «خروج» يقفل البرنامج (بعد تأكيد الواجهة) */
async function selfTestLogout() {
  try {
    const w = BrowserWindow.getAllWindows()[0];
    await w.webContents.executeJavaScript(`(function(){
      var f = document.querySelector('form[data-form="login"]');
      if (f){ f.elements.user.value='gama'; f.elements.pass.value='mm'; FORMS.login(f); }
    })()`);
    await new Promise(r => setTimeout(r, 2500));
    const clicked = await w.webContents.executeJavaScript(`(function(){
      var b = document.querySelector('[data-act="logout"]');
      if (!b) return 'NO_LOGOUT_BUTTON';
      b.click();
      return 'LOGOUT_CLICKED';
    })()`);
    console.log('SELFTEST_LOGOUT=' + clicked);
    await new Promise(r => setTimeout(r, 1200));
    const ok = await w.webContents.executeJavaScript(`(function(){
      var yes = document.querySelector('.swal2-confirm') || document.querySelector('#modal-root [data-act="confirmOk"]');
      if (!yes) return 'NO_CONFIRM';
      yes.click();
      return 'CONFIRMED';
    })()`);
    console.log('SELFTEST_LOGOUT_CONFIRM=' + ok);
  } catch (e) { console.log('SELFTEST_LOGOUT_ERROR ' + String((e && e.message) || e)); }
}

/* اختبار ذاتي: دورة نسخ احتياطي كاملة — كتابة على القرص + قراءة الملف + استرجاعه ومقارنة الأعداد */
async function selfTestBackup2() {
  try {
    const w = BrowserWindow.getAllWindows()[0];
    const dir = process.argv.find(a => a.indexOf('--backup-dir=') === 0)
      ? process.argv.find(a => a.indexOf('--backup-dir=') === 0).slice('--backup-dir='.length)
      : 'D:\\backup2';
    await w.webContents.executeJavaScript(`(function(){
      var f = document.querySelector('form[data-form="login"]');
      if (f){ f.elements.user.value='gama'; f.elements.pass.value='mm'; FORMS.login(f); }
    })()`);
    await new Promise(r => setTimeout(r, 2500));
    const res = await w.webContents.executeJavaScript(`(function(){
      return bkUseFolder(${JSON.stringify(dir)}).then(function(u){
        if (!u || !u.ok) return { step:'pick', err: (u && u.error) || 'cancelled' };
        var before = { items: T('item').length, invs: T('invs').length, customers: T('customers').length };
        return bkRun('latest').then(function(r){
          if (!r || !r.ok) return { step:'run', err: (r && r.error) || 'failed', before: before };
          return bkRead(r.name).then(function(txt){
            var parsed = parseDump(txt);
            var back = {
              items: (parsed.tables.item || []).length,
              invs: (parsed.tables.invs || []).length,
              customers: (parsed.tables.customers || []).length,
              tables: Object.keys(parsed.tables).length,
              bytes: String(txt || '').length
            };
            return { step:'done', name: r.name, size: r.size, before: before, back: back };
          });
        });
      }).catch(function(e){ return { step:'exception', err: String((e && e.message) || e) }; });
    })()`);
    console.log('SELFTEST_BACKUP2=' + JSON.stringify(res));
    if (res && res.name) {
      const full = require('path').join(dir, String(res.name));
      const exists = fs.existsSync(full);
      const size = exists ? fs.statSync(full).size : 0;
      let head = '';
      try { head = fs.readFileSync(full, 'utf8').slice(0, 120).replace(/\s+/g, ' '); } catch (e) {}
      console.log('SELFTEST_BACKUP2_FILE=' + full + ' exists=' + exists + ' size=' + size);
      console.log('SELFTEST_BACKUP2_HEAD=' + head);
    }
  } catch (e) { console.log('SELFTEST_BACKUP2_ERROR ' + String((e && e.message) || e)); }
}

/* اختبار ذاتي: كشف حساب — معاينة على الشاشة وبعدها نافذة طباعة ويندوز */
async function selfTestStmt() {
  try {
    const w = BrowserWindow.getAllWindows()[0];
    await w.webContents.executeJavaScript(`(function(){
      var f = document.querySelector('form[data-form="login"]');
      if (f){ f.elements.user.value='gama'; f.elements.pass.value='mm'; FORMS.login(f); }
    })()`);
    await new Promise(r => setTimeout(r, 2500));
    const info = await w.webContents.executeJavaScript(`(function(){
      var c = (T('customers')||[]).filter(function(x){ return customerBalance(x) > 0; })[0];
      if (!c){
        c = (T('customers')||[])[0] || row('customers',{id:uid('customers'),name:'شركة زينة',phone:'01000000001'});
        if (!T('customers').length) T('customers').push(c);
        T('debt').push(row('debt',{id:uid('debt'),date:nowISO(),name:c.name,phone:c.phone,invoice:'INV-CI-1',allmoney:'500',paid:'200',remain:'300'}));
        save();
      }
      ACT.custStatement({id:c.id});
      setTimeout(function(){ ACT.custStmtPreview({id:c.id}); }, 700);
      return { id: c.id, name: c.name, bal: customerBalance(c) };
    })()`);
    console.log('SELFTEST_STMT=' + JSON.stringify(info));
    await new Promise(r => setTimeout(r, 13000));
    const pr = await w.webContents.executeJavaScript(`(function(){
      if (typeof ACT.previewPrint !== 'function') return 'NO_PREVIEW_HANDLER';
      ACT.previewPrint();
      return 'PRINT_REQUESTED';
    })()`);
    console.log('SELFTEST_STMT_PRINT=' + pr);
  } catch (e) { console.log('SELFTEST_STMT_ERROR ' + String((e && e.message) || e)); }
}

/* اختبار ذاتي للنسخ الاحتياطي: مسار على درايف مختلف + تأكيد إن الملف اتحفظ فعلاً على القرص */
async function selfTestBackup() {
  try {
    const w = BrowserWindow.getAllWindows()[0];
    const dir = process.argv.find(a => a.indexOf('--backup-dir=') === 0)
      ? process.argv.find(a => a.indexOf('--backup-dir=') === 0).slice('--backup-dir='.length)
      : 'D:\\backup';
    await w.webContents.executeJavaScript(`(function(){
      var f = document.querySelector('form[data-form="login"]');
      if (f){ f.elements.user.value='gama'; f.elements.pass.value='mm'; FORMS.login(f); }
    })()`);
    await new Promise(r => setTimeout(r, 2500));
    const res = await w.webContents.executeJavaScript(`(function(){
      return bkUseFolder(${JSON.stringify(dir)}).then(function(u){
        if (!u || !u.ok) return { step: 'pick', err: (u && (u.error || 'cancelled')) || 'unknown' };
        return bkRun('latest').then(function(r){ return { step: 'run', ok: !!r.ok, name: r.name || '', size: r.size || 0, err: r.error || '' }; });
      }).catch(function(e){ return { step: 'exception', err: String((e && e.message) || e) }; });
    })()`);
    console.log('SELFTEST_BACKUP=' + JSON.stringify(res));
    const full = require('path').join(dir, String(res.name || 'GAMA-SOLUTIONS-latest.sql'));
    const exists = fs.existsSync(full);
    console.log('SELFTEST_BACKUP_FILE=' + full + ' exists=' + exists + ' size=' + (exists ? fs.statSync(full).size : 0));
    await new Promise(r => setTimeout(r, 1500));
  } catch (e) { console.log('SELFTEST_BACKUP_ERROR ' + String((e && e.message) || e)); }
}

/* اختبار ذاتي لاستيراد ملف: نافذة ملفات ويندوز لازم تفتح (تستخدمه CI كدليل) */
async function selfTestImport() {
  try {
    const w = BrowserWindow.getAllWindows()[0];
    console.log('SELFTEST_IMPORT_OPEN');
    await dialog.showOpenDialog(w, { properties: ['openFile'], filters: parseFilter('ملف بيانات|*.sql;*.txt;*.db|كل الملفات|*.*') });
    console.log('SELFTEST_IMPORT_CLOSED');
  } catch (e) { console.log('SELFTEST_IMPORT_ERROR ' + String((e && e.message) || e)); }
}

if (!app.requestSingleInstanceLock()) { app.quit(); }
else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });

  app.whenReady().then(() => {
    migrateOldData();
    protocol.handle('https', (req) => {
      try {
        const u = new URL(req.url);
        if (u.hostname !== 'shop.local') return new Response('', { status: 404 });
        let rel = decodeURIComponent(u.pathname || '/');
        if (rel === '/' || rel === '') rel = '/shop.html';
        const file = path.join(__dirname, 'app', rel.replace(/^\/+/, ''));
        if (!file.startsWith(path.join(__dirname, 'app'))) return new Response('', { status: 403 });
        if (!fs.existsSync(file)) return new Response('', { status: 404 });
        return net.fetch(pathToFileURL(file).toString());
      } catch (e) { return new Response('', { status: 500 }); }
    });
    createWindow();
    if (process.argv.includes('--selftest-print')) setTimeout(selfTestPrint, 4000);
    if (process.argv.includes('--selftest-import')) setTimeout(selfTestImport, 4000);
    if (process.argv.includes('--selftest-login')) setTimeout(selfTestLogin, 6000);
    if (process.argv.includes('--selftest-logout')) setTimeout(selfTestLogout, 6000);
    if (process.argv.includes('--selftest-backup')) setTimeout(selfTestBackup, 6000);
    if (process.argv.includes('--selftest-stmt')) setTimeout(selfTestStmt, 6000);
    if (process.argv.includes('--selftest-backup2')) setTimeout(selfTestBackup2, 6000);
  });
  app.on('before-quit', () => { allowClose = true; });
  try { powerMonitor.on('shutdown', () => { allowClose = true; }); } catch (e) {}
  app.on('window-all-closed', () => app.quit());
}
