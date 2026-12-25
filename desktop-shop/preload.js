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
  Quit: function () { return ipcRenderer.invoke('shop:quit'); },
  PickFolder: function (start) { return ipcRenderer.invoke('shop:pickFolder', String(start || '')); },
  WriteTextFile: function (full, text) { return ipcRenderer.invoke('shop:writeTextFile', String(full || ''), String(text == null ? '' : text)); },
  ReadTextFile: function (full) { return ipcRenderer.invoke('shop:readTextFile', String(full || '')); },
  DeleteFile: function (full) { return ipcRenderer.invoke('shop:deleteFile', String(full || '')); },
  ListFiles: function (dir) { return ipcRenderer.invoke('shop:listFiles', String(dir || '')); },
  GetDataDir: function () { return ipcRenderer.invoke('shop:getDataDir'); },
  CheckUpdate: function () { return ipcRenderer.invoke('shop:updateCheck'); },
  RunUpdate: function (url, digest) { return ipcRenderer.invoke('shop:updateRun', String(url || ''), String(digest || '')); }
});
