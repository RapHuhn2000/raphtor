'use strict';
// Baut addons/index.json neu: je Add-On die Angaben aus manifest.json und die Pruefsumme jeder Datei.
// Aufruf: node tools/addon-index.js [Ordner]
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..', 'addons'));
const files = (dir, pre = '') => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name), pre + e.name + '/') : [pre + e.name]));

const addons = fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => {
  const dir = path.join(root, e.name);
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  if (m.id !== e.name) throw new Error('id und Ordnername passen nicht: ' + e.name);
  return { id: m.id, type: m.type, name: m.name, version: m.version, author: m.author, description: m.description, category: m.category, minVersion: m.minVersion, permissions: m.permissions, matches: m.matches, hosts: m.hosts,
    files: files(dir).sort().map((f) => {
      const buf = fs.readFileSync(path.join(dir, f));
      // Git laedt die Dateien mit LF hoch; mit CRLF wuerde die Pruefsumme nicht passen
      if (/\.(html|js|css|json|svg)$/.test(f) && buf.includes(13)) throw new Error('CRLF in ' + e.name + '/' + f);
      return { path: f, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
    }) };
});
fs.writeFileSync(path.join(root, 'index.json'), JSON.stringify({ addons }, null, 1) + '\n');
console.log(addons.map((a) => a.id + ' ' + a.version).join(', '));
