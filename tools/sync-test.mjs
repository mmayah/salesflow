/* اختبار التعارض والحفظ — سيرفر حقيقي:
   (أ) جهازان يسجلان في نفس اللحظة → رقمان مختلفان
   (ب) تعديل قديم على سجل عدّله غيره → 409 واضح، وبعد المزامنة الحفظ ينجح
   (ج) السجل لا يختفي بعد حل التعارض */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';

const APP = process.env.NH_APP || '/tmp/srvtest/app';
const PORT = +(process.env.NH_PORT || 8093);
const ROOT = '/tmp/nh-sync';
const req = (p, opt = {}) => new Promise((res, rej) => {
  const r = http.request({ host: '127.0.0.1', port: PORT, path: p, method: opt.method || 'GET', headers: opt.headers || {} }, x => {
    let b = ''; x.on('data', d => b += d); x.on('end', () => { let j = null; try { j = JSON.parse(b); } catch (e) { } res({ code: x.statusCode, body: j, raw: b }); });
  });
  r.on('error', rej); if (opt.body) r.write(JSON.stringify(opt.body)); r.end();
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
const login = async () => (await req('/api/login', { method: 'POST', body: { u: 'm', p: 'm' } })).body.token;
const H = t => ({ Authorization: 'Bearer ' + t });

fs.rmSync(ROOT, { recursive: true, force: true }); fs.mkdirSync(ROOT, { recursive: true });
const dataDir = APP + '/data', keep = ROOT + '/orig';
if (fs.existsSync(dataDir)) fs.renameSync(dataDir, keep);
fs.mkdirSync(dataDir, { recursive: true });
const p = spawn(process.execPath, ['server.js'], { cwd: APP, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
const out = { steps: [] }; let ok = false;
try {
  for (let i = 0; i < 40; i++) { await sleep(400); try { if ((await req('/api/ping')).code === 200) break; } catch (e) { } }
  const T = await login();
  /* (أ) رقمان مختلفان من طلبين متزامنين */
  const [r1, r2] = await Promise.all([
    req('/api/nextid', { method: 'POST', headers: H(T), body: { colls: [{ coll: 'patients', n: 1 }] } }),
    req('/api/nextid', { method: 'POST', headers: H(T), body: { colls: [{ coll: 'patients', n: 1 }] } })
  ]);
  const i1 = r1.body.ids.patients[0], i2 = r2.body.ids.patients[0];
  out.steps.push({ step: 'A/nextid', i1, i2, distinct: i1 !== i2 });

  /* إنشاء مريض واحد */
  const id = i1;
  let sv = await req('/api/save', { method: 'POST', headers: H(T), body: { saveId: 's1', ops: { patients: [{ id, name: 'مريض اختبار', phone: '01000000001', uuid: 'u-1', rev: 1 }] }, newIds: { patients: [id] } } });
  out.steps.push({ step: 'create', code: sv.code, version: sv.body.version });

  /* (ب) جهاز أ يعدّل — ينجح */
  let a = await req('/api/save', { method: 'POST', headers: H(T), body: { saveId: 's2', ops: { patients: [{ id, name: 'مريض اختبار', phone: '01000000001', uuid: 'u-1', rev: 2, notes: 'من الجهاز أ' }] }, bases: { ['patients|' + id]: { id, name: 'مريض اختبار', phone: '01000000001', uuid: 'u-1', rev: 1 } } } });
  out.steps.push({ step: 'A/edit', code: a.code });

  /* جهاز ب يعدّل بنسخة قديمة (rev=1) — لازم 409 */
  let b = await req('/api/save', { method: 'POST', headers: H(T), body: { saveId: 's3', ops: { patients: [{ id, name: 'مريض اختبار', phone: '01000000001', uuid: 'u-1', rev: 2, notes: 'من الجهاز ب' }] }, bases: { ['patients|' + id]: { id, name: 'مريض اختبار', phone: '01000000001', uuid: 'u-1', rev: 1 } } } });
  out.steps.push({ step: 'B/stale', code: b.code, conflicts: (b.body && b.body.conflicts || []).length });

  /* (ج) بعد المزامنة (rev الحالي) الحفظ ينجح والسجل موجود */
  const st = await req('/api/state', { headers: H(T) });
  const row = ((st.body.state.patients || []).find(x => +x.id === +id)) || {};
  const cur = +row.rev || 0;
  let c = await req('/api/save', { method: 'POST', headers: H(T), body: { saveId: 's4', ops: { patients: [{ ...row, rev: cur + 1, notes: 'بعد المزامنة' }] }, bases: { ['patients|' + id]: row } } });
  const st2 = await req('/api/state', { headers: H(T) });
  const row2 = ((st2.body.state.patients || []).find(x => +x.id === +id)) || {};
  out.steps.push({ step: 'C/after', code: c.code, present: !!row2.id, notes: row2.notes, uuid: row2.uuid });

  ok = i1 !== i2 && sv.code === 200 && a.code === 200 && b.code === 409 && c.code === 200 && !!row2.id && row2.uuid === 'u-1';
  console.log(JSON.stringify({ ok, out }, null, 1));
} catch (e) { console.log(JSON.stringify({ ok: false, err: String(e && e.message), out }, null, 1)); }
finally {
  try { p.kill('SIGKILL'); } catch (e) { }
  await sleep(500);
  try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch (e) { }
  if (fs.existsSync(keep)) fs.renameSync(keep, dataDir);
  process.exit(ok ? 0 : 1);
}
