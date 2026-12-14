'use strict';
// Add-Ons: kleine Erweiterungen im eigenen Format. Sie kommen nur aus dem Add-On-Verzeichnis auf GitHub,
// jede Datei wird per SHA-256 geprueft. Ausgeliefert werden sie unter raphtor-addon://<id>/ und haben
// keinen Zugriff auf die inneren Funktionen des Browsers.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { protocol } = require('electron');

const SCHEME = 'raphtor-addon';
const INDEX_URL = 'https://raw.githubusercontent.com/RapHuhn2000/raphtor/main/addons/index.json';
const TYPES = ['newtab'];
const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
const FILE = /^([\w-]+\/)*[\w-]+\.(html|js|css|json|png|jpg|svg|webp)$/i; // ohne ".." und ohne Punkt-Ordner
const MAX_FILE = 2 * 1024 * 1024;
const MAX_FILES = 60;
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', webp: 'image/webp' };
// Nur eigene Skripte, keine Verbindungen nach aussen (Bilder ausgenommen)
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: http: data:; font-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'";

let dir = '', indexUrl = INDEX_URL, fetcher = null, appVersion = '0.0.0';

// Muss vor app "ready" laufen
function register() {
  protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
}
function init(o) { dir = o.dir; fetcher = o.fetch; appVersion = o.version; if (o.indexUrl) indexUrl = o.indexUrl; }

const newer = (a, b) => {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};

function manifest(id) {
  if (!ID.test(String(id))) return null;
  try {
    const m = JSON.parse(fs.readFileSync(path.join(dir, id, 'manifest.json'), 'utf8'));
    return m && m.id === id && TYPES.includes(m.type) && FILE.test(m.page) ? m : null;
  } catch (e) { return null; }
}
function installed() {
  let names = [];
  try { names = fs.readdirSync(dir); } catch (e) { /* noch nichts installiert */ }
  return names.map(manifest).filter(Boolean);
}
const pageUrl = (id) => { const m = manifest(id); return m ? `${SCHEME}://${id}/${m.page}` : null; };

// Startdaten fuer ein Add-On (z. B. die bisherigen Kacheln), lesbar als /seed.json
function writeSeed(id, data) {
  if (!ID.test(id)) return;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, id + '.seed.json'), JSON.stringify(data));
}

function handle(request) {
  const notFound = () => new Response('Nicht gefunden', { status: 404 });
  try {
    const u = new URL(request.url);
    const m = manifest(u.hostname);
    if (!m) return notFound();
    const rel = decodeURIComponent(u.pathname).replace(/^\//, '') || m.page;
    if (!FILE.test(rel)) return notFound();
    const file = rel === 'seed.json' ? path.join(dir, m.id + '.seed.json') : path.join(dir, m.id, rel);
    const body = fs.readFileSync(file);
    return new Response(body, { headers: { 'Content-Type': MIME[rel.split('.').pop().toLowerCase()], 'Content-Security-Policy': CSP, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  } catch (e) { return notFound(); }
}

async function download(url, max) {
  const r = await fetcher(url, { cache: 'no-store' });
  if (!r.ok) throw new Error('Download fehlgeschlagen (' + r.status + ')');
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > max) throw new Error('Datei zu groß');
  return buf;
}

async function catalog() {
  const j = JSON.parse((await download(indexUrl, 512 * 1024)).toString('utf8'));
  return (Array.isArray(j.addons) ? j.addons : []).filter((a) => a && ID.test(a.id) && TYPES.includes(a.type) && Array.isArray(a.files)).map((a) => ({
    id: a.id, type: a.type, name: String(a.name || a.id).slice(0, 60), version: String(a.version || '1.0.0').slice(0, 20),
    description: String(a.description || '').slice(0, 300), author: String(a.author || '').slice(0, 40),
    minVersion: String(a.minVersion || '0.0.0'), needsUpdate: newer(a.minVersion || '0.0.0', appVersion), files: a.files,
  }));
}

async function install(id) {
  const entry = (await catalog()).find((a) => a.id === id);
  if (!entry) throw new Error('Add-On nicht gefunden');
  if (entry.needsUpdate) throw new Error('Braucht Raphtor ' + entry.minVersion);
  if (!entry.files.length || entry.files.length > MAX_FILES) throw new Error('Ungültiges Add-On');
  const tmp = path.join(dir, '.neu-' + id), target = path.join(dir, id);
  fs.rmSync(tmp, { recursive: true, force: true });
  try {
    for (const f of entry.files) {
      const rel = String((f && f.path) || '');
      if (!FILE.test(rel) || rel === 'seed.json') throw new Error('Ungültiger Dateiname im Add-On');
      const buf = await download(new URL(id + '/' + rel, indexUrl).toString(), MAX_FILE);
      if (crypto.createHash('sha256').update(buf).digest('hex') !== String(f.sha256).toLowerCase()) throw new Error('Prüfsumme stimmt nicht: ' + rel);
      fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true });
      fs.writeFileSync(path.join(tmp, rel), buf);
    }
    const m = JSON.parse(fs.readFileSync(path.join(tmp, 'manifest.json'), 'utf8'));
    if (m.id !== id || !TYPES.includes(m.type) || !FILE.test(m.page) || !fs.existsSync(path.join(tmp, m.page))) throw new Error('Ungültiges Add-On');
    fs.rmSync(target, { recursive: true, force: true });
    fs.renameSync(tmp, target);
    return m;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

function remove(id) {
  if (!ID.test(String(id))) return;
  fs.rmSync(path.join(dir, id), { recursive: true, force: true });
  fs.rmSync(path.join(dir, id + '.seed.json'), { force: true });
}

module.exports = { SCHEME, register, init, handle, catalog, installed, manifest, pageUrl, writeSeed, install, remove, newer };
