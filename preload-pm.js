'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const call = (ch, ...a) => ipcRenderer.invoke('pm:' + ch, ...a);
contextBridge.exposeInMainWorld('pm', {
  status: () => call('status'),
  create: (pw, hint) => call('create', pw, hint),
  hint: () => call('hint'),
  setHint: (t) => call('sethint', t),
  changePw: (o, n) => call('change', o, n),
  unlock: (pw) => call('unlock', pw),
  lock: () => call('lock'),
  list: () => call('list'),
  audit: () => call('audit'),
  onRefresh: (cb) => ipcRenderer.on('pm:refresh', () => cb()),
  reveal: (id) => call('reveal', id),
  copy: (id) => call('copy', id),
  save: (e) => call('save', e),
  remove: (id) => call('remove', id),
  importMany: (rows) => call('import', rows),
  syncStatus: () => call('syncstatus'),
  syncSet: (on) => call('syncset', on),
  syncPair: () => call('syncpair'),
  syncUnpair: () => call('syncunpair'),
  syncRemove: (id) => call('syncremove', id),
  onSync: (cb) => ipcRenderer.on('pm:sync', () => cb()),
  onLocked: (cb) => ipcRenderer.on('pm:locked', () => cb()),
});
