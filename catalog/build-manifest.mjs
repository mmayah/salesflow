#!/usr/bin/env node
/**
 * يبني docs/apps/manifest.json من:
 *   1) إصدارات GitHub (النسخ والتواريخ والأحجام ولينكات التحميل) — أوتوماتيك
 *   2) catalog/notes.json (الوصف، الناقص، اللي جاي، والتغييرات المكتوبة بالعربي)
 *
 * التشغيل:  node catalog/build-manifest.mjs
 * في الـWorkflow بيشتغل لوحده مع كل إصدار جديد أو تعديل في catalog/.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const NOTES = JSON.parse(readFileSync(join(ROOT, 'catalog/notes.json'), 'utf8'));
const OUT = join(ROOT, 'docs/apps/manifest.json');
const VERSIONS = join(ROOT, 'docs/dl/myapps-versions.json');
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const MAX_HISTORY = 20;

const IGNORE_BODY = [
  /^رقم النسخة داخل البرنامج/,
  /^آخر تعديل:/,
  /^نسخة ويندوز/,
  /^نسخة موقعة بتوقيع/,
  /^تطبيق أندرويد لمستشفى/,
  /^تطبيق أندرويد لبرنامج/,
  /^نسخة ويندوز مبنية/,
  /^تطبيق أندرويد لبرنامج/,
  /^الإصدار /,
  /^\(/,
];

async function api(path) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'myapps-catalog' };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`${path} -> ${res.status} ${res.statusText}`);
  return res.json();
}

async function allReleases(repo) {
  const out = [];
  for (let page = 1; page <= 10; page++) {
    const batch = await api(`/repos/${repo}/releases?per_page=100&page=${page}`);
    out.push(...batch);
    if (batch.length < 100) break;
  }
  const seen = new Set();
  return out.filter((r) => !r.draft && !seen.has(r.tag_name) && seen.add(r.tag_name));
}

const num = (s) => {
  const m = String(s).match(/\d+(?:\.\d+)*/g);
  return m ? m.map((x) => x.split('.').map(Number)) : [];
};
function cmpVersion(a, b) {
  const pa = num(a), pb = num(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || [], y = pb[i] || [];
    for (let j = 0; j < Math.max(x.length, y.length); j++) {
      const d = (x[j] || 0) - (y[j] || 0);
      if (d) return d;
    }
  }
  return 0;
}

function versionOf(release, prefix, assetName) {
  // اسم الملف أدق من الـtag (زي cafe-v335 اللي جواه 1.1.0)
  if (assetName) {
    const m = assetName.match(/(\d+(?:\.\d+){1,3})/);
    if (m) return m[1];
  }
  const m = String(release.tag_name).match(/(\d+(?:\.\d+){1,3})/);
  if (m) return m[1];
  return release.tag_name.slice(prefix.length).replace(/^v/, '');
}

function pickAsset(release, match) {
  const assets = release.assets || [];
  const hits = assets.filter((a) => a.name.includes(match) && !/\.(blockmap|yml|sha256)$/i.test(a.name));
  if (!hits.length) return null;
  // أصغر ملف مطابق (التحديث الصغير قبل الحزمة الكاملة مثلًا) مع تفضيل exe/apk
  hits.sort((a, b) => a.size - b.size);
  return hits[0];
}

function bodyChanges(body) {
  if (!body) return null;
  const lines = body.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const bullets = [];
  for (const line of lines) {
    if (IGNORE_BODY.some((re) => re.test(line))) continue;
    const m = line.match(/^[-•·*]\s*(.+)$/);
    if (m) bullets.push(m[1].replace(/\s+/g, ' ').trim());
  }
  if (bullets.length) return bullets;
  const plain = lines.filter((l) => !IGNORE_BODY.some((re) => re.test(l)));
  if (plain.length === 1 && plain[0].length > 25 && !/^\d+\.\d+/.test(plain[0])) {
    return plain[0].split(/\s*·\s*/).filter((s) => s.length > 12);
  }
  return null;
}

function resolveDownload(spec, releases) {
  const pool = releases.filter((r) => r.tag_name.startsWith(spec.prefix));
  if (!pool.length) return null;
  pool.sort((a, b) => cmpVersion(versionOf(b, spec.prefix), versionOf(a, spec.prefix)));
  for (const rel of pool) {
    const asset = pickAsset(rel, spec.asset);
    if (!asset) continue;
    return {
      label: spec.label || asset.name,
      url: asset.browser_download_url,
      size: asset.size,
      version: versionOf(rel, spec.prefix, asset.name),
      date: (rel.published_at || '').slice(0, 10),
      tag: rel.tag_name,
    };
  }
  return null;
}

async function headSize(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow' });
    const len = res.headers.get('content-length');
    return res.ok && len ? Number(len) : null;
  } catch {
    return null;
  }
}

const repos = {};
async function releasesFor(repo) {
  if (!repos[repo]) repos[repo] = await allReleases(repo);
  return repos[repo];
}

const apps = [];
for (const app of NOTES.apps) {
  const out = {
    id: app.id,
    name_ar: app.name_ar,
    name_en: app.name_en || '',
    section: app.section,
    icon: app.icon || '📦',
    desc: app.desc || '',
    web: app.web || '',
    links: (app.extra_links || []).slice(),
    downloads: [],
    version: '',
    date: '',
    size: null,
    release_count: 0,
    history: [],
    open: app.open || [],
    next: app.next || [],
  };

  if (app.release) {
    const rels = await releasesFor(app.release.repo);
    const pool = rels.filter((r) => r.tag_name.startsWith(app.release.prefix));
    out.release_count = pool.length;
    const main = resolveDownload(app.release, rels);
    if (main) {
      out.downloads.push(main);
      out.version = main.version;
      out.date = main.date;
      out.size = main.size;
    }
    for (const extra of app.extra_downloads || []) {
      const spec = { ...extra.release, label: extra.label || extra.release.label };
      const d = resolveDownload(spec, rels);
      if (d) out.downloads.push(d);
    }
    const bodySources = [app.release.prefix, ...(app.release.body_from || [])];
    const bodyByVersion = new Map();
    for (const rel of rels) {
      const pref = bodySources.find((p) => rel.tag_name.startsWith(p));
      if (!pref) continue;
      const v = versionOf(rel, pref);
      const c = bodyChanges(rel.body);
      if (c && c.length && !bodyByVersion.has(v)) bodyByVersion.set(v, c);
    }
    // السجل: آخر ٢٠ إصدار، مع التغييرات من الملاحظات أو من نص الإصدار
    pool.sort((a, b) => cmpVersion(versionOf(b, app.release.prefix), versionOf(a, app.release.prefix)));
    const seen = new Set();
    for (const rel of pool.slice(0, MAX_HISTORY)) {
      const asset = pickAsset(rel, app.release.asset) || (rel.assets || [])[0];
      const version = versionOf(rel, app.release.prefix, asset && asset.name);
      if (seen.has(version)) continue;
      seen.add(version);
      const changes =
        (app.changes_by_version && app.changes_by_version[version]) ||
        bodyByVersion.get(version) ||
        bodyChanges(rel.body) ||
        null;
      out.history.push({
        version,
        date: (rel.published_at || '').slice(0, 10),
        changes,
        url: rel.html_url,
      });
    }
  }

  if (app.apk) {
    const size = await headSize(app.apk.url);
    out.downloads.push({
      label: app.apk.label || 'تطبيق أندرويد',
      url: app.apk.url,
      size,
      version: app.apk.version,
      date: app.apk.date || '',
    });
    if (!out.version) {
      out.version = app.apk.version;
      out.date = app.apk.date || '';
      out.size = size;
    }
  }

  if (app.history && app.history.length) {
    const extra = app.history.filter((h) => !out.history.some((x) => x.version === h.version));
    out.history = [...out.history, ...extra].sort((a, b) => cmpVersion(b.version, a.version));
  }
  const documented = out.history.filter((h) => h.changes && h.changes.length);
  const merged = out.history.slice(0, 3);
  for (const h of documented) if (!merged.some((x) => x.version === h.version)) merged.push(h);
  merged.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || cmpVersion(b.version, a.version));
  out.history = merged.slice(0, MAX_HISTORY);
  out.documented = out.history.filter((h) => h.changes && h.changes.length).length;
  if (!out.version && app.version) {
    out.version = app.version;
    out.date = app.date || '';
  }

  apps.push(out);
}

const sectionOrder = NOTES.sections.map((s) => s.id);
apps.sort((a, b) => sectionOrder.indexOf(a.section) - sectionOrder.indexOf(b.section));

const manifest = {
  schema: 1,
  generated_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
  source: 'https://github.com/mmayah/salesflow/releases + catalog/notes.json',
  sections: NOTES.sections,
  self: null,
  apps,
};

if (existsSync(VERSIONS)) {
  try {
    const v = JSON.parse(readFileSync(VERSIONS, 'utf8'));
    manifest.self = {
      version: v.latest,
      url: v.apk || (v.versions && v.versions[0] && v.versions[0].url) || '',
      size: v.size || null,
      sha256: v.sha256 || '',
      date: (v.updated || '').slice(0, 10),
    };
  } catch (e) {
    console.error('myapps-versions.json غير مقروء:', e.message);
  }
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

const withChanges = apps.reduce((n, a) => n + a.documented, 0);
const dl = apps.reduce((n, a) => n + a.downloads.length, 0);
console.log(`apps=${apps.length} downloads=${dl} documented_versions=${withChanges}`);
for (const a of apps) {
  console.log(
    `  ${a.id.padEnd(15)} v${(a.version || '-').padEnd(10)} ${a.date || '-'.padEnd(10)} ` +
      `dl=${a.downloads.length} releases=${a.release_count} history=${a.history.length}`
  );
}
