'use strict';
// Verschluesselter Passwort-Tresor: Master-Passwort -> scrypt -> AES-256-GCM.
// Auf der Platte liegt nur der verschluesselte Block, nie Klartext, nie das Master-Passwort.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);

const PARAMS = { N: 1 << 17, r: 8, p: 1 }; // ~128 MB RAM, macht Brute-Force sehr teuer
const MAXMEM = 256 * 1024 * 1024;
const AAD = Buffer.from('mein-browser-vault-v1');

let file = null;
let key = null;       // abgeleiteter Schluessel, nur im RAM solange entsperrt
let salt = null;
let entries = null;
let failCount = 0;
let lockedUntil = 0;

function init(userDataDir) { file = path.join(userDataDir, 'vault.bin'); }
const exists = () => fs.existsSync(file);
const isUnlocked = () => key !== null;

async function derive(password, s, p = PARAMS) {
  return scrypt(Buffer.from(password, 'utf8'), s, 32, { N: p.N, r: p.r, p: p.p, maxmem: MAXMEM });
}

function writeVault() {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(AAD);
  const ct = Buffer.concat([c.update(JSON.stringify({ entries }), 'utf8'), c.final()]);
  const doc = { v: 1, kdf: 'scrypt', ...PARAMS, salt: salt.toString('base64'), iv: iv.toString('base64'),
    tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') };
  const tmp = file + '.tmp';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(doc));
  fs.renameSync(tmp, file);
}

async function create(password) {
  if (exists()) throw new Error('Tresor existiert bereits');
  if (typeof password !== 'string' || password.length < 10) throw new Error('Master-Passwort: mindestens 10 Zeichen');
  salt = crypto.randomBytes(32);
  key = await derive(password, salt);
  entries = [];
  writeVault();
}

async function unlock(password) {
  const wait = lockedUntil - Date.now();
  if (wait > 0) throw new Error(`Bitte ${Math.ceil(wait / 1000)} s warten`);
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const s = Buffer.from(doc.salt, 'base64');
  const k = await derive(String(password || ''), s, { N: doc.N, r: doc.r, p: doc.p });
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', k, Buffer.from(doc.iv, 'base64'));
    d.setAAD(AAD);
    d.setAuthTag(Buffer.from(doc.tag, 'base64'));
    const pt = Buffer.concat([d.update(Buffer.from(doc.ct, 'base64')), d.final()]);
    entries = JSON.parse(pt.toString('utf8')).entries;
    key = k; salt = s; failCount = 0;
  } catch (e) {
    k.fill(0);
    failCount++;
    lockedUntil = Date.now() + Math.min(30000, 1000 * failCount);
    throw new Error('Falsches Master-Passwort');
  }
}

function lock() {
  if (key) key.fill(0);
  key = null; entries = null; salt = null;
}

function need() { if (!key) throw new Error('Tresor ist gesperrt'); }
const list = () => { need(); return entries.map(({ id, site, user, notes, updated }) => ({ id, site, user, notes, updated })); };
const reveal = (id) => { need(); const e = entries.find((x) => x.id === id); return e ? e.pass : null; };
function save(e) {
  need();
  const clean = { id: e.id || crypto.randomUUID(), site: String(e.site || '').slice(0, 200), user: String(e.user || '').slice(0, 200),
    pass: String(e.pass || '').slice(0, 500), notes: String(e.notes || '').slice(0, 2000), updated: Date.now() };
  const i = entries.findIndex((x) => x.id === clean.id);
  if (i >= 0) { if (!e.pass) clean.pass = entries[i].pass; entries[i] = clean; } else entries.push(clean);
  writeVault();
  return clean.id;
}
// Sammel-Import (z. B. aus Chrome-CSV): gleiche Seite + gleicher Benutzer wird aktualisiert bzw. uebersprungen
function importMany(rows) {
  need();
  let added = 0, updated = 0, skipped = 0;
  for (const r of (Array.isArray(rows) ? rows : []).slice(0, 20000)) {
    const site = normSite(r && r.site), user = String((r && r.user) || '').slice(0, 200), pass = String((r && r.pass) || '').slice(0, 500);
    if (!site || !pass) { skipped++; continue; }
    const e = entries.find((x) => normSite(x.site) === site && x.user === user);
    if (e) { if (e.pass === pass) { skipped++; continue; } e.pass = pass; e.updated = Date.now(); updated++; continue; }
    entries.push({ id: crypto.randomUUID(), site: site.slice(0, 200), user, pass, notes: String((r && r.notes) || '').slice(0, 2000), updated: Date.now() });
    added++;
  }
  if (added || updated) writeVault();
  return { added, updated, skipped };
}
function remove(id) { need(); entries = entries.filter((x) => x.id !== id); writeVault(); }

// ---- Hilfen fuer Autofill / Passwortpruefung (Passwoerter verlassen nie den Hauptprozess ausser fuer die passende Webseite)
const normSite = (s) => String(s || '').toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '').replace(/^www\./, '');
const siteMatches = (site, host) => { const s = normSite(site), h = normSite(host); return !!s && (h === s || h.endsWith('.' + s)); };
function findForHost(host) { need(); return entries.filter((e) => siteMatches(e.site, host)).map((e) => ({ id: e.id, user: e.user })); }
function getCred(id, host) { need(); const e = entries.find((x) => x.id === id); return e && siteMatches(e.site, host) ? { user: e.user, pass: e.pass } : null; }
function upsert(host, user, pass) {
  need();
  const h = normSite(host);
  const e = entries.find((x) => normSite(x.site) === h && x.user === user);
  if (e) { if (e.pass === pass) return 'same'; e.pass = pass; e.updated = Date.now(); writeVault(); return 'updated'; }
  save({ site: h, user, pass, notes: '' });
  return 'new';
}
function audit() {
  need();
  const count = {};
  entries.forEach((e) => { count[e.pass] = (count[e.pass] || 0) + 1; });
  return entries.map((e) => {
    const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(e.pass)).length;
    return { id: e.id, weak: e.pass.length < 10 || classes < 2, dup: count[e.pass] > 1 };
  });
}

module.exports = { init, exists, isUnlocked, create, unlock, lock, list, reveal, save, importMany, remove, findForHost, getCred, upsert, audit };
