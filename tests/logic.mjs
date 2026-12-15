/* اختبارات منطق الحسابات — بتشغّل البرنامج نفسه (app.js) في متصفح بدون شاشة
   وبتنادي دواله الحقيقية بأرقام معروفة وتقارن الناتج بالمتوقع.
   الأمر: node tests/logic.mjs */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'server-nahhas');
const PORT = 5907;
const DBG = 9333;
const BASE = 'http://127.0.0.1:' + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'nh-logic-'));
const PROF = fs.mkdtempSync(path.join(os.tmpdir(), 'nh-prof-'));

function prep() {
  for (const f of fs.readdirSync(SRC)) {
    if (['data', 'dist', 'node_modules', 'public'].includes(f)) continue;
    const s = path.join(SRC, f), d = path.join(TMP, f);
    if (fs.statSync(s).isDirectory()) fs.cpSync(s, d, { recursive: true });
    else fs.copyFileSync(s, d);
  }
  fs.cpSync(path.join(SRC, 'public'), path.join(TMP, 'public'), { recursive: true });
  fs.mkdirSync(path.join(TMP, 'data'), { recursive: true });
}
let srv = null, ch = null;
async function startServer() {
  prep();
  srv = spawn('node', ['server.js', '--port=' + PORT, '--no-open'], { cwd: TMP, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { const r = await fetch(BASE + '/api/hello'); if (r.ok) return await r.json(); } catch (e) { } await sleep(400); }
  throw new Error('السيرفر ما قامش');
}
async function call(p, token, method, body) {
  const h = { 'content-type': 'application/json' };
  if (token) h.Authorization = 'Bearer ' + token;
  const r = await fetch(BASE + p, { method: method || 'GET', headers: h, body: body ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch (e) { j = {}; }
  return { status: r.status, body: j };
}
async function openBrowser(token) {
  ch = spawn('google-chrome', ['--headless=new', '--remote-debugging-port=' + DBG, '--user-data-dir=' + PROF,
    '--no-first-run', '--disable-gpu', '--window-size=1400,1000', 'about:blank'], { stdio: 'ignore' });
  let list = null;
  for (let i = 0; i < 40; i++) { try { list = await (await fetch('http://127.0.0.1:' + DBG + '/json/list')).json(); if (list.find(x => x.type === 'page')) break; } catch (e) { } await sleep(350); }
  const ws = new WebSocket(list.find(x => x.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pend = new Map();
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
  const send = (mm, p = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: mm, params: p })); });
  await send('Page.enable'); await send('Runtime.enable');
  const ev = async ex => {
    const r = await send('Runtime.evaluate', { expression: ex, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) return 'ERR ' + ((r.result.exceptionDetails.exception || {}).description || '').slice(0, 200);
    return r.result && r.result.result ? r.result.result.value : null;
  };
  await send('Page.navigate', { url: BASE + '/' });
  await sleep(2500);
  await ev("(()=>{localStorage.setItem('nh.tk'," + JSON.stringify(token) + ");localStorage.setItem('nahhas.session',JSON.stringify({u:'admin1',t:Date.now()}));return 1})()");
  await send('Page.navigate', { url: BASE + '/' });
  await sleep(6000);
  return { ev };
}

const hello = await startServer();
const admin = { u: 'admin1', name: 'مدير', role: 'admin', salt: 'x', hash: 'y', disabled: false, perm: { pages: [], acts: [] }, created: Date.now() };
const salt = crypto.randomBytes(8).toString('hex');
admin.salt = salt; admin.hash = crypto.pbkdf2Sync('Test1234', salt, 150000, 32, 'sha256').toString('hex');
await call('/api/users', null, 'POST', { users: [admin] });
const la = await call('/api/login', null, 'POST', { u: 'admin1', p: 'Test1234' });
const AT = la.body.token;
await call('/api/db/accept', AT, 'POST', { word: 'متأكد' });
const b = await openBrowser(AT);

const CASES = String.raw`
(()=>{
 const R=[]; const ok=(n,got,exp)=>{const g=+got,e=+exp,pass=Math.abs(g-e)<0.011;R.push((pass?'✔':'✖')+' '+n+' = '+g+(pass?'':'  (متوقع '+e+')'));};
 const s=emptyState();
 /* فواتير */
 ok('فاتورة بند واحد 100×1', invTotal({items:[{price:100,qty:1}]}), 100);
 ok('فاتورة 5 بنود', invTotal({items:[{price:100,qty:1},{price:50,qty:2},{price:30,qty:3},{price:20,qty:1},{price:10,qty:4}]}), 350);
 ok('خصم على الفاتورة 10%', invTotal({items:[{price:1000,qty:1}],disc:100}), 900);
 ok('خصم + ضريبة', invTotal({items:[{price:1000,qty:1}],disc:100,vat:135}), 1035);
 ok('خصم 100% = صفر', invTotal({items:[{price:500,qty:1}],disc:500}), 0);
 ok('تقريب لخانتين', invTotal({items:[{price:33.333,qty:1}]}), 33.33);
 ok('فاتورة بدون بنود = صفر', invTotal({items:[]}), 0);
 ok('إجمالي البنود invSub', invSub({items:[{price:120,qty:3},{price:80,qty:2}]}), 520);
 /* دفع */
 const s2=emptyState(); s2.pays=[{invoice:7,amt:60}];
 ok('المتبقي بعد دفعة جزئية', invDue(s2,{id:7,items:[{price:100,qty:1}]}), 40);
 s2.pays=[{invoice:7,amt:100}];
 ok('المتبقي بعد دفع كامل', invDue(s2,{id:7,items:[{price:100,qty:1}]}), 0);
 s2.pays=[{invoice:7,amt:100},{invoice:7,amt:50}];
 ok('دفعتين على نفس الفاتورة', invDue(s2,{id:7,items:[{price:100,qty:1}]}), -50);
 /* عضوية */
 const s3=emptyState();
 s3.ctTypes=[{id:1,name:'عضوية',kind:'عضوية',disExam:10,disLab:20,disAsh:15,disRoom:15,disSurg:5,disPharm:5,disMeal:10,caps:{}}];
 s3.subs=[{id:1,patient:5,type:1,status:'active',start:'2026-01-01',end:'2027-01-01',paid:0}];
 const v3={id:0,patient:5,date:'2026-12-15',items:[{name:'كشف عيادة',price:1000,qty:1}],disc:0};
 const d3=ctDiscCalc(s3,v3);
 ok('خصم عضوية على الكشف 10%', d3?d3.amt:-1, 100);
 const v3b={id:0,patient:5,date:'2026-12-15',items:[{name:'تحليل دم',price:500,qty:1}],disc:0};
 const d3b=ctDiscCalc(s3,v3b);
 ok('خصم عضوية على التحاليل 20%', d3b?d3b.amt:-1, 100);
 s3.subs[0].end='2025-01-01';
 ok('عضوية منتهية = مفيش خصم', ctDiscCalc(s3,v3)?1:0, 0);
 /* مخزون: متوسط مرجّح */
 const s4=emptyState();
 s4.items=[{id:1,name:'صنف',buy:0,sell:10,min:1}];
 s4.moves=[{item:1,type:'in',qty:10,cost:40,date:TODAY()},{item:1,type:'in',qty:10,cost:60,date:TODAY()}];
 ok('المتوسط المرجّح بعد شراءين (40×10 + 60×10)', stockUnitCost(s4,1), 50);
 ok('تكلفة صرف 4 وحدات بالمتوسط', stockCostOf(s4,[{item:1,qty:4}]), 200);
 s4.moves.push({item:1,type:'out',qty:4,date:TODAY()});
 ok('الرصيد بعد الصرف', stockQty(s4,1), 16);
 /* مشتريات */
 ok('إجمالي فاتورة شراء بخصم 10%', purTotal({lines:[{qty:10,buy:40}],discPct:10}), 360);
 ok('إجمالي فاتورة شراء بدون خصم', purTotal({lines:[{qty:10,buy:40}]}), 400);
 /* تقفيل اليوم */
 const s5=emptyState();
 s5.pays=[{date:'2026-12-15',amt:300}];
 s5.refunds=[{date:'2026-12-15',amt:50}];
 s5.prepays=[{date:'2026-12-15',amt:100,method:'cash'}];
 const c5=cashIn(s5,'2026-12-15');
 ok('صافي الدرج = 300 + 100 − 50', c5.net, 350);
 ok('إجمالي الداخل', c5.gross, 400);
 /* حالات حدّية */
 ok('كمية عشرية', invTotal({items:[{price:100,qty:0.5}]}), 50);
 ok('سعر سالب بيتصفّر', invTotal({items:[{price:-100,qty:1}]}), 0);
 ok('فاتورة بخصم أكبر من الإجمالي = صفر', invTotal({items:[{price:100,qty:1}],disc:500}), 0);
 /* اعتماد المصروف */
 const s6=emptyState();
 s6.expenses=[{date:'2026-12-15',amt:8000,cat:1,approved:false},{date:'2026-12-15',amt:2000,cat:1}];
 ok('المصروف غير المعتمد ما يتحسبش', expSplit(s6,e=>e.date==='2026-12-15').cash, 2000);
 s6.expenses[0].approved=true;
 ok('بعد الاعتماد يتحسب', expSplit(s6,e=>e.date==='2026-12-15').cash, 10000);
 const mn=moneyNum('abc','مبلغ'); ok('نص مكان رقم مرفوض', mn.ok?1:0, 0);
 const mn2=moneyNum('-5','مبلغ'); ok('مبلغ سالب مرفوض', mn2.ok?1:0, 0);
 return R.join('\n');
})()
`;
const out = await b.ev(CASES);
console.log(typeof out === 'string' ? out : JSON.stringify(out));
const lines = String(out).split('\n').filter(x => /^[✔✖]/.test(x));
const pass = lines.filter(x => x.startsWith('✔')).length;
console.log('\n===== النتيجة: ' + pass + '/' + lines.length + ' نجح · ' + (lines.length - pass) + ' فشل =====');
try { ch.kill('SIGKILL'); } catch (e) { }
try { srv.kill('SIGKILL'); } catch (e) { }
try { fs.rmSync(TMP, { recursive: true, force: true }); fs.rmSync(PROF, { recursive: true, force: true }); } catch (e) { }
process.exit(pass === lines.length && lines.length > 15 ? 0 : 1);
