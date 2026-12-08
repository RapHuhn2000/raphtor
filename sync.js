'use strict';
// WLAN-Abgleich der Passwoerter mit der Handy-App (Protokoll v1).
// Der Server laeuft nur, solange der Passwortmanager entsperrt UND der Abgleich eingeschaltet ist.
// Inhalte sind auf Anwendungsebene mit AES-256-GCM verschluesselt; das Master-Passwort verlaesst den PC nie.
const http = require('http');
const crypto = require('crypto');
const os = require('os');

const PORT = 47831;
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PAIR_MS = 10 * 60 * 1000;
const SKEW_MS = 5 * 60 * 1000;
const MAX_BODY = 8 * 1024 * 1024;

let vault = null;
let onChange = () => {};
let server = null;
let port = 0;
let pairing = null; // { code, key, expires, fails }
let lastSync = null;
const fails = new Map(); // ip -> { n, t }

function init(v, cb) { vault = v; onChange = cb || onChange; }

function lanAddrs() {
  const out = [];
  const ifs = os.networkInterfaces();
  for (const name of Object.keys(ifs)) for (const a of ifs[name] || []) {
    if (a.family !== 'IPv4' || a.internal) continue;
    if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) out.push({ name, address: a.address });
  }
  out.sort((x, y) => (y.address.startsWith('192.168.') ? 1 : 0) - (x.address.startsWith('192.168.') ? 1 : 0));
  return out;
}

const b64 = (b) => b.toString('base64');
function enc(key, aad, obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return { iv: b64(iv), ct: b64(ct), tag: b64(c.getAuthTag()) };
}
function dec(key, aad, body) {
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(String(body.iv), 'base64'));
  d.setAAD(Buffer.from(aad));
  d.setAuthTag(Buffer.from(String(body.tag), 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(String(body.ct), 'base64')), d.final()]).toString('utf8'));
}
const fmtCode = (c) => c.match(/.{4}/g).join('-');

function createPairing() {
  if (!server) throw new Error('Der Abgleich ist nicht eingeschaltet');
  const bytes = crypto.randomBytes(12);
  let code = ''; for (const b of bytes) code += ALPHA[b % 32]; // 256 % 32 == 0, also gleichverteilt
  const key = crypto.pbkdf2Sync(code, 'raphtor-pair-v1', 300000, 32, 'sha256');
  pairing = { code, key, expires: Date.now() + PAIR_MS, fails: 0 };
  return status();
}
function cancelPairing() { pairing = null; }

function tooMany(ip) {
  const f = fails.get(ip); const now = Date.now();
  if (!f || now - f.t > 60000) return false;
  return f.n >= 20;
}
function noteFail(ip) {
  const f = fails.get(ip); const now = Date.now();
  if (!f || now - f.t > 60000) fails.set(ip, { n: 1, t: now }); else f.n++;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let n = 0; const parts = [];
    req.on('data', (c) => { n += c.length; if (n > MAX_BODY) { reject(Object.assign(new Error('zu gross'), { status: 413 })); req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(parts).toString('utf8'))); } catch (e) { reject(Object.assign(new Error('kaputt'), { status: 400 })); } });
    req.on('error', reject);
  });
}
function send(res, status, obj) {
  const s = JSON.stringify(obj || {});
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(s), 'Cache-Control': 'no-store' });
  res.end(s);
}

async function handle(req, res) {
  const ip = req.socket.remoteAddress || '';
  if (req.method === 'GET' && req.url === '/hello') return send(res, 200, { app: 'raphtor-sync', v: 1 });
  if (req.method !== 'POST' || (req.url !== '/pair' && req.url !== '/sync')) return send(res, 404, {});
  if (tooMany(ip)) return send(res, 429, {});
  let body;
  try { body = await readBody(req); } catch (e) { return send(res, e.status || 400, {}); }
  try {
    if (req.url === '/pair') {
      if (!pairing || Date.now() > pairing.expires) return send(res, 403, {});
      let p;
      try { p = dec(pairing.key, 'raphtor-pair-v1', body); } catch (e) {
        noteFail(ip); pairing.fails++; if (pairing.fails >= 5) pairing = null; onChange();
        return send(res, 403, {});
      }
      if (!Number.isFinite(p.ts) || Math.abs(Date.now() - p.ts) > SKEW_MS) return send(res, 400, { error: 'Uhrzeit' });
      const devKey = crypto.randomBytes(32), id = crypto.randomBytes(6).toString('hex');
      const answer = enc(pairing.key, 'raphtor-pair-v1-resp', { deviceId: id, key: b64(devKey), pcName: os.hostname() });
      vault.deviceAdd(id, p.name, b64(devKey));
      pairing = null; onChange();
      return send(res, 200, answer);
    }
    // /sync
    const id = String(body.d || '');
    const key = vault.deviceKey(id);
    if (!key) { noteFail(ip); return send(res, 403, {}); }
    let p;
    try { p = dec(key, 'raphtor-sync-v1:' + id, body); } catch (e) { noteFail(ip); return send(res, 403, {}); }
    if (!Number.isFinite(p.ts) || Math.abs(Date.now() - p.ts) > SKEW_MS) return send(res, 400, { error: 'Uhrzeit' });
    const r = vault.mergeRemote(p.entries, p.deleted);
    const snap = vault.snapshot();
    vault.deviceTouch(id);
    lastSync = { t: Date.now(), added: r.added, removed: r.removed, changed: r.changed };
    onChange();
    return send(res, 200, enc(key, 'raphtor-sync-v1-resp:' + id, { ts: Date.now(), entries: snap.entries, deleted: snap.deleted }));
  } catch (e) {
    return send(res, 500, {});
  }
}

function start() {
  if (server) return Promise.resolve(status());
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => { handle(req, res).catch(() => { try { send(res, 500, {}); } catch (e) { /* egal */ } }); });
    s.requestTimeout = 30000; s.headersTimeout = 10000;
    const up = () => { server = s; port = s.address().port; onChange(); resolve(status()); };
    s.once('error', () => { s.removeAllListeners('listening'); s.listen(0, '0.0.0.0', up); }); // Port belegt: freien nehmen
    s.listen(PORT, '0.0.0.0', up);
  });
}
function stop() {
  pairing = null;
  if (server) { try { server.closeAllConnections(); server.close(); } catch (e) { /* egal */ } }
  server = null; port = 0; onChange();
}
function status() {
  return {
    running: !!server, port, addrs: lanAddrs().map((a) => a.address), pcName: os.hostname(),
    pairing: pairing && Date.now() < pairing.expires ? { code: fmtCode(pairing.code), expires: pairing.expires } : null,
    lastSync,
  };
}

module.exports = { init, start, stop, status, createPairing, cancelPairing };
