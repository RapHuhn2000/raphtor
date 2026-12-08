'use strict';
// Filterlisten im Adblock-Plus-Format (EasyList, EasyList Germany):
//  - Netzwerkregeln: blockieren Anfragen an Werbe- und Trackerseiten (genauer als nur per DNS)
//  - Kosmetikregeln: blenden Werbekästen auf der Seite aus
// Pro Webseite abschaltbar ueber main.js (adsOffFor).
const fs = require('fs');
const path = require('path');

const LISTS = [
  { id: 'easylist', url: 'https://easylist.to/easylist/easylist.txt' },
  { id: 'easylistgermany', url: 'https://easylist.to/easylistgermany/easylistgermany.txt' },
];
const MAX_AGE = 3 * 24 * 3600 * 1000;

const TYPE = { subFrame: 'subdocument', xhr: 'xmlhttprequest', webSocket: 'websocket', script: 'script', image: 'image', stylesheet: 'stylesheet',
  font: 'font', media: 'media', object: 'object', ping: 'ping', other: 'other', cspReport: 'other' };
const KNOWN_TYPES = new Set(['script', 'image', 'stylesheet', 'font', 'media', 'object', 'xmlhttprequest', 'subdocument', 'ping', 'websocket', 'other']);
const UNSUPPORTED = /^(redirect|redirect-rule|csp|removeparam|queryprune|removeheader|replace|popup|badfilter|document|doc|elemhide|ehide|generichide|ghide|genericblock|inline-script|inline-font|match-case|rewrite|empty|mp4|webrtc|other-type|denyallow|header|permissions|to|from|method|app)(=|$)/i;
const TWO_LEVEL = new Set(['co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'com.au', 'net.au', 'co.jp', 'co.nz', 'com.br', 'com.tr', 'co.in', 'co.za', 'com.mx', 'com.cn']);

let dir = '';
let enabled = () => true;
let fetchFn = null;
let net = { domain: new Map(), token: new Map(), loose: [], exc: { domain: new Map(), token: new Map(), loose: [] } };
let cosmetic = { generic: '', byDomain: new Map(), excByDomain: new Map(), genericExc: [] };
const stats = { network: 0, cosmetic: 0, loaded: false, updated: 0 };

function regOf(host) {
  const p = host.split('.');
  if (p.length <= 2) return host;
  const last2 = p.slice(-2).join('.');
  return TWO_LEVEL.has(last2) ? p.slice(-3).join('.') : last2;
}
function hostOf(u) { try { return new URL(u).hostname.toLowerCase(); } catch (e) { return ''; } }
function domainMatches(host, list) { return list.some((d) => host === d || host.endsWith('.' + d)); }

// Adblock-Muster -> Regex-Text (* = beliebig, ^ = Trennzeichen)
function toRegex(p, anchorStart) {
  let s = p.replace(/[.+?${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\^/g, '(?:[^\\w\\-.%]|$)');
  if (anchorStart) s = '^' + s;
  return s;
}

function parseOptions(optStr) {
  const o = { types: null, notTypes: null, third: null, inc: null, exc: null };
  for (const raw of optStr.split(',')) {
    const x = raw.trim().toLowerCase(); if (!x) continue;
    if (x === 'important') continue;
    if (UNSUPPORTED.test(x)) return null;
    if (x === 'third-party' || x === '3p') { o.third = true; continue; }
    if (x === '~third-party' || x === '~3p' || x === 'first-party' || x === '1p') { o.third = false; continue; }
    if (x.startsWith('domain=')) {
      o.inc = []; o.exc = [];
      for (const d of x.slice(7).split('|')) { if (!d) continue; if (d[0] === '~') o.exc.push(d.slice(1)); else o.inc.push(d); }
      continue;
    }
    const neg = x[0] === '~'; let t = neg ? x.slice(1) : x;
    if (t === 'xhr') t = 'xmlhttprequest';
    if (!KNOWN_TYPES.has(t)) return null;
    if (neg) (o.notTypes = o.notTypes || new Set()).add(t); else (o.types = o.types || new Set()).add(t);
  }
  return o;
}

function addIndexed(idx, rule, domainKey, token) {
  if (domainKey) { const a = idx.domain.get(domainKey); if (a) a.push(rule); else idx.domain.set(domainKey, [rule]); }
  else if (token) { const a = idx.token.get(token); if (a) a.push(rule); else idx.token.set(token, [rule]); }
  else idx.loose.push(rule);
}

function parseNetwork(line, target) {
  let exception = false;
  if (line.startsWith('@@')) { exception = true; line = line.slice(2); }
  let opts = null;
  const di = line.lastIndexOf('$');
  if (di >= 0 && line.slice(di + 1).indexOf('/') < 0 && /^[~\w,=|.\-*:]+$/.test(line.slice(di + 1))) {
    opts = parseOptions(line.slice(di + 1)); if (!opts) return false;
    line = line.slice(0, di);
  }
  if (!line || line.length < 3) return false;
  if (line[0] === '/' && line[line.length - 1] === '/') return false; // reine Regex-Regeln auslassen
  const rule = { re: null, src: '', tail: '', o: opts, any: false, host: false };
  let domainKey = null, token = null;
  if (line.startsWith('||')) {
    const m = /^([a-z0-9.-]+)(.*)$/i.exec(line.slice(2));
    if (!m || !m[1] || m[1].indexOf('.') < 0) return false;
    domainKey = m[1].toLowerCase().replace(/^\.+|\.+$/g, '');
    const tail = m[2];
    if (tail === '' || tail === '^') rule.any = true;
    else { rule.host = true; rule.tail = toRegex(tail, false); }
  } else {
    let p = line; let a = false, z = false;
    if (p.startsWith('|')) { a = true; p = p.slice(1); }
    if (p.endsWith('|')) { z = true; p = p.slice(0, -1); }
    if (!p) return false;
    const toks = p.toLowerCase().match(/[a-z0-9%]{3,}/g);
    if (toks && toks.length) token = toks.reduce((x, y) => (y.length > x.length ? y : x));
    rule.src = toRegex(p, a) + (z ? '$' : '');
  }
  addIndexed(exception ? target.exc : target, rule, domainKey, token);
  return true;
}

function parseCosmetic(line, cs) {
  let ex = false, idx = line.indexOf('#@#');
  if (idx >= 0) ex = true; else idx = line.indexOf('##');
  if (idx < 0) return false;
  const sel = line.slice(idx + (ex ? 3 : 2)).trim();
  if (!sel || /:-abp-|:has-text|:xpath|:contains|:matches-|:upward|:remove|:style|\+js\(|:nth-ancestor|:watch|:min-text/.test(sel)) return false;
  const doms = line.slice(0, idx).split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
  const inc = doms.filter((d) => d[0] !== '~'); const exc = doms.filter((d) => d[0] === '~').map((d) => d.slice(1));
  if (ex) { for (const d of (inc.length ? inc : ['*'])) { const a = cs.excByDomain.get(d); if (a) a.add(sel); else cs.excByDomain.set(d, new Set([sel])); } return true; }
  if (!inc.length) {
    if (/^[.#][\w-]+$/.test(sel) || /^[a-z0-9]+[.#][\w-]+$/i.test(sel)) { if (exc.length) cs.genericExc.push({ sel, exc }); else cs.genericSimple.push(sel); return true; }
    return false; // andere allgemeine Regeln sind zu teuer
  }
  for (const d of inc) { const a = cs.byDomain.get(d); const r = { sel, exc }; if (a) a.push(r); else cs.byDomain.set(d, [r]); }
  return true;
}

function parseAll(texts) {
  const nn = { domain: new Map(), token: new Map(), loose: [], exc: { domain: new Map(), token: new Map(), loose: [] } };
  const cs = { generic: '', byDomain: new Map(), excByDomain: new Map(), genericExc: [], genericSimple: [] };
  let nCount = 0, cCount = 0;
  for (const text of texts) {
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      if (!line || line[0] === '!' || line[0] === '[') continue;
      if (line.indexOf('##') >= 0 || line.indexOf('#@#') >= 0) { if (parseCosmetic(line, cs)) cCount++; continue; }
      if (line.indexOf('#?#') >= 0 || line.indexOf('#$#') >= 0 || line.indexOf('#%#') >= 0 || line.indexOf('#@?#') >= 0) continue;
      if (parseNetwork(line, nn)) nCount++;
    }
  }
  const parts = []; const gs = Array.from(new Set(cs.genericSimple));
  for (let i = 0; i < gs.length; i += 400) parts.push(gs.slice(i, i + 400).join(',') + '{display:none!important}');
  cs.generic = parts.join('\n'); delete cs.genericSimple;
  net = nn; cosmetic = cs; stats.network = nCount; stats.cosmetic = cCount; stats.loaded = true;
}

function regexOf(rule) {
  if (!rule.re) {
    try { rule.re = new RegExp(rule.host ? '^[a-z][a-z0-9+.-]*://[^/?#]*' + rule.tail : rule.src, 'i'); } catch (e) { rule.re = /(?!)/; }
  }
  return rule.re;
}
function ruleApplies(rule, ctx) {
  const o = rule.o;
  if (o) {
    if (o.types && !o.types.has(ctx.type)) return false;
    if (o.notTypes && o.notTypes.has(ctx.type)) return false;
    if (o.third !== null && o.third !== ctx.third) return false;
    if (o.inc && o.inc.length && !domainMatches(ctx.pageHost, o.inc)) return false;
    if (o.exc && o.exc.length && domainMatches(ctx.pageHost, o.exc)) return false;
  }
  if (rule.any) return true;
  return regexOf(rule).test(ctx.url);
}
function anyMatch(idx, ctx) {
  const parts = ctx.host.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    const a = idx.domain.get(parts.slice(i).join('.'));
    if (a) for (const r of a) if (ruleApplies(r, ctx)) return true;
  }
  for (const t of ctx.tokens) { const a = idx.token.get(t); if (a) for (const r of a) if (ruleApplies(r, ctx)) return true; }
  for (const r of idx.loose) if (ruleApplies(r, ctx)) return true;
  return false;
}

// type = Electron-resourceType; pageUrl = Adresse der Seite, die die Anfrage ausloest
function shouldBlock(url, type, pageUrl) {
  if (!stats.loaded || !enabled()) return false;
  const t = TYPE[type]; if (!t) return false;
  const host = hostOf(url); if (!host) return false;
  const pageHost = hostOf(pageUrl) || host;
  const ctx = { url, type: t, host, pageHost, third: regOf(host) !== regOf(pageHost), tokens: Array.from(new Set(url.toLowerCase().match(/[a-z0-9%]{3,}/g) || [])).slice(0, 40) };
  if (!anyMatch(net, ctx)) return false;
  return !anyMatch(net.exc, ctx);
}

function cosmeticCss(pageUrl) {
  if (!stats.loaded || !enabled()) return '';
  const host = hostOf(pageUrl); if (!host) return '';
  const parts = host.split('.'); const keys = [];
  for (let i = 0; i < parts.length - 1; i++) keys.push(parts.slice(i).join('.'));
  const except = new Set();
  for (const k of ['*', ...keys]) { const e = cosmetic.excByDomain.get(k); if (e) for (const s of e) except.add(s); }
  const out = [cosmetic.generic];
  for (const g of cosmetic.genericExc) if (!domainMatches(host, g.exc) && !except.has(g.sel)) out.push(g.sel + '{display:none!important}');
  for (const k of keys) {
    const a = cosmetic.byDomain.get(k);
    if (a) for (const r of a) if (!except.has(r.sel) && !domainMatches(host, r.exc)) out.push(r.sel + '{display:none!important}');
  }
  return out.join('\n');
}

function filePath(id) { return path.join(dir, id + '.txt'); }
async function loadFromDisk() {
  const texts = [];
  for (const l of LISTS) { try { texts.push(await fs.promises.readFile(filePath(l.id), 'utf8')); } catch (e) { /* noch nicht geladen */ } }
  if (texts.length) { await new Promise((r) => setImmediate(r)); parseAll(texts); }
}
async function update(force) {
  let changed = false;
  for (const l of LISTS) {
    let age = Infinity;
    try { age = Date.now() - (await fs.promises.stat(filePath(l.id))).mtimeMs; } catch (e) { /* fehlt */ }
    if (!force && age < MAX_AGE) continue;
    try {
      const r = await fetchFn(l.url);
      if (!r.ok) continue;
      const text = await r.text();
      if (text.length < 1000) continue;
      await fs.promises.writeFile(filePath(l.id), text); changed = true;
    } catch (e) { /* offline: alte Liste behalten */ }
  }
  if (changed) { stats.updated = Date.now(); await loadFromDisk(); }
}
async function init(opts) {
  dir = opts.dir; enabled = opts.enabled || enabled; fetchFn = opts.fetch;
  try { await fs.promises.mkdir(dir, { recursive: true }); } catch (e) { /* egal */ }
  await loadFromDisk();
  update(false).catch(() => {});
  setInterval(() => update(false).catch(() => {}), 12 * 3600 * 1000);
}

module.exports = { init, shouldBlock, cosmeticCss, update, stats };
