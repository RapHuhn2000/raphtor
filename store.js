'use strict';
// Kleine JSON-Ablage im Profilordner (Lesezeichen, Verlauf, Sitzung, Einstellungen).
// Im privaten Fenster wird nichts geschrieben.
const fs = require('fs');
const path = require('path');

let dir = null;
let priv = false;

function init(d, isPrivate) { dir = d; priv = !!isPrivate; }
function read(name, def, fromDir) {
  try { return JSON.parse(fs.readFileSync(path.join(fromDir || dir, name), 'utf8')); } catch (e) { return def; }
}
function write(name, value) {
  if (priv) return;
  try {
    fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, name);
    fs.writeFileSync(f + '.tmp', JSON.stringify(value));
    fs.renameSync(f + '.tmp', f);
  } catch (e) { /* egal */ }
}

module.exports = { init, read, write };
