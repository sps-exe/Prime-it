import { contextBridge, ipcRenderer } from 'electron';

// The page can do these two things and nothing else.
contextBridge.exposeInMainWorld('desktop', {
  setSmall: (small: boolean) => ipcRenderer.invoke('set-small', small),
  oldData: () => ipcRenderer.invoke('old-data'),
});
