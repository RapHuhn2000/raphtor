'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('settingsApi', {
  get: () => ipcRenderer.invoke('settings:get'),
  save: (s) => ipcRenderer.invoke('settings:save', s),
  test: (ip) => ipcRenderer.invoke('settings:test', ip),
  createProfile: (name) => ipcRenderer.invoke('profile:create', name),
});
