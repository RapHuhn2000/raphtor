'use strict';
// Bruecke fuer das kleine Lautstaerke-Fenster (ui/volume.html)
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('volume', {
  get: () => ipcRenderer.invoke('vol-get'),
  set: (g) => ipcRenderer.send('vol-set', g),
  close: () => ipcRenderer.send('vol-close'),
});
