'use strict';
/* dpapi.js — تشفير أسرار الإعدادات على ويندوز بـ DPAPI (مستوى المستخدم الحالي).
   لو مش ويندوز (أو PowerShell مش موجود)، بيرجع null والسيرفر بيكمّل بالنص العادي
   بدل ما يقف. الشكل المخزّن: "dpapi:" + base64. */
const { execFileSync } = require('child_process');

const WIN = process.platform === 'win32';

function psRun(script) {
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', '-'],
      { input: script, encoding: 'utf8', windowsHide: true, timeout: 20000 });
    if (out && out.trim()) return out.trim();
  } catch (e) { /* بنجرب الطريقة التانية تحت */ }
  const enc = Buffer.from(script, 'utf16le').toString('base64');
  const out2 = execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-EncodedCommand', enc],
    { encoding: 'utf8', windowsHide: true, timeout: 20000 });
  return String(out2 || '').trim();
}

function protect(text) {
  if (!WIN) return null;
  const s = String(text == null ? '' : text);
  if (!s) return null;
  try {
    const b64 = Buffer.from(s, 'utf8').toString('base64');
    const out = psRun(
      'Add-Type -AssemblyName System.Security\n' +
      "$b=[Convert]::FromBase64String('" + b64 + "')\n" +
      "$p=[System.Security.Cryptography.ProtectedData]::Protect($b,$null,'CurrentUser')\n" +
      '[Convert]::ToBase64String($p)\n');
    return /^[A-Za-z0-9+/=]+$/.test(out) ? 'dpapi:' + out : null;
  } catch (e) { return null; }
}

function unprotect(enc) {
  const s = String(enc == null ? '' : enc);
  if (s.indexOf('dpapi:') !== 0 || !WIN) return null;
  try {
    const b64 = s.slice(6);
    const out = psRun(
      'Add-Type -AssemblyName System.Security\n' +
      "$b=[Convert]::FromBase64String('" + b64 + "')\n" +
      "$p=[System.Security.Cryptography.ProtectedData]::Unprotect($b,$null,'CurrentUser')\n" +
      '[Convert]::ToBase64String($p)\n');
    if (!/^[A-Za-z0-9+/=]+$/.test(out)) return null;
    return Buffer.from(out, 'base64').toString('utf8');
  } catch (e) { return null; }
}

module.exports = { protect, unprotect, available: WIN };
