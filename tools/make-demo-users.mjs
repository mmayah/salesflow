/* 0.36.216: حسابات الأدوار التجريبية في قاعدة الديمو — كلمة السر = اسم المستخدم
   الاستخدام: node tools/make-demo-users.mjs /path/to/nahhas.db */
import fs from 'node:fs';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const dbPath = process.argv[2];
if (!dbPath || !fs.existsSync(dbPath)) { console.error('usage: node tools/make-demo-users.mjs <db>'); process.exit(1); }

/* مصدر الحقيقة للصلاحيات: ROLES في docs/nahhas/app.js */
const app = fs.readFileSync(new URL('../docs/nahhas/app.js', import.meta.url), 'utf8');
const i = app.indexOf('const ROLES={');
const j = app.indexOf('};', i);
const ROLES = eval('(' + app.slice(i + 'const ROLES='.length, j + 1) + ')');

const USERS = [
  ['rec1', 'استقبال 1', 'reception'],
  ['rec2', 'استقبال 2', 'reception'],
  ['acc', 'محاسب', 'cashier'],
  ['accmgr', 'مدير الحسابات', 'fin'],
  ['nmgr', 'مدير التمريض', 'nurse_mgr'],
  ['nurse', 'ممرض', 'nurse'],
  ['doc', 'دكتور', 'doctor'],
  ['pharm', 'صيدلي', 'pharmacist'],
  ['purch', 'مشتريات', 'purch'],
  ['hr', 'موارد بشرية', 'hr'],
];

const pbk = (pass, salt) => crypto.pbkdf2Sync(String(pass), String(salt), 150000, 32, 'sha256').toString('hex');
const db = new DatabaseSync(dbPath);
const now = new Date().toISOString();
let made = 0;
for (const [u, name, role] of USERS) {
  const r = ROLES[role];
  if (!r) { console.error('role missing in ROLES:', role); continue; }
  const salt = crypto.randomBytes(16).toString('hex');
  const rec = { u, name, role, salt, hash: pbk(u, salt), disabled: false,
    perm: { pages: r.pages.slice(), acts: r.acts.slice() }, created: now };
  db.prepare('INSERT OR REPLACE INTO users(u,json) VALUES(?,?)').run(u, JSON.stringify(rec));
  made++;
}
const total = db.prepare('SELECT COUNT(*) n FROM users').get().n;
db.close();
console.log('demo role users written:', made, '— users in db:', total);
