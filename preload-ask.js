'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('askApi', {
  done: (index, checked) => ipcRenderer.send('ask:done', Number(index) || 0, !!checked),
  size: (h) => ipcRenderer.send('ask:size', Number(h) || 0),
});
