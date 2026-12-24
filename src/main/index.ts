import { app, BrowserWindow, ipcMain, screen, shell, type IpcMainInvokeEvent, type Rectangle } from 'electron';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const devUrl = process.env.VITE_DEV_SERVER_URL;
let win: BrowserWindow | null = null;
let sizeBefore: Rectangle | null = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1240,
    height: 860,
    minWidth: 360,
    minHeight: 480,
    title: 'Prime-it',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(import.meta.dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false, // the bell rings on time while the window is behind others
    },
  });
  sizeBefore = null;
  win.on('closed', () => { win = null; });

  // Links open in the normal browser. The app window never leaves its own page.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.webContents.session.setPermissionRequestHandler((_, __, answer) => answer(false));

  if (devUrl) void win.loadURL(devUrl);
  else void win.loadFile(path.join(import.meta.dirname, '../dist/index.html'));
}

const fromOurPage = (event: IpcMainInvokeEvent) => event.sender === win?.webContents;

/** The small window stays on top of other apps while you work, then goes back to its old size and place. */
ipcMain.handle('set-small', (event, small: unknown) => {
  if (!win || !fromOurPage(event)) return;
  if (small === true && !sizeBefore) {
    if (win.isMaximized()) win.unmaximize();
    sizeBefore = win.getBounds();
    const { workArea } = screen.getDisplayMatching(sizeBefore);
    const width = 360;
    win.setMinimumSize(width, 190);
    win.setBounds({ width, height: 190, x: workArea.x + workArea.width - width - 16, y: workArea.y + 16 });
    win.setAlwaysOnTop(true, 'floating');
  } else if (small === false && sizeBefore) {
    win.setAlwaysOnTop(false);
    win.setMinimumSize(360, 480);
    win.setBounds(sizeBefore);
    sizeBefore = null;
  }
});

/** What version 1 saved, so its tasks can be brought over. The old file is only read. */
ipcMain.handle('old-data', async (event) => {
  if (!fromOurPage(event)) return null;
  try {
    const file = JSON.parse(await readFile(path.join(app.getPath('userData'), 'config.json'), 'utf8'));
    return file['prime-it-task-storage']?.state ?? null;
  } catch {
    return null; // version 1 was never used here
  }
});

// Two copies would overwrite each other's data.
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  void app.whenReady().then(() => {
    createWindow();
    app.on('activate', () => { if (!win) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
