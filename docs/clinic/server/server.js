#!/usr/bin/env node
/* ============================================================
   نظام إدارة العيادة — سيرفر العيادة المحلي (بدون أي مكتبات خارجية)
   يشغّل البرنامج على شبكة العيادة ويحفظ كل البيانات على الجهاز ده.
   التشغيل:  node server.js     (أو دبل كليك على start.bat في ويندوز)
   ============================================================ */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = __dirname;
const PUB = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
const BK = path.join(DATA, 'backups');
const PORT = Number(process.env.PORT || 8080);

fs.mkdirSync(BK, { recursive: true });

let state = null;
let version = 0;
let lastSave = null;

function emptyState() {
  return { clinic: {}, settings: {}, patients: [], appts: [], visits: [], drugs: [], users: [], audit: [], cx: {} };
}
function loadState() {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(DATA, 'state.json'), 'utf8'));
    state = Object.assign(emptyState(), j.state || {});
    version = j.version || 1;
    lastSave = j.savedAt || null;
  } catch (e) {
    state = emptyState();
    version = 0;
  }
}
function saveState() {
  const tmp = path.join(DATA, 'state.json.tmp');
  const payload = JSON.stringify({ version: version, savedAt: new Date().toISOString(), state: state });
  fs.writeFileSync(tmp, payload);
  fs.renameSync(tmp, path.join(DATA, 'state.json'));
  lastSave = new Date().toISOString();
}
function backup(tag) {
  try {
    const name = 'state-' + new Date().toISOString().replace(/[:.]/g, '-') + (tag ? '-' + tag : '') + '.json';
    fs.writeFileSync(path.join(BK, name), JSON.stringify({ version: version, savedAt: new Date().toISOString(), state: state }));
    const files = fs.readdirSync(BK).filter(f => f.endsWith('.json')).sort();
    while (files.length > 40) fs.unlinkSync(path.join(BK, files.shift()));
  } catch (e) { console.error('backup failed', e.message); }
}

/* ---------------- merge: آخر تعديل بيكسب ---------------- */
const ts = r => Date.parse((r && (r.updatedAt || r.createdAt || r.ts)) || 0) || 0;
function mergeList(a, b) {
  const m = new Map();
  (a || []).forEach(r => { if (r && r.id) m.set(r.id, r); });
  (b || []).forEach(r => {
    if (!r || !r.id) return;
    const cur = m.get(r.id);
    if (!cur || ts(r) >= ts(cur)) m.set(r.id, r);
  });
  return Array.from(m.values());
}
function mergePatients(oldList, newList) {
  const m = new Map();
  (oldList || []).forEach(p => { if (p && p.id) m.set(p.id, p); });
  (newList || []).forEach(p => {
    if (!p || !p.id) return;
    const cur = m.get(p.id) || {};
    const merged = Object.assign({}, cur, p);
    // الحقول الطبية متتمسحش لو الجهاز اللي بعت مش معاه مفتاح طبي
    if (!('chronic' in p) && 'chronic' in cur) merged.chronic = cur.chronic;
    if (!('allergy' in p) && 'allergy' in cur) merged.allergy = cur.allergy;
    if (!('notes' in p) && 'notes' in cur) merged.notes = cur.notes;
    m.set(p.id, merged);
  });
  return Array.from(m.values());
}
function applyPush(incoming, withMed) {
  if (!incoming) return;
  state.clinic = Object.assign({}, state.clinic, incoming.clinic || {});
  state.settings = Object.assign({}, state.settings, incoming.settings || {});
  state.patients = mergePatients(state.patients, incoming.patients);
  state.appts = mergeList(state.appts, incoming.appts);
  state.drugs = mergeList(state.drugs, incoming.drugs);
  state.users = mergeList(state.users, incoming.users);
  state.audit = mergeList(state.audit, incoming.audit).sort((a, b) => ts(b) - ts(a)).slice(0, 5000);
  if (withMed) {
    state.visits = mergeList(state.visits, incoming.visits);
    state.cx = Object.assign({}, state.cx, incoming.cx || {});
  }
  version++;
  saveState();
}
function publicState(withMed) {
  const out = {
    clinic: state.clinic, settings: state.settings, patients: state.patients,
    appts: state.appts, drugs: state.drugs, users: state.users, audit: state.audit
  };
  if (withMed) { out.visits = state.visits; out.cx = state.cx; }
  return out;
}

/* ---------------- HTTP ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2'
};
function send(res, code, body, type) {
  res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 40 * 1024 * 1024) { reject(new Error('too big')); req.destroy(); } chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
function lanAddresses() {
  const out = [];
  const ifs = os.networkInterfaces();
  Object.keys(ifs).forEach(name => {
    (ifs[name] || []).forEach(i => { if (i.family === 'IPv4' && !i.internal) out.push({ name, address: i.address }); });
  });
  return out;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(url.pathname);

  try {
    if (p === '/api/health') {
      return send(res, 200, { ok: true, app: 'clinic', version: version, savedAt: lastSave, devices: clients.size });
    }
    if (p === '/api/state' && req.method === 'GET') {
      const withMed = url.searchParams.get('med') === '1';
      return send(res, 200, { version: version, savedAt: lastSave, state: publicState(withMed) });
    }
    if (p === '/api/state' && req.method === 'POST') {
      const raw = await readBody(req);
      let body;
      try { body = JSON.parse(raw); } catch (e) { return send(res, 400, { ok: false, error: 'bad json' }); }
      applyPush(body.state, !!body.med);
      return send(res, 200, { ok: true, version: version });
    }
    if (p === '/api/backup') {
      backup('manual');
      return send(res, 200, { ok: true, dir: BK });
    }
    if (p === '/api/info') {
      return send(res, 200, {
        ok: true, version: version, savedAt: lastSave,
        urls: lanAddresses().map(a => 'http://' + a.address + ':' + PORT + '/'),
        port: PORT, backups: fs.readdirSync(BK).filter(f => f.endsWith('.json')).length
      });
    }
    if (p === '/join') {
      const urlsJson = JSON.stringify(lanAddresses().map(a => 'http://' + a.address + ':' + PORT + '/'));
      const qrjs = fs.readFileSync(path.join(PUB, 'qrcode.js'), 'utf8');
      const html = fs.readFileSync(path.join(PUB, 'join.html'), 'utf8')
        .replace('__URLS__', () => urlsJson)
        .replace('__QRJS__', () => qrjs);
      return send(res, 200, html, 'text/html; charset=utf-8');
    }

    // static files
    let file = p === '/' ? '/index.html' : p;
    const full = path.join(PUB, path.normalize(file).replace(/^(\.\.[\/\\])+/, ''));
    if (!full.startsWith(PUB) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      return send(res, 404, 'not found', 'text/plain; charset=utf-8');
    }
    const type = MIME[path.extname(full).toLowerCase()] || 'application/octet-stream';
    const buf = fs.readFileSync(full);
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
    res.end(buf);
  } catch (e) {
    console.error(e);
    send(res, 500, { ok: false, error: String(e && e.message || e) });
  }
});

// عدّاد الأجهزة المتصلة (للعرض بس)
const clients = new Set();

loadState();
backup('start');
if (!fs.existsSync(path.join(DATA, 'state.json'))) saveState();

server.listen(PORT, '0.0.0.0', () => {
  const urls = lanAddresses();
  console.log('\n==============================================');
  console.log('  نظام إدارة العيادة — السيرفر شغال');
  console.log('==============================================');
  console.log('  على الجهاز ده:   http://localhost:' + PORT + '/');
  urls.forEach(a => console.log('  من الأجهزة التانية: ' + 'http://' + a.address + ':' + PORT + '/'));
  console.log('  صفحة الانضمام (فيها QR):  /join');
  console.log('  البيانات: ' + path.join(DATA, 'state.json'));
  console.log('  النسخ الاحتياطية: ' + BK);
  console.log('  ما تقفلش الشاشة السودة دي — دي السيرفر.');
  console.log('==============================================\n');
});

// نسخة احتياطية تلقائية كل 15 دقيقة + عند الإغلاق
setInterval(() => { if (version) backup('auto'); }, 15 * 60 * 1000);
process.on('SIGINT', () => { backup('exit'); console.log('\nتم حفظ نسخة احتياطية. السيرفر وقف.'); process.exit(0); });
process.on('SIGTERM', () => { backup('exit'); process.exit(0); });
