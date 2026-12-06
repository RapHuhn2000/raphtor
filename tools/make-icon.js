'use strict';
// Erzeugt icon.png (256px) und icon.ico (256/64/48/32/16) - Globus-Logo, ohne externe Bibliotheken.
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

function sdRound(x, y, hw, hh, r) {
  const qx = Math.abs(x) - hw + r, qy = Math.abs(y) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
function sample(u, v) {
  if (sdRound(u - 0.5, v - 0.5, 0.5, 0.5, 0.22) > 0) return [0, 0, 0, 0];
  const t = (u + v) / 2;
  let c = [75 + (155 - 75) * t, 47 + (109 - 47) * t, 201 + (255 - 201) * t];
  const dx = u - 0.5, dy = v - 0.5, R = 0.3, len = Math.hypot(dx, dy);
  const ring = Math.abs(len - R) < 0.03;
  const merid = len < R + 0.03 && Math.abs(Math.hypot(dx / (0.45 * R), dy / R) - 1) < 0.09;
  const equator = len < R && Math.abs(dy) < 0.02;
  const lat = len < R && (Math.abs(Math.abs(dy) - 0.15) < 0.015);
  const vert = len < R && Math.abs(dx) < 0.015;
  if (ring || merid || equator || lat || vert) c = [255, 255, 255];
  return [c[0], c[1], c[2], 255];
}
function render(S) {
  const SS = 3, px = Buffer.alloc(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const s = sample((x + (sx + 0.5) / SS) / S, (y + (sy + 0.5) / SS) / S);
      r += s[0] * s[3]; g += s[1] * s[3]; b += s[2] * s[3]; a += s[3];
    }
    const o = (y * S + x) * 4, n = SS * SS;
    if (a > 0) { px[o] = r / a; px[o + 1] = g / a; px[o + 2] = b / a; }
    px[o + 3] = a / n;
  }
  return px;
}
function png(S) {
  const px = render(S), raw = Buffer.alloc((S * 4 + 1) * S);
  for (let y = 0; y < S; y++) { raw[y * (S * 4 + 1)] = 0; px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4); }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const out = path.join(__dirname, '..');
fs.writeFileSync(path.join(out, 'icon.png'), png(256));
const sizes = [256, 64, 48, 32, 16], imgs = sizes.map(png);
const head = Buffer.alloc(6); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let off = 6 + 16 * sizes.length; const dir = [];
sizes.forEach((s, i) => {
  const e = Buffer.alloc(16); e[0] = s === 256 ? 0 : s; e[1] = s === 256 ? 0 : s; e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
  e.writeUInt32LE(imgs[i].length, 8); e.writeUInt32LE(off, 12); off += imgs[i].length; dir.push(e);
});
fs.writeFileSync(path.join(out, 'icon.ico'), Buffer.concat([head, ...dir, ...imgs]));
console.log('icon.png + icon.ico geschrieben');
