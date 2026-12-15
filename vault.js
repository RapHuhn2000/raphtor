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
const AAD = Buffer.from('raphtor-vault-v1');
// Kennung frueher angelegter Tresore: sie bleiben lesbar und werden beim Entsperren auf die aktuelle Kennung umgestellt
const AAD_LEGACY = [Buffer.from('6d65696e2d62726f777365722d7661756c742d7631', 'hex')];

let file = null;
let key = null;       // abgeleiteter Schluessel, nur im RAM solange entsperrt
let salt = null;
let entries = null;
let deleted = [];   // Grabsteine: { id, t } fuer den Handy-Abgleich
let devices = [];   // gekoppelte Handys: { id, name, key (Base64), added, last }
let lockHook = null;
let failCount = 0;
let lockedUntil = 0;
let hintText = ''; // Gedaechtnisstuetze, liegt bewusst UNverschluesselt in vault.bin (wird vor dem Entsperren angezeigt)

// ---- Schutz vor Datenverlust: vault.bak (letzter guter Stand), vault-backups/ (je eine Kopie vor jedem Programm-Update), Wiederherstellung bei fehlender Datei
let bakFile = null, prevFile = null, bkDir = null;
const BK_KEEP = 10;
function validDoc(f) {
  try { const d = JSON.parse(fs.readFileSync(f, 'utf8')); return !!(d && d.salt && d.iv && d.tag && d.ct); } catch (e) { return false; }
}
function listBackups() {
  try {
    return fs.readdirSync(bkDir).filter((n) => n.endsWith('.bin')).map((n) => ({ f: path.join(bkDir, n), t: fs.statSync(path.join(bkDir, n)).mtimeMs }))
      .sort((a, b) => b.t - a.t).map((x) => x.f);
  } catch (e) { return []; }
}
function protect(dir, version) {
  const missing = !fs.existsSync(file);
  if (missing || !validDoc(file)) { // Tresor fehlt oder ist beschaedigt: letzte Sicherung zurueckholen statt einen leeren Tresor anzulegen
    const src = [bakFile, prevFile, ...listBackups()].find((f) => fs.existsSync(f) && validDoc(f));
    if (src) {
      if (!missing) fs.renameSync(file, path.join(dir, `vault-beschaedigt-${Date.now()}.bin`)); // beschaedigte Datei bleibt erhalten
      fs.copyFileSync(src, file);
    }
  }
  if (!version || !fs.existsSync(file)) return;
  const verFile = path.join(dir, 'vault.ver');
  let old = ''; try { old = fs.readFileSync(verFile, 'utf8').trim(); } catch (e) { /* erster Start */ }
  if (old === version) return;
  // Programmversion hat sich geaendert (Update): zuerst Sicherung der unveraenderten Tresordatei, erst dann die Version vermerken
  fs.mkdirSync(bkDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  fs.copyFileSync(file, path.join(bkDir, `vault-${old || 'alt'}-${stamp}.bin`));
  listBackups().slice(BK_KEEP).forEach((f) => { try { fs.unlinkSync(f); } catch (e) { /* egal */ } });
  fs.writeFileSync(verFile, version);
}
function init(userDataDir, version) {
  file = path.join(userDataDir, 'vault.bin');
  bakFile = path.join(userDataDir, 'vault.bak'); // Kopie des aktuellen Stands
  prevFile = path.join(userDataDir, 'vault.prev'); // Stand vor der letzten Aenderung
  bkDir = path.join(userDataDir, 'vault-backups');
  try { protect(userDataDir, version); } catch (e) { /* der Schutz darf den Start nie verhindern */ }
}
const exists = () => fs.existsSync(file);
const isUnlocked = () => key !== null;

async function derive(password, s, p = PARAMS) {
  return scrypt(Buffer.from(password, 'utf8'), s, 32, { N: p.N, r: p.r, p: p.p, maxmem: MAXMEM });
}

function writeVault() {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(AAD);
  const ct = Buffer.concat([c.update(JSON.stringify({ entries, deleted, devices }), 'utf8'), c.final()]);
  const doc = { v: 1, kdf: 'scrypt', ...PARAMS, salt: salt.toString('base64'), iv: iv.toString('base64'),
    tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') };
  if (hintText) doc.hint = hintText;
  const tmp = file + '.tmp';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(doc));
  if (!validDoc(tmp)) throw new Error('Tresor konnte nicht sicher geschrieben werden'); // alte Datei bleibt unberuehrt
  if (fs.existsSync(file) && validDoc(file)) { try { fs.copyFileSync(file, prevFile); } catch (e) { /* egal */ } } // Stand vor dieser Aenderung
  fs.renameSync(tmp, file);
  try { fs.copyFileSync(file, bakFile); } catch (e) { /* egal */ } // Kopie des neuen Stands
}

async function create(password, hint) {
  if (exists() || (bakFile && fs.existsSync(bakFile) && validDoc(bakFile))) throw new Error('Tresor existiert bereits');
  if (typeof password !== 'string' || password.length < 10) throw new Error('Master-Passwort: mindestens 10 Zeichen');
  hintText = cleanHint(hint, password);
  salt = crypto.randomBytes(32);
  key = await derive(password, salt);
  entries = []; deleted = []; devices = [];
  writeVault();
}

async function unlock(password) {
  const wait = lockedUntil - Date.now();
  if (wait > 0) throw new Error(`Bitte ${Math.ceil(wait / 1000)} s warten`);
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const s = Buffer.from(doc.salt, 'base64');
  const k = await derive(String(password || ''), s, { N: doc.N, r: doc.r, p: doc.p });
  try {
    let pt = null, legacy = false, lastErr = null;
    for (const a of [AAD, ...AAD_LEGACY]) {
      try {
        const d = crypto.createDecipheriv('aes-256-gcm', k, Buffer.from(doc.iv, 'base64'));
        d.setAAD(a);
        d.setAuthTag(Buffer.from(doc.tag, 'base64'));
        pt = Buffer.concat([d.update(Buffer.from(doc.ct, 'base64')), d.final()]);
        legacy = a !== AAD;
        break;
      } catch (e) { lastErr = e; }
    }
    if (!pt) throw lastErr || new Error('Entschluesselung fehlgeschlagen');
    const payload = JSON.parse(pt.toString('utf8'));
    entries = payload.entries; deleted = Array.isArray(payload.deleted) ? payload.deleted : []; devices = Array.isArray(payload.devices) ? payload.devices : [];
    key = k; salt = s; failCount = 0; hintText = typeof doc.hint === 'string' ? doc.hint : '';
    if (legacy) { try { writeVault(); } catch (e2) { /* Umstellung spaeter erneut */ } } // einmalig auf die aktuelle Kennung umstellen
  } catch (e) {
    k.fill(0);
    failCount++;
    lockedUntil = Date.now() + Math.min(30000, 1000 * failCount);
    throw new Error('Falsches Master-Passwort');
  }
}

// ---- Hinweis (unverschluesselt) und Master-Passwort aendern
function cleanHint(h, password) {
  const t = String(h || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (t && password && t.toLowerCase().includes(String(password).toLowerCase())) throw new Error('Der Hinweis darf das Passwort nicht enthalten');
  return t;
}
function getHint() {
  try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); return typeof d.hint === 'string' ? d.hint : ''; } catch (e) { return ''; }
}
function setHint(text) { need(); const old = hintText; hintText = cleanHint(text, null); try { writeVault(); } catch (e) { hintText = old; throw e; } }
async function changePassword(oldPw, newPw) {
  need();
  if (typeof newPw !== 'string' || newPw.length < 10) throw new Error('Neues Master-Passwort: mindestens 10 Zeichen');
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const chk = await derive(String(oldPw || ''), Buffer.from(doc.salt, 'base64'), { N: doc.N, r: doc.r, p: doc.p });
  const same = chk.length === key.length && crypto.timingSafeEqual(chk, key);
  chk.fill(0);
  if (!same) throw new Error('Das aktuelle Master-Passwort stimmt nicht');
  if (hintText && hintText.toLowerCase().includes(newPw.toLowerCase())) throw new Error('Der Hinweis darf das Passwort nicht enthalten');
  const oldKey = key, oldSalt = salt;
  const newSalt = crypto.randomBytes(32);
  key = await derive(newPw, newSalt); salt = newSalt;
  try { writeVault(); } catch (e) { key = oldKey; salt = oldSalt; throw e; } // bei einem Fehler bleibt alles beim Alten
  oldKey.fill(0);
}

function lock() {
  if (key) key.fill(0);
  key = null; entries = null; salt = null; deleted = []; devices = [];
  if (lockHook) { try { lockHook(); } catch (e) { /* egal */ } }
}
function setLockHook(f) { lockHook = f; }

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
// ---- Export / Import (verschluesselte Datei, nur mit dem Master-Passwort zu oeffnen)
const AAD_EXPORT = Buffer.from('raphtor-export-v1');
async function exportEncrypted(masterPw) {
  need();
  const doc0 = JSON.parse(fs.readFileSync(file, 'utf8'));
  const chk = await derive(String(masterPw || ''), Buffer.from(doc0.salt, 'base64'), { N: doc0.N, r: doc0.r, p: doc0.p });
  const same = chk.length === key.length && crypto.timingSafeEqual(chk, key);
  chk.fill(0);
  if (!same) throw new Error('Das Master-Passwort stimmt nicht');
  const s = crypto.randomBytes(32), k = await derive(String(masterPw), s), iv = crypto.randomBytes(12);
  const ci = crypto.createCipheriv('aes-256-gcm', k, iv); ci.setAAD(AAD_EXPORT);
  const ct = Buffer.concat([ci.update(JSON.stringify({ entries: entries.map(({ site, user, pass, notes }) => ({ site, user, pass, notes })) }), 'utf8'), ci.final()]);
  k.fill(0);
  return JSON.stringify({ app: 'raphtor-export', v: 1, kdf: 'scrypt', ...PARAMS, salt: s.toString('base64'), iv: iv.toString('base64'), tag: ci.getAuthTag().toString('base64'), ct: ct.toString('base64') });
}
async function decryptExport(text, pw) {
  let doc; try { doc = JSON.parse(text); } catch (e) { throw new Error('Das ist keine Raphtor-Exportdatei'); }
  if (!doc || doc.app !== 'raphtor-export' || !doc.salt || !doc.iv || !doc.tag || !doc.ct) throw new Error('Das ist keine Raphtor-Exportdatei');
  if (doc.N !== PARAMS.N || doc.r !== PARAMS.r || doc.p !== PARAMS.p) throw new Error('Unbekanntes Dateiformat');
  const k = await derive(String(pw || ''), Buffer.from(doc.salt, 'base64'));
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', k, Buffer.from(doc.iv, 'base64')); d.setAAD(AAD_EXPORT); d.setAuthTag(Buffer.from(doc.tag, 'base64'));
    const pt = JSON.parse(Buffer.concat([d.update(Buffer.from(doc.ct, 'base64')), d.final()]).toString('utf8'));
    return Array.isArray(pt.entries) ? pt.entries : [];
  } catch (e) { throw new Error('Falsches Master-Passwort für diese Datei'); } finally { k.fill(0); }
}
// Klartext-CSV im Chrome-Format (name,url,username,password,note) – nur nach ausdruecklicher Bestaetigung
function exportCsv() {
  need();
  const q = (x) => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
  const url = (s) => (/^[a-z]+:\/\//i.test(s) ? s : 'https://' + s);
  return '\ufeff' + ['name,url,username,password,note'].concat(entries.map((e) => [q(String(e.site).toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '')), q(url(e.site)), q(e.user), q(e.pass), q(e.notes)].join(','))).join('\r\n') + '\r\n';
}
function remove(id) { need(); entries = entries.filter((x) => x.id !== id); deleted.push({ id: String(id), t: Date.now() }); writeVault(); }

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

// ---- Handy-Abgleich: gekoppelte Geraete und Zusammenfuehren
const TOMB_MAX_AGE = 180 * 24 * 3600 * 1000;
function deviceList() { need(); return devices.map((d) => ({ id: d.id, name: d.name, added: d.added, last: d.last || 0 })); }
function deviceAdd(id, name, keyB64) { need(); devices.push({ id, name: String(name || 'Handy').slice(0, 60), key: keyB64, added: Date.now(), last: 0 }); writeVault(); }
function deviceRemove(id) { need(); devices = devices.filter((d) => d.id !== id); writeVault(); }
function deviceKey(id) { need(); const d = devices.find((x) => x.id === id); return d ? Buffer.from(d.key, 'base64') : null; }
function deviceTouch(id) { const d = devices.find((x) => x.id === id); if (d) { d.last = Date.now(); } }
function cleanEntry(e) {
  if (!e || typeof e.id !== 'string' || !e.id || e.id.length > 64) return null;
  const upd = Number(e.updated);
  if (!Number.isFinite(upd) || upd <= 0) return null;
  const pass = String(e.pass == null ? '' : e.pass).slice(0, 500);
  const site = String(e.site || '').slice(0, 200);
  if (!site || !pass) return null;
  return { id: e.id, site, user: String(e.user || '').slice(0, 200), pass, notes: String(e.notes || '').slice(0, 2000), updated: Math.min(upd, Date.now() + 24 * 3600 * 1000) };
}
function snapshot() { need(); return { entries: entries.map((e) => ({ ...e })), deleted: deleted.map((d) => ({ ...d })) }; }
function mergeRemote(rEntries, rDeleted) {
  need();
  const before = JSON.stringify({ entries, deleted });
  const tomb = new Map();
  const addTomb = (id, t) => { if (typeof id === 'string' && id && Number.isFinite(Number(t))) tomb.set(id, Math.max(tomb.get(id) || 0, Number(t))); };
  deleted.forEach((d) => addTomb(d.id, d.t));
  (Array.isArray(rDeleted) ? rDeleted : []).slice(0, 20000).forEach((d) => d && addTomb(d.id, d.t));
  const all = new Map();
  const take = (e) => { const cur = all.get(e.id); if (!cur || e.updated > cur.updated) all.set(e.id, e); };
  entries.forEach(take);
  (Array.isArray(rEntries) ? rEntries : []).slice(0, 20000).forEach((e) => { const c = cleanEntry(e); if (c) take(c); });
  for (const [id, e] of [...all]) if (tomb.has(id) && tomb.get(id) >= e.updated) all.delete(id);
  const byKey = new Map();
  for (const e of [...all.values()]) { // gleiche Seite + gleicher Benutzer unter verschiedenen Nummern: der juengere bleibt
    const k = normSite(e.site) + '|' + e.user, prev = byKey.get(k);
    if (!prev) { byKey.set(k, e); continue; }
    const win = prev.updated >= e.updated ? prev : e, lose = win === prev ? e : prev;
    all.delete(lose.id); tomb.set(lose.id, Date.now()); byKey.set(k, win);
  }
  const added = [...all.keys()].filter((id) => !entries.some((x) => x.id === id)).length;
  const removed = entries.filter((x) => !all.has(x.id)).length;
  const changed = [...all.values()].filter((e) => { const o = entries.find((x) => x.id === e.id); return o && o.updated !== e.updated; }).length;
  entries = [...all.values()];
  const limit = Date.now() - TOMB_MAX_AGE;
  deleted = [...tomb].map(([id, t]) => ({ id, t })).filter((d) => d.t > limit).slice(-5000);
  if (JSON.stringify({ entries, deleted }) !== before) writeVault();
  return { added, removed, changed };
}

module.exports = { setLockHook, deviceList, deviceAdd, deviceRemove, deviceKey, deviceTouch, snapshot, mergeRemote, init, exists, isUnlocked, create, unlock, lock, getHint, setHint, changePassword, list, reveal, save, importMany, exportEncrypted, decryptExport, exportCsv, remove, findForHost, getCred, upsert, audit };
