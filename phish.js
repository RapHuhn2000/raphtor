'use strict';
// Erkennt Adressen, die einer bekannten Marke taeuschend aehnlich sehen (paypa1.com, g00gle.com, paypal-login.xyz ...).
// Reine Funktion ohne Netzwerk: lookalike(host) -> Name der nachgeahmten Marke oder null.

// Marke -> offizielle Hauptdomains (alles andere mit dieser Marke im Namen ist verdaechtig)
const BRANDS = {
  paypal: ['paypal.com', 'paypal.me', 'paypalobjects.com'],
  google: ['google.com', 'google.de', 'google.at', 'google.ch', 'google.co.uk', 'googleapis.com', 'googleusercontent.com', 'googlevideo.com', 'googletagmanager.com',
    'google-analytics.com', 'googlesyndication.com', 'googleadservices.com', 'gstatic.com', 'ggpht.com', 'withgoogle.com', 'googlesource.com', 'googledrive.com', 'google.dev'],
  youtube: ['youtube.com', 'youtu.be', 'youtube-nocookie.com', 'ytimg.com'],
  amazon: ['amazon.com', 'amazon.de', 'amazon.co.uk', 'amazon.at', 'amazon.fr', 'amazon.it', 'amazon.es', 'amazonaws.com', 'amazon-adsystem.com', 'media-amazon.com',
    'ssl-images-amazon.com', 'amazonpay.com', 'amazon.jobs', 'a2z.com', 'amazonwebservices.com'],
  microsoft: ['microsoft.com', 'microsoftonline.com', 'microsoft365.com', 'microsoftstore.com', 'live.com', 'office.com', 'windows.com', 'windows.net', 'bing.com', 'msn.com',
    'outlook.com', 'sharepoint.com', 'azure.com', 'azurewebsites.net', 'onedrive.com', 'skype.com', 'xbox.com', 'visualstudio.com'],
  apple: ['apple.com', 'icloud.com', 'apple.news', 'mzstatic.com', 'cdn-apple.com'],
  facebook: ['facebook.com', 'facebook.net', 'fb.com', 'fbcdn.net', 'messenger.com'],
  instagram: ['instagram.com', 'cdninstagram.com'],
  whatsapp: ['whatsapp.com', 'whatsapp.net'],
  netflix: ['netflix.com', 'nflxvideo.net', 'nflximg.net', 'nflxext.com'],
  twitter: ['twitter.com', 'x.com', 'twimg.com', 't.co'],
  linkedin: ['linkedin.com', 'licdn.com'],
  dropbox: ['dropbox.com', 'dropboxusercontent.com'],
  github: ['github.com', 'github.io', 'githubusercontent.com', 'githubassets.com'],
  discord: ['discord.com', 'discord.gg', 'discordapp.com', 'discordapp.net', 'discordstatic.com'],
  steamcommunity: ['steamcommunity.com', 'steampowered.com', 'steamstatic.com', 'steamcontent.com'],
  steam: ['steampowered.com', 'steamcommunity.com', 'steamstatic.com', 'steamcontent.com'],
  roblox: ['roblox.com', 'rbxcdn.com'],
  spotify: ['spotify.com', 'scdn.co', 'spotifycdn.com'],
  ebay: ['ebay.com', 'ebay.de', 'ebay.co.uk', 'ebaystatic.com', 'ebayimg.com', 'ebay-kleinanzeigen.de'],
  twitch: ['twitch.tv', 'ttvnw.net', 'jtvnw.net'],
  binance: ['binance.com', 'binance.us'],
  coinbase: ['coinbase.com'],
  sparkasse: ['sparkasse.de', 's-kreditpartner.de'],
  volksbank: ['volksbank.de'],
  postbank: ['postbank.de'],
  commerzbank: ['commerzbank.de'],
  telekom: ['telekom.de', 'telekom.com', 't-online.de'],
  dhl: ['dhl.de', 'dhl.com'],
  deutschepost: ['deutschepost.de', 'post.de'],
  chatgpt: ['chatgpt.com', 'openai.com'],
  anthropic: ['anthropic.com', 'claude.ai', 'claude.com'],
};

const OFFICIAL = new Set(Object.values(BRANDS).flat());
const SECOND_LEVEL = new Set(['co', 'com', 'org', 'net', 'gov', 'ac', 'edu']);

function regDomain(host) {
  const p = host.split('.').filter(Boolean);
  if (p.length <= 2) return p.join('.');
  const n = p.length;
  return (p[n - 1].length === 2 && SECOND_LEVEL.has(p[n - 2])) ? p.slice(-3).join('.') : p.slice(-2).join('.');
}

// Aehnlich aussehende Zeichen zurueckuebersetzen (mehrere Varianten wegen 1 = l oder i)
function variants(s) {
  const base = s.replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/0/g, 'o').replace(/3/g, 'e').replace(/5/g, 's').replace(/\$/g, 's').replace(/@/g, 'a').replace(/4/g, 'a');
  return new Set([s, base, base.replace(/1/g, 'l'), base.replace(/1/g, 'i'), base.replace(/!/g, 'i')]);
}

function dist(a, b) { // Levenshtein
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 9;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

function lookalike(hostRaw) {
  const host = String(hostRaw || '').toLowerCase().replace(/\.$/, '');
  if (!host || /^[\d.]+$/.test(host) || host.indexOf(':') >= 0 || !host.includes('.')) return null;
  const reg = regDomain(host);
  if (OFFICIAL.has(reg)) return null;
  const label = reg.split('.')[0];
  const tokens = host.split(/[.\-_]/);
  for (const brand of Object.keys(BRANDS)) {
    // 1) Zeichen-Tausch: paypa1, g00gle, rnicrosoft ...
    for (const v of variants(label)) {
      if (v === brand && label !== brand) return brand;
      if (brand.length >= 6 && v !== brand && dist(v, brand) === 1 && label.length >= 5) return brand;
    }
    // 2) Marke als eigener Namensteil einer fremden Domain: paypal-login.com, secure.paypal.xyz.com
    if (brand.length >= 3 && tokens.includes(brand) && label !== brand) return brand;
  }
  return null;
}

module.exports = { lookalike, regDomain };
