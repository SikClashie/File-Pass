const { contextBridge, ipcRenderer } = require('electron');

const call = name => async arg => {
  const r = await ipcRenderer.invoke(name, arg);
  if (r.error) throw new Error(r.error);
  return r.ok;
};
const api = {};
for (const n of ['home', 'list', 'unwatch', 'text', 'drop', 'cancel', 'mkdir', 'rename', 'open', 'reveal', 'settings', 'visit', 'peek', 'fullsoon', 'night', 'tongue', 'search', 'unsearch', 'kofi', 'net', 'pulse', 'events']) api[n] = call(n);
for (const n of ['progress', 'changed', 'back', 'unfull', 'found']) api['on' + n] = fn => ipcRenderer.on(n, (_e, v) => fn(v));
api.win = process.platform === 'win32';
contextBridge.exposeInMainWorld('api', api);
