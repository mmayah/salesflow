'use strict';
/* bk.js — تشفير ملف النسخة الاحتياطية بكلمة سر (AES-256-GCM + scrypt).
   الملف المشفر بيبدأ بـ NHBAK1 وبعده: ملح 16 + IV 12 + بصمة 16 + البيانات.
   من غير كلمة السر الصح الملف مش بيتفتح (GCM بيرفض لو البصمة مش مطابقة). */
const crypto = require('crypto');
const MAGIC = Buffer.from('NHBAK1', 'ascii');

function key(pass, salt) {
  return crypto.scryptSync(String(pass), salt, 32, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
}
function isEnc(buf) {
  return !!buf && buf.length > 44 + 1 && buf.slice(0, MAGIC.length).equals(MAGIC);
}
function encrypt(buf, pass) {
  if (!pass) throw new Error('كلمة سر التشفير فاضية');
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(pass, salt), iv);
  const ct = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), ct]);
}
function decrypt(buf, pass) {
  if (!isEnc(buf)) throw new Error('الملف ده مش مشفر');
  const o = MAGIC.length;
  const salt = buf.slice(o, o + 16), iv = buf.slice(o + 16, o + 28), tag = buf.slice(o + 28, o + 44), ct = buf.slice(o + 44);
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', key(pass, salt), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(ct), d.final()]);
  } catch (e) { throw new Error('كلمة السر غلط أو الملف تالف'); }
}
module.exports = { encrypt, decrypt, isEnc };
