// برنامج المحل — نسخة Electron (Chromium كامل جوّاه: مش محتاج WebView2 ولا نت)
const { app, BrowserWindow, Menu, ipcMain, protocol, net } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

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

ipcMain.handle('shop:openBrowser', async () => {
  const { shell } = require('electron');
  shell.openPath(path.join(__dirname, 'app', 'shop.html'));
  return 'ok';
});

function createWindow() {
  const w = new BrowserWindow({
    width: 1280, height: 800, title: 'برنامج المحل', autoHideMenuBar: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  Menu.setApplicationMenu(null);
  w.once('ready-to-show', () => w.show());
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
  });
  app.on('window-all-closed', () => app.quit());
}
