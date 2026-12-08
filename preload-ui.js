'use strict';
// Bruecke zwischen der Browser-Oberflaeche (Tabs, Adressleiste) und dem Hauptprozess
const { contextBridge, ipcRenderer } = require('electron');

const send = (ch, ...a) => () => ipcRenderer.send(ch, ...a);
contextBridge.exposeInMainWorld('api', {
  onState: (cb) => ipcRenderer.on('state', (_e, s) => cb(s)),
  onFocusAddress: (cb) => ipcRenderer.on('focus-address', () => cb()),
  onFocusFind: (cb) => ipcRenderer.on('focus-find', () => cb()),
  newTab: send('new-tab'),
  closeTab: (id) => ipcRenderer.send('close-tab', id),
  switchTab: (id) => ipcRenderer.send('switch-tab', id),
  tabMenu: (id) => ipcRenderer.send('tab-menu', id),
  toggleMute: (id) => ipcRenderer.send('toggle-mute', id),
  navigate: (text) => ipcRenderer.send('navigate', text),
  omniQuery: (text) => ipcRenderer.invoke('omni-query', text),
  omniSize: (bottom) => ipcRenderer.send('omni-size', bottom),
  back: send('back'),
  forward: send('forward'),
  reload: send('reload'),
  stop: send('stop'),
  home: send('home'),
  shieldMenu: send('shield-menu'),
  volMenu: (rect) => ipcRenderer.send('vol-menu', rect),
  appMenu: send('app-menu'),
  menuClick: (id) => ipcRenderer.send('menu-click', id),
  menuClose: send('menu-close'),
  onMenuShow: (cb) => ipcRenderer.on('menu-show', (_e, m) => cb(m)),
  onMenuUpdate: (cb) => ipcRenderer.on('menu-update', (_e, m) => cb(m)),
  onMenuHide: (cb) => ipcRenderer.on('menu-hide', () => cb()),
  bmToggle: send('bm-toggle'),
  bmOpen: (id) => ipcRenderer.send('bm-open', id),
  bmMenu: (id) => ipcRenderer.send('bm-menu', id),
  openDownloads: send('open-downloads'),
  find: (text, forward, next) => ipcRenderer.send('find', text, forward, next),
  findClose: send('find-close'),
  darkOffer: (a) => ipcRenderer.send('dark-offer', a),
  ready: send('ui-ready'),
});
