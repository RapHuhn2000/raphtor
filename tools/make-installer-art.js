'use strict';
// Erzeugt die Bilder fuer den Installer im Raphtor-Design (dunkel, violett).
// Start: node_modules\electron\dist\electron.exe tools\make-installer-art.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, 'installer');
const ICON = 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, '..', 'icon.png')).toString('base64');

const BASE = `
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:100%;height:100%;overflow:hidden;font-family:"Segoe UI",sans-serif;color:#ececf4}
`;
const SIDEBAR = `<style>${BASE}
  body{background:#0e0e15;position:relative}
  .glow{position:absolute;left:-60px;top:-40px;width:300px;height:300px;border-radius:50%;background:radial-gradient(circle,rgba(124,92,255,.55),rgba(124,92,255,0) 68%)}
  .glow2{position:absolute;left:30px;bottom:-120px;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,rgba(70,120,255,.28),rgba(70,120,255,0) 70%)}
  .dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 1px,transparent 1px);background-size:14px 14px;opacity:.7}
  .logo{position:absolute;left:34px;top:64px;width:96px;height:96px;border-radius:22px;box-shadow:0 10px 40px rgba(124,92,255,.55),0 0 0 1px rgba(255,255,255,.12)}
  h1{position:absolute;left:0;right:0;top:182px;text-align:center;font-size:25px;font-weight:600;letter-spacing:.5px}
  p{position:absolute;left:0;right:0;top:216px;text-align:center;font-size:11.5px;color:#a9a3c9;letter-spacing:.4px}
  .bar{position:absolute;left:58px;right:58px;top:252px;height:3px;border-radius:2px;background:linear-gradient(90deg,#7c5cff,#4f8cff)}
  .by{position:absolute;left:0;right:0;bottom:14px;text-align:center;font-size:10px;color:#6c688a}
</style><body><div class="dots"></div><div class="glow"></div><div class="glow2"></div>
<img class="logo" src="${ICON}"><h1>Raphtor</h1><p>Dein eigener Browser</p><div class="bar"></div><div class="by">RapHuhn2000</div></body>`;

const HEADER = `<style>${BASE}
  body{background:#16161c;position:relative}
  .glow{position:absolute;right:-30px;top:-50px;width:170px;height:170px;border-radius:50%;background:radial-gradient(circle,rgba(124,92,255,.55),rgba(124,92,255,0) 68%)}
  .dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 1px,transparent 1px);background-size:12px 12px}
  .logo{position:absolute;right:16px;top:10px;width:37px;height:37px;border-radius:9px;box-shadow:0 4px 16px rgba(124,92,255,.6),0 0 0 1px rgba(255,255,255,.12)}
</style><body><div class="dots"></div><div class="glow"></div><img class="logo" src="${ICON}"></body>`;

function bmp24(img) {
  const { width: w, height: h } = img.getSize();
  const src = img.toBitmap(); // BGRA, oben nach unten
  const rowSize = Math.ceil((w * 3) / 4) * 4;
  const out = Buffer.alloc(54 + rowSize * h);
  out.write('BM', 0); out.writeUInt32LE(out.length, 2); out.writeUInt32LE(54, 10);
  out.writeUInt32LE(40, 14); out.writeInt32LE(w, 18); out.writeInt32LE(h, 22); out.writeUInt16LE(1, 26); out.writeUInt16LE(24, 28);
  out.writeUInt32LE(rowSize * h, 34);
  for (let y = 0; y < h; y++) {
    const dst = 54 + (h - 1 - y) * rowSize;
    for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 4;
      out[dst + x * 3] = src[s]; out[dst + x * 3 + 1] = src[s + 1]; out[dst + x * 3 + 2] = src[s + 2];
    }
  }
  return out;
}

async function render(html, w, h, name) {
  const win = new BrowserWindow({ show: false, width: w, height: h, useContentSize: true, frame: false, webPreferences: { offscreen: false } });
  const tmp = path.join(require('os').tmpdir(), 'raphtor-art-' + name + '.html');
  fs.writeFileSync(tmp, '<meta charset="utf-8">' + html);
  await win.loadFile(tmp);
  await new Promise((r) => setTimeout(r, 400));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: w, height: h });
  const size = img.getSize();
  if (size.width !== w || size.height !== h) throw new Error(name + ': Groesse ' + size.width + 'x' + size.height);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, name + '.bmp'), bmp24(img));
  fs.writeFileSync(path.join(OUT, name + '.png'), img.toPNG());
  win.destroy();
}

app.on('window-all-closed', () => {}); // zwischen den Bildern darf die App nicht beenden
app.whenReady().then(async () => {
  try {
    await render(SIDEBAR, 164, 314, 'installerSidebar');
    await render(HEADER, 150, 57, 'installerHeader');
    console.log('fertig');
  } catch (e) { console.log('FEHLER', e.message); }
  app.quit();
});
