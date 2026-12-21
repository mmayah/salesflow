#!/usr/bin/env node
/* make-demo-db.mjs — يحوّل حالة ديمو (JSON) لملف قاعدة بيانات السيرفر data/nahhas.db
   الاستخدام: node tools/make-demo-db.mjs /tmp/big-state.json /tmp/pkg/data/nahhas.db */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const [, , src, out] = process.argv;
if (!src || !out) { console.error('الاستخدام: node tools/make-demo-db.mjs <state.json> <out.db>'); process.exit(1); }
const state = JSON.parse(fs.readFileSync(src, 'utf8'));
fs.mkdirSync(path.dirname(out), { recursive: true });
try { fs.rmSync(out, { force: true }); } catch (e) {}
const db = new DatabaseSync(out);
db.exec('PRAGMA journal_mode=DELETE');
db.exec('CREATE TABLE IF NOT EXISTS rec(coll TEXT NOT NULL,id INTEGER NOT NULL,json TEXT NOT NULL,PRIMARY KEY(coll,id))');
db.exec('CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT NOT NULL)');
db.exec('CREATE TABLE IF NOT EXISTS users(u TEXT PRIMARY KEY COLLATE NOCASE,json TEXT NOT NULL)');
const ins = db.prepare('INSERT OR REPLACE INTO rec(coll,id,json) VALUES(?,?,?)');
const met = db.prepare('INSERT OR REPLACE INTO meta(k,v) VALUES(?,?)');
const META = new Set(['cfg', 'govs', '_id', 'ids']);
let rows = 0;
db.exec('BEGIN');
for (const [k, v] of Object.entries(state)) {
  if (k === '_del') continue;
  if (META.has(k)) { met.run(k, JSON.stringify(v)); continue; }
  if (!Array.isArray(v)) continue;
  for (const rec of v) {
    if (!rec || typeof rec !== 'object') continue;
    const id = +rec.id || 0;
    if (!id) continue;
    ins.run(k, id, JSON.stringify(rec));
    rows++;
  }
}
met.run('version', '1');
db.exec('COMMIT');
db.exec('VACUUM');
const size = fs.statSync(out).size;
console.log(JSON.stringify({ out, rows, bytes: size }));
db.close();
/* 0.36.216: حسابات الأدوار التجريبية (كلمة السر = اسم المستخدم) — بعد ما القاعدة اتقفلت */
try {
  const { execFileSync } = await import('node:child_process');
  execFileSync(process.execPath, [path.join(path.dirname(new URL(import.meta.url).pathname), 'make-demo-users.mjs'), out], { stdio: 'inherit' });
} catch (e) { console.error('demo role users:', e && e.message); }
