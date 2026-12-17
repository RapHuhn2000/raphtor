'use strict';
// Zeichnet das Logo (tools/logo-svg.js) mit Electron als PNG und schreibt:
//   icon.png (256) und icon.ico (256/64/48/32/16) im Programmordner
//   optional (zweites Argument: Handy-Projektordner) Launcher-Icons und das Vordergrundbild des adaptiven Icons
// Aufruf: node_modules/electron/dist/electron.exe tools/render-icons.js [Pfad-zum-Handy-Projekt]
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const { logoSvg } = require('./logo-svg');
app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.disableHardwareAcceleration();

async function render(win, svg, S) {
  win.setContentSize(S, S);
  const html = `<style>html,body{margin:0;background:transparent;overflow:hidden}svg{display:block;width:${S}px;height:${S}px}</style>${svg}`;
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise((r) => setTimeout(r, 250));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: S, height: S });
  return img.toPNG();
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 256, height: 256, useContentSize: true, frame: false, transparent: true, webPreferences: { offscreen: true } });
  const root = path.join(__dirname, '..');
  const tile = logoSvg({ tile: true });
  fs.writeFileSync(path.join(root, 'icon.png'), await render(win, tile, 256));
  const sizes = [256, 64, 48, 32, 16], imgs = [];
  for (const s of sizes) imgs.push(await render(win, tile, s));
  const head = Buffer.alloc(6); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let off = 6 + 16 * sizes.length; const dir = [];
  sizes.forEach((s, i) => {
    const e = Buffer.alloc(16); e[0] = s === 256 ? 0 : s; e[1] = s === 256 ? 0 : s; e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
    e.writeUInt32LE(imgs[i].length, 8); e.writeUInt32LE(off, 12); off += imgs[i].length; dir.push(e);
  });
  fs.writeFileSync(path.join(root, 'icon.ico'), Buffer.concat([head, ...dir, ...imgs]));
  const handy = process.argv[2] === undefined || process.argv[2].startsWith('-') ? process.argv[3] : process.argv[2];
  if (handy && fs.existsSync(path.join(handy, 'app', 'src', 'main', 'res'))) {
    const res = path.join(handy, 'app', 'src', 'main', 'res');
    const dens = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
    for (const [d, s] of Object.entries(dens)) { fs.mkdirSync(path.join(res, 'mipmap-' + d), { recursive: true }); fs.writeFileSync(path.join(res, 'mipmap-' + d, 'ic_launcher.png'), await render(win, tile, s)); }
    // Adaptives Icon: Vordergrund 108dp (432 px), das Motiv bleibt in der sicheren Mitte (66 %)
    fs.mkdirSync(path.join(res, 'drawable-xxxhdpi'), { recursive: true });
    fs.writeFileSync(path.join(res, 'drawable-xxxhdpi', 'ic_launcher_fg.png'), await render(win, logoSvg({ inset: 0.66 }), 432));
    console.log('Handy-Icons geschrieben');
  }
  console.log('icon.png + icon.ico geschrieben');
  app.quit();
});
