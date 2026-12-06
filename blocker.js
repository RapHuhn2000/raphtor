'use strict';
// DNS-Werbeblocker: fragt einen DNS-Server (AdGuard, Control D oder eigener Pi-hole) ab,
// ob eine Domain gesperrt ist (Antwort 0.0.0.0 / NXDOMAIN).
const dns = require('dns');
const net = require('net');

const PROVIDERS = {
  adguard: { host: 'dns.adguard.com', ip: '94.140.14.14', label: 'AdGuard DNS (dns.adguard.com)' },
  controld: { ip: '76.76.2.2', label: 'Control D (Werbung + Tracker)' },
  custom: { ip: null, label: 'Eigener DNS-Blocker' },
};

let getSettings = () => ({});
let onChange = () => {};
let resolver = null;
const cache = new Map();
const inflight = new Map();
const hostIp = {};
const state = { online: false, total: 0 };

function init(gs, oc) { getSettings = gs; onChange = oc; }

function provider() { const s = getSettings(); return PROVIDERS[s.blockProvider] ? s.blockProvider : 'adguard'; }
function dnsIp() {
  const s = getSettings();
  if (provider() === 'custom') return s.piholeIp;
  const p = PROVIDERS[provider()];
  return hostIp[p.host] || p.ip;
}
function label() {
  return provider() === 'custom' ? `DNS-Blocker ${getSettings().piholeIp}` : PROVIDERS[provider()].label;
}
function makeResolver(ip) {
  const r = new dns.promises.Resolver({ timeout: 1500, tries: 1 });
  try { r.setServers([ip]); } catch (e) { return null; }
  return r;
}
async function resolveProviderHost() {
  const p = PROVIDERS[provider()];
  if (!p || !p.host) return;
  try { const a = await dns.promises.resolve4(p.host); if (a.length) hostIp[p.host] = a[0]; } catch (e) { /* feste IP */ }
}
async function probe() {
  if (!resolver) { state.online = false; onChange(); return; }
  try { await resolver.resolve4('example.com'); state.online = true; }
  catch (e) { state.online = !['ETIMEOUT', 'ECONNREFUSED', 'ESERVFAIL', 'EAI_AGAIN', 'ECANCELLED'].includes(e.code) && e.code !== undefined; }
  onChange();
}
async function reset() {
  await resolveProviderHost();
  resolver = net.isIPv4(dnsIp()) ? makeResolver(dnsIp()) : null;
  cache.clear(); inflight.clear();
  await probe();
}
function isBlockedAnswer(addrs) {
  return addrs.length > 0 && addrs.every((a) => a === '0.0.0.0' || a === '::' || a === dnsIp());
}
async function lookupBlocked(host) {
  try {
    const a = await resolver.resolve4(host);
    state.online = true;
    return isBlockedAnswer(a);
  } catch (e) {
    if (e.code === 'ENOTFOUND') { state.online = true; return true; }
    if (e.code === 'ENODATA') { state.online = true; return false; }
    if (['ETIMEOUT', 'ECONNREFUSED', 'ECANCELLED'].includes(e.code)) state.online = false;
    return false;
  }
}
function isBlocked(host) {
  if (!getSettings().blockEnabled || !resolver) return Promise.resolve(false);
  host = String(host).toLowerCase();
  if (!host.includes('.') || net.isIP(host) || host.endsWith('.local') || host.endsWith('.lan') || host.endsWith('.localhost')) return Promise.resolve(false);
  const c = cache.get(host);
  if (c && Date.now() - c.t < 5 * 60 * 1000) return Promise.resolve(c.blocked);
  if (inflight.has(host)) return inflight.get(host);
  const p = lookupBlocked(host).then((b) => { cache.set(host, { blocked: b, t: Date.now() }); inflight.delete(host); return b; });
  inflight.set(host, p);
  return p;
}
function clearCache() { cache.clear(); }
async function test(ip) {
  if (!net.isIPv4(String(ip || ''))) return { ok: false, error: 'Keine gültige IPv4-Adresse' };
  try { const r = makeResolver(ip); await r.resolve4('example.com'); return { ok: true }; }
  catch (e) { return { ok: !['ETIMEOUT', 'ECONNREFUSED', 'ECANCELLED'].includes(e.code), error: e.code || String(e) }; }
}

module.exports = { PROVIDERS, init, reset, probe, isBlocked, clearCache, label, test, state };
