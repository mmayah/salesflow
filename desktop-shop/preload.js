// جسر بسيط: نفس الواجهة اللي البرنامج بيتوقعها من نسخة ويندوز (shopHost)
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('shopHost', {
  PrintPage: function (mode, printer, copies, html) {
    return ipcRenderer.invoke('shop:print', {
      silent: String(mode || '').toLowerCase() !== 'dialog',
      printer: printer || '',
      copies: copies || 1,
      html: String(html || '')
    });
  },
  ListPrinters: function () { return ipcRenderer.invoke('shop:printers'); },
  PickFile: function (filter) { return ipcRenderer.invoke('shop:pickFile', String(filter || '')); },
  ReadFileBase64: function (path) { return ipcRenderer.invoke('shop:readFileB64', String(path || '')); },
  OpenInBrowser: function () { return ipcRenderer.invoke('shop:openBrowser'); },
  CloseApp: function () { return ipcRenderer.invoke('shop:quit'); },
  Quit: function () { return ipcRenderer.invoke('shop:quit'); }
});
