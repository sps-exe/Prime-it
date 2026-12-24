// Cloud sync and backup (Pro): one JSON row per account, protected by row level security
// (supabase/migrations/12_lock_down_and_cloud_sync.sql).
import { create } from 'zustand';
import { supabase } from './supabase';
import { useTaskStore } from '../store/useTaskStore';
import { dataOf, mergeData, readData } from './logic';

export const useSync = create<{ state: 'off' | 'saving' | 'saved' | 'error'; at: number }>(() => ({ state: 'off', at: 0 }));

let running = false;
let lastPushed = '';

export async function syncNow() {
    const { ownerId, userTier } = useTaskStore.getState();
    if (running || !ownerId || userTier === 'free') return;
    running = true;
    useSync.setState({ state: 'saving' });
    try {
        const { data: row, error } = await supabase.from('user_data').select('data').eq('user_id', ownerId).maybeSingle();
        if (error) throw error;
        // The account can change while we wait.
        if (useTaskStore.getState().ownerId !== ownerId) return;
        const local = dataOf(useTaskStore.getState());
        const remote = readData(row?.data);
        const merged = remote ? mergeData(local, remote) : local;
        const text = JSON.stringify(merged);
        if (text !== JSON.stringify(local)) useTaskStore.setState(merged);
        if (text !== JSON.stringify(row?.data)) {
            const { error: failed } = await supabase.from('user_data').upsert({ user_id: ownerId, data: merged, updated_at: new Date().toISOString() });
            if (failed) throw failed;
        }
        lastPushed = text;
        useSync.setState({ state: 'saved', at: Date.now() });
    } catch (e) {
        console.error('Cloud sync failed:', e);
        useSync.setState({ state: 'error' });
    } finally {
        running = false;
    }
}

/** Sync at start, then every half minute when something changed, and every five minutes anyway. */
export function startSync() {
    void syncNow();
    let ticks = 0;
    const timer = setInterval(() => {
        ticks += 1;
        if (ticks % 10 === 0 || JSON.stringify(dataOf(useTaskStore.getState())) !== lastPushed) void syncNow();
    }, 30_000);
    return () => clearInterval(timer);
}
