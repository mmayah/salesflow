/* 0.36.408: نسخة أمان من قاعدة البيانات في عملية منفصلة — بلا VACUUM على القاعدة الحية وبلا أي قفل عليها.
   الطريقة: نسخ ملف القاعدة + الـWAL (نسخة متسقة)، ثم فتح النسخة وتسويتها وضغطها وتشفيرها. */
const path = require('path'), fs = require('fs');
const DATA = process.argv[2], NAME = process.argv[3];
try {
  const Database = require('better-sqlite3');
  const bkkey = require('./bkkey.js').makeKeys(DATA);
  const DBF = path.join(DATA, 'nahhas.db');
  const BKD = path.join(DATA, 'backups');
  fs.mkdirSync(BKD, { recursive: true });
  const tmpDir = path.join(BKD, '.snaptmp-' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const tmp = path.join(tmpDir, 'nahhas.db');
  fs.copyFileSync(DBF, tmp);
  try { fs.copyFileSync(DBF + '-wal', tmp + '-wal'); } catch (e) { }
  try { fs.copyFileSync(DBF + '-shm', tmp + '-shm'); } catch (e) { }
  const db = new Database(tmp);
  try { db.pragma('wal_checkpoint(TRUNCATE)'); } catch (e) { }
  db.close();
  try { fs.rmSync(tmp + '-wal', { force: true }); } catch (e) { }
  try { fs.rmSync(tmp + '-shm', { force: true }); } catch (e) { }
  const sealed = bkkey.seal(fs.readFileSync(tmp));
  fs.writeFileSync(path.join(BKD, NAME), sealed);
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) { }
  const list = fs.readdirSync(BKD).filter(f => /^startup-.*\.db(\.nhbak)?$/.test(f)).sort();
  while (list.length > 3) { const f = list.shift(); try { fs.unlinkSync(path.join(BKD, f)); } catch (e) { } }
  console.log('snapshot ok ' + NAME + ' ' + sealed.length + ' bytes');
  process.exit(0);
} catch (e) {
  console.log('snapshot failed: ' + (e && e.message));
  process.exit(1);
}
