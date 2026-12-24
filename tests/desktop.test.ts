// Runs the real main process code against a stand-in for Electron.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const folder = mkdtempSync(path.join(tmpdir(), 'prime-it-'));
const opened: string[] = [];
const handlers: Record<string, (event: unknown, value?: unknown) => unknown> = {};
let openWindow: (d: { url: string }) => { action: string };
let navigate: (e: { preventDefault(): void }) => void;
let permission: (w: unknown, name: string, answer: (ok: boolean) => void) => void;

class BrowserWindow {
  static made: BrowserWindow;
  bounds = { x: 100, y: 80, width: 1240, height: 860 };
  onTop = false;
  options: { webPreferences: Record<string, unknown> };
  webContents = {
    setWindowOpenHandler: (f: typeof openWindow) => { openWindow = f; },
    on: (_: string, f: typeof navigate) => { navigate = f; },
    session: { setPermissionRequestHandler: (f: typeof permission) => { permission = f; } },
  };
  constructor(options: BrowserWindow['options']) { this.options = options; BrowserWindow.made = this; }
  on() {}
  loadFile() {}
  isMaximized() { return false; }
  getBounds() { return { ...this.bounds }; }
  setBounds(b: object) { Object.assign(this.bounds, b); }
  setMinimumSize() {}
  setAlwaysOnTop(on: boolean) { this.onTop = on; }
}
Object.assign(globalThis, {
  standIn: {
    BrowserWindow,
    app: { requestSingleInstanceLock: () => true, on() {}, whenReady: async () => {}, getPath: () => folder, quit() {} },
    ipcMain: { handle: (name: string, f: (typeof handlers)[string]) => { handlers[name] = f; } },
    screen: { getDisplayMatching: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1040 } }) },
    shell: { openExternal: async (url: string) => { opened.push(url); } },
  },
});
registerHooks({
  resolve: (name, context, next) => (name === 'electron' ? { url: 'stand-in:electron', shortCircuit: true } : next(name, context)),
  load: (url, context, next) => (url === 'stand-in:electron'
    ? { format: 'module', shortCircuit: true, source: 'export const { app, BrowserWindow, ipcMain, screen, shell } = globalThis.standIn;' }
    : next(url, context)),
});
await import('../src/main/index.ts');
await new Promise((done) => setImmediate(done));
const win = BrowserWindow.made;
const own = { sender: win.webContents };

test('the page has no access to Node', () => {
  const { contextIsolation, nodeIntegration, sandbox } = win.options.webPreferences;
  assert.deepEqual({ contextIsolation, nodeIntegration, sandbox }, { contextIsolation: true, nodeIntegration: false, sandbox: true });
});

test('only https links leave the app, and the window never navigates away', () => {
  for (const url of ['https://github.com/sps-exe', 'file:///C:/Windows', 'http://example.com', 'ms-settings:']) assert.equal(openWindow({ url }).action, 'deny');
  assert.deepEqual(opened, ['https://github.com/sps-exe']);
  let stopped = false;
  navigate({ preventDefault: () => { stopped = true; } });
  assert.ok(stopped);
  permission(null, 'geolocation', (ok) => assert.equal(ok, false));
});

test('the small window goes back to its old size and place', () => {
  const before = win.getBounds();
  handlers['set-small']({ sender: 'another page' }, true);
  handlers['set-small'](own, 'yes');
  assert.deepEqual(win.getBounds(), before);
  handlers['set-small'](own, true);
  handlers['set-small'](own, true);
  assert.equal(win.onTop, true);
  assert.deepEqual(win.getBounds(), { x: 1544, y: 16, width: 360, height: 190 });
  handlers['set-small'](own, false);
  assert.equal(win.onTop, false);
  assert.deepEqual(win.getBounds(), before);
});

test('data from version 1 is read when it is there', async () => {
  assert.equal(await handlers['old-data'](own), null);
  writeFileSync(path.join(folder, 'config.json'), JSON.stringify({ 'prime-it-task-storage': { state: { tasks: [] } } }));
  assert.deepEqual(await handlers['old-data'](own), { tasks: [] });
  assert.equal(await handlers['old-data']({ sender: 'another page' }), null);
});
