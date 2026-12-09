'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('dialogApi', {
  get: () => ipcRenderer.invoke('dlg:get'),
  choose: (i) => ipcRenderer.send('dlg:choose', i),
  size: (h) => ipcRenderer.send('dlg:size', h),
});
