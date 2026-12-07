const { app, BrowserWindow, Menu, dialog } = require('electron');
const path = require('path');

let closing = false;

function create() {
  const w = new BrowserWindow({
    width: 1200, height: 850,
    title: 'مستشفى النحاس التخصصي',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true }
  });
  Menu.setApplicationMenu(null);
  w.loadFile(path.join(__dirname, 'app', 'index.html'));

  // قفل النافذة مش بيقفل البرنامج على طول: بيطلب تأكيد، والتأكيد التاني هو اللي بيقفل
  w.on('close', (e) => {
    if (closing) return;
    e.preventDefault();
    dialog.showMessageBox(w, {
      type: 'question',
      buttons: ['رجوع للبرنامج', 'خروج'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
      title: 'تأكيد الخروج',
      message: 'هل تريد الخروج من برنامج مستشفى النحاس التخصصي؟',
      detail: 'اضغط «خروج» عشان تقفل البرنامج. بياناتك محفوظة على الجهاز.'
    }).then((r) => {
      if (r.response === 1) {
        closing = true;
        w.close();
      }
    });
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });
  app.whenReady().then(create);
  app.on('window-all-closed', () => app.quit());
}
