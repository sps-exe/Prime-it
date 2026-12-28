import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { autoUpdater } from 'electron-updater'

import { setupStoreHandlers } from './store'
import { windowManager } from './windowManager'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const APP_ROOT = path.join(__dirname, '..')
const DEV_URL = process.env['VITE_DEV_SERVER_URL']
const RENDERER_DIST = path.join(APP_ROOT, 'dist')
const PUBLIC = DEV_URL ? path.join(APP_ROOT, 'public') : RENDERER_DIST

let win: BrowserWindow | null = null

const openWeb = (url: string) => {
  if (/^(https:\/\/|mailto:)/i.test(url)) void shell.openExternal(url)
}

ipcMain.handle('open-external', (_, url: string) => openWeb(String(url)))
ipcMain.handle('set-overlay-mode', (_, enabled: boolean) => windowManager.toggleOverlayMode(enabled === true))
ipcMain.handle('set-mini-mode', (_, enabled: boolean) => windowManager.toggleMiniMode(enabled === true))
ipcMain.handle('set-mini-mode-height', (_, height: number) => windowManager.setMiniModeHeight(Number(height) || 150))
ipcMain.handle('minimize-window', () => win?.minimize())
ipcMain.handle('install-update', () => autoUpdater.quitAndInstall())

setupStoreHandlers()

function createWindow() {
  win = new BrowserWindow({
    icon: path.join(PUBLIC, 'icon.png'),
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    autoHideMenuBar: true,
    // Windows and Linux keep their normal title bar, so the window can always be moved and closed.
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' as const } : {}),
    backgroundColor: '#eef5f1',
    webPreferences: {
      preload: path.join(__dirname, 'index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false, // Required for the ES module preload
      backgroundThrottling: false, // the timer rings on time behind other windows
    },
  })
  windowManager.setWindow(win)
  win.on('closed', () => { win = null })

  // Links open in the normal browser; the app window never leaves its own page.
  win.webContents.setWindowOpenHandler(({ url }) => {
    openWeb(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    if (url === win?.webContents.getURL()) return // reloading the app itself
    if (DEV_URL && url.startsWith(DEV_URL)) return
    event.preventDefault()
    openWeb(url)
  })

  if (DEV_URL) void win.loadURL(DEV_URL)
  else void win.loadFile(path.join(RENDERER_DIST, 'index.html'))
}

// Updates: download quietly, then ask before restarting. Failures are only logged.
for (const name of ['update-available', 'update-downloaded'] as const) {
  autoUpdater.on(name as 'update-available', (info: unknown) => win?.webContents.send(name, info))
}
autoUpdater.on('error', (err) => console.error('[Updater]', err.message))

// Two copies would overwrite each other's saved data.
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore()
    win?.focus()
  })
  void app.whenReady().then(() => {
    createWindow()
    app.on('activate', () => { if (!win) createWindow() })
    if (app.isPackaged) autoUpdater.checkForUpdates().catch((e) => console.error('[Updater]', e.message))
  })
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
