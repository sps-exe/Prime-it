import Store from 'electron-store';
import { ipcMain } from 'electron';

// The only two things the page saves.
const KEYS = ['prime-it-task-storage', 'prime-it-user-storage'];

export function setupStoreHandlers() {
    const store = new Store<Record<string, unknown>>();

    ipcMain.handle('get-store-value', (_, key: string) => (KEYS.includes(key) ? store.get(key) : undefined));

    ipcMain.handle('set-store-value', (_, key: string, value: unknown) => {
        if (!KEYS.includes(key)) return;
        if (value === undefined || value === null) store.delete(key);
        else store.set(key, value);
    });
}
