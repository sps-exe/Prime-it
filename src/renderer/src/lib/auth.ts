import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { forgetSession } from './logic';

const person = (id: string, name: string, email: string) =>
    ({ id, email, user_metadata: { first_name: name }, app_metadata: {}, aud: 'none', created_at: '' }) as unknown as User;

/** The made-up person of the browser demo. */
export const demoUser = person('demo', 'Sam', 'sample data');
/** Used only when a copy was built without an account server. */
export const localUser = person('local', 'Friend', 'only on this computer');

export const auth = {
    signUp: (email: string, password: string) => supabase.auth.signUp({ email, password }),
    signIn: (email: string, password: string) => supabase.auth.signInWithPassword({ email, password }),
    updateUserMetadata: (metadata: { first_name?: string }) => supabase.auth.updateUser({ data: metadata }),

    /** Signs out, forgets the AI key and hides this account's tasks from the next one. */
    fullSignOut: async () => {
        try {
            const { useUserStore } = await import('../store/useUserStore');
            const { useTaskStore } = await import('../store/useTaskStore');
            const { syncNow } = await import('./sync');
            useTaskStore.getState().pauseTimer();
            if (useUserStore.getState().user?.id !== localUser.id) {
                await Promise.race([syncNow(), new Promise((r) => setTimeout(r, 4000))]);
                await Promise.race([supabase.auth.signOut({ scope: 'local' }), new Promise((r) => setTimeout(r, 4000))]);
                forgetSession(localStorage, Object.keys(localStorage));
                localStorage.removeItem('gemini_api_key');
                useTaskStore.getState().switchOwner('signed-out');
                useTaskStore.getState().setTier('free');
            }
            useUserStore.getState().logout();
            return { error: null };
        } catch (error) {
            console.error('Full Sign Out Error:', error);
            return { error };
        }
    },
};
