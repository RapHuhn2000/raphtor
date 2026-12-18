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
const TYPES = ['newtab', 'pagescript', 'page']; // page: eigene Seite (Werkzeug), per "Öffnen" im Tab // newtab: eigene Startseite; pagescript: kleines Skript, das in Webseiten (z. B. Videoseiten) laeuft
// Rechte, die ein Add-On in der manifest.json anfordern kann (der Nutzer sieht sie vor dem Installieren)
const PERMS = { bookmarks: 'Lesezeichen lesen', history: 'Verlauf lesen', tabs: 'Offene Tabs sehen und wechseln', clipboard: 'In die Zwischenablage schreiben', popup: 'Ein eigenes kleines Fenster öffnen (z. B. Bild in Bild)', notifications: 'Benachrichtigungen anzeigen', network: 'Daten von bestimmten Webseiten laden', lan: 'Mit Geräten in deinem Heimnetz sprechen (z. B. Pi-hole), nur an Adressen, die du eingibst', claude: 'Claude erlauben, deinen Browser auf von dir freigegebenen Seiten zu bedienen (nie den Passwortmanager)', zoom: 'Die Vergrößerung der Seite ändern (Strg + Mausrad)', capture: 'Ein Bild der sichtbaren Seite aufnehmen (für Screenshots)', design: 'Das Aussehen von Raphtor ändern (Farben und kleine Animationen der Oberfläche und Startseite)', serial: 'Auf serielle Anschlüsse (COM-Ports) zugreifen, nur nach deiner Auswahl im Fenster' };
const hostsOf = (m) => (m && Array.isArray(m.hosts) ? m.hosts.filter((p) => typeof p === 'string' && p !== '*' && PATTERN.test(p)).slice(0, 20) : []);
const permsOf = (m) => (m && Array.isArray(m.permissions) ? [...new Set(m.permissions.filter((p) => Object.prototype.hasOwnProperty.call(PERMS, p)))] : []);
const PATTERN = /^(\*|(\*\.)?[a-z0-9]([a-z0-9.-]*[a-z0-9])?)$/i;
const matchesOf = (m) => (m && Array.isArray(m.matches) && m.matches.length ? m.matches.filter((p) => typeof p === 'string' && PATTERN.test(p)).slice(0, 30) : ['*']);
function hostMatches(patterns, host) {
  host = String(host || '').toLowerCase();
  return patterns.some((p) => { p = p.toLowerCase().replace(/^\*\./, ''); return p === '*' || host === p || host.endsWith('.' + p); });
}
const entryOf = (m) => (m && m.type === 'pagescript' ? m.script : m && m.page);
const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
const FILE = /^([\w-]+\/)*[\w-]+\.(html|js|css|json|png|jpg|svg|webp)$/i; // ohne ".." und ohne Punkt-Ordner
const MAX_FILE = 2 * 1024 * 1024;
const MAX_FILES = 60;
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', webp: 'image/webp' };
// Nur eigene Skripte, keine Verbindungen nach aussen (Bilder ausgenommen)
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: http: data:; font-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'";

// Mit dem Recht "network" duerfen Add-On-Seiten zusaetzlich zu den eingetragenen "hosts" Verbindungen aufbauen (z. B. ein Mehrspieler-Server)
function cspFor(m) {
  const hosts = permsOf(m).includes('network') && m.type === 'page' ? hostsOf(m) : [];
  if (!hosts.length) return CSP;
  const extra = hosts.map((h) => 'https://' + h + ' wss://' + h).join(' ');
  return CSP.replace("connect-src 'self'", "connect-src 'self' " + extra);
}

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
    return m && m.id === id && TYPES.includes(m.type) && FILE.test(entryOf(m)) ? m : null;
  } catch (e) { return null; }
}
function installed() {
  let names = [];
  try { names = fs.readdirSync(dir); } catch (e) { /* noch nichts installiert */ }
  return names.map(manifest).filter(Boolean);
}
// Optionale Einstellungsseite eines Add-Ons (manifest "options": "options.html"), per Knopf "Einstellen" im Tab
const optionsUrl = (id) => { const m = manifest(id); return m && typeof m.options === 'string' && FILE.test(m.options) && /\.html$/i.test(m.options) ? `${SCHEME}://${id}/${m.options}` : null; };
// Optionale Anleitung (manifest "help": "help.json"), gezeigt als Info-Knopf in der Add-On-Liste: { title, sections: [{ h, p, code }] }, nur Text
const helpOf = (id) => {
  const m = manifest(id); if (!m || typeof m.help !== 'string' || !FILE.test(m.help) || !/\.json$/i.test(m.help)) return null;
  try {
    const j = JSON.parse(fs.readFileSync(path.join(dir, m.id, m.help), 'utf8')); const s = (v, n) => String(v == null ? '' : v).slice(0, n);
    return { title: s(j.title, 80), sections: (Array.isArray(j.sections) ? j.sections : []).slice(0, 30).map((x) => ({ h: s(x && x.h, 100), p: s(x && x.p, 1500), code: s(x && x.code, 600) })) };
  } catch (e) { return null; }
};
const pageUrl = (id) => { const m = manifest(id); return m && (m.type === 'newtab' || m.type === 'page') ? `${SCHEME}://${id}/${m.page}` : null; };
// Code der eingeschalteten Seiten-Skripte (laeuft isoliert in der Webseite, ohne Zugriff auf den Browser)
function scriptsFor(ids) { // Liste mit Code, Seiten-Auswahl (matches) und Rechten
  const out = [];
  for (const id of ids) {
    const m = manifest(id);
    if (!m || m.type !== 'pagescript') continue;
    try {
      const js = fs.readFileSync(path.join(dir, id, m.script), 'utf8');
      let css = ''; if (m.style && FILE.test(m.style)) css = fs.readFileSync(path.join(dir, id, m.style), 'utf8');
      out.push({ id, js, css, matches: matchesOf(m), perms: permsOf(m) });
    } catch (e) { /* Datei fehlt: ueberspringen */ }
  }
  return out;
}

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
    if (rel === '__raphtor.css' || rel === '__raphtor.js') {
      return new Response(fs.readFileSync(path.join(__dirname, 'addon-shared', rel.replace('__', ''))), { headers: { 'Content-Type': MIME[rel.split('.').pop()], 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
    }
    if (!FILE.test(rel)) return notFound();
    const file = rel === 'seed.json' ? path.join(dir, m.id + '.seed.json') : path.join(dir, m.id, rel);
    const body = fs.readFileSync(file);
    let out = body;
    if (/\.html$/i.test(rel) && ((rel === m.page && (m.type === 'newtab' || m.type === 'page')) || (rel === m.options && optionsUrl(m.id)))) { // Design und Raptor fuer jedes Add-On
      const tag = '<link rel="stylesheet" href="/__raphtor.css"><script src="/__raphtor.js" data-logo="' + (m.type === 'newtab' ? '1' : '0') + '"></script>';
      const html = body.toString('utf8'); out = Buffer.from(/<\/head>/i.test(html) ? html.replace(/<\/head>/i, tag + '</head>') : tag + html, 'utf8');
    }
    return new Response(out, { headers: { 'Content-Type': MIME[rel.split('.').pop().toLowerCase()], 'Content-Security-Policy': cspFor(m), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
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
    description: String(a.description || '').slice(0, 300), author: String(a.author || '').slice(0, 40), category: String(a.category || '').slice(0, 40),
    permissions: permsOf(a), matches: matchesOf(a), hosts: hostsOf(a), minVersion: String(a.minVersion || '0.0.0'), needsUpdate: newer(a.minVersion || '0.0.0', appVersion), files: a.files,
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
    if (m.id !== id || !TYPES.includes(m.type) || !FILE.test(entryOf(m)) || !fs.existsSync(path.join(tmp, entryOf(m)))) throw new Error('Ungültiges Add-On');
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

const isNewtabUrl = (u) => { try { const x = new URL(u); return x.protocol === SCHEME + ':' && (manifest(x.hostname) || {}).type === 'newtab'; } catch (e) { return false; } };
module.exports = { helpOf, optionsUrl, hostsOf, PERMS, permsOf, matchesOf, hostMatches, isNewtabUrl, scriptsFor, SCHEME, register, init, handle, catalog, installed, manifest, pageUrl, writeSeed, install, remove, newer };
