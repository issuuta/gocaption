const { contextBridge: c, ipcRenderer: i } = require('electron');
c.exposeInMainWorld('gc', { init: () => i.invoke('init'), send: (k, v) => i.send('do', k, v), audio: b => i.send('audio', b), on: f => i.on('ev', (_, k, v) => f(k, v)) });
