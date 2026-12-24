import { ipcRenderer, contextBridge, type IpcRendererEvent } from 'electron'

// The page can only use these channels.
const CALLS = ['open-external', 'set-overlay-mode', 'set-mini-mode', 'set-mini-mode-height', 'minimize-window', 'install-update']
const EVENTS = ['update-available', 'update-downloaded', 'update-error']
type Listener = (event: IpcRendererEvent, ...args: unknown[]) => void

contextBridge.exposeInMainWorld('ipcRenderer', {
  on(channel: string, listener: Listener) {
    if (EVENTS.includes(channel)) ipcRenderer.on(channel, listener)
  },
  off(channel: string, listener: Listener) {
    if (EVENTS.includes(channel)) ipcRenderer.off(channel, listener)
  },
  invoke: (channel: string, ...args: unknown[]) =>
    CALLS.includes(channel) ? ipcRenderer.invoke(channel, ...args) : Promise.reject(new Error(`Blocked: ${channel}`)),
  getStoreValue: (key: string) => ipcRenderer.invoke('get-store-value', key),
  setStoreValue: (key: string, value: unknown) => ipcRenderer.invoke('set-store-value', key, value),
})
