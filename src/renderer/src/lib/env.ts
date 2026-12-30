import type { StateStorage } from 'zustand/middleware';

interface Bridge {
    invoke(channel: string, ...args: unknown[]): Promise<unknown>;
    on(channel: string, listener: (event: unknown, ...args: never[]) => void): unknown;
    off(channel: string, listener: (event: unknown, ...args: never[]) => void): unknown;
    getStoreValue(key: string): Promise<unknown>;
    setStoreValue(key: string, value: unknown): Promise<void>;
}

export const bridge = (window as unknown as { ipcRenderer?: Bridge }).ipcRenderer;

/** In a browser this is the public demo: sample data, no account, nothing is sent anywhere. */
export const isDemo = !bridge;

/** False when this copy was built without an account server (no VITE_SUPABASE_*). */
export const hasAccounts = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

export const invoke = async (channel: string, ...args: unknown[]) => {
    try {
        await bridge?.invoke(channel, ...args);
    } catch (e) {
        console.error(channel, e);
    }
};

export const openExternal = (url: string) => {
    if (bridge) void invoke('open-external', url);
    else window.open(url, '_blank', 'noopener');
};

const DEMO = 'prime-it-demo:';
export const storage: StateStorage = {
    getItem: async (name) => {
        try {
            if (!bridge) {
                const saved = localStorage.getItem(DEMO + name);
                if (saved) JSON.parse(saved); // unreadable text must start fresh, not leave the app loading
                return saved;
            }
            const value = await bridge.getStoreValue(name);
            return value ? JSON.stringify(value) : null;
        } catch (e) {
            console.error('Storage Get Error', e);
            return null;
        }
    },
    setItem: async (name, value) => {
        try {
            if (!bridge) localStorage.setItem(DEMO + name, value);
            else await bridge.setStoreValue(name, JSON.parse(value));
        } catch (e) {
            console.error('Storage Set Error', e);
        }
    },
    removeItem: async (name) => {
        if (!bridge) localStorage.removeItem(DEMO + name);
        else await bridge.setStoreValue(name, undefined);
    },
};
