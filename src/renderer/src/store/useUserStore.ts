
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { storage } from '../lib/env';
import { User, Session } from '@supabase/supabase-js';

interface UserState {
    isOnboarded: boolean;
    _hasHydrated: boolean;

    // Supabase Auth
    user: User | null;
    session: Session | null;
    profile: {
        tier: 'free' | 'pro' | 'lifetime';
        email: string;
    } | null;

    setUser: (user: User | null) => void;
    setSession: (session: Session | null) => void;
    setProfile: (profile: { tier: 'free' | 'pro' | 'lifetime', email: string } | null) => void;
    completeOnboarding: () => void;
    logout: () => void;
    setHasHydrated: (state: boolean) => void;
}

export const useUserStore = create<UserState>()(
    persist(
        (set) => ({
            isOnboarded: false,
            _hasHydrated: false,
            user: null,
            session: null,
            profile: null,

            setUser: (user) => set({ user }),
            setSession: (session) => set({ session }),
            setProfile: (profile) => set({ profile }),
            completeOnboarding: () => set({ isOnboarded: true }),
            logout: () => set({
                isOnboarded: false,
                user: null,
                session: null,
                profile: null
            }),
            setHasHydrated: (state) => set({ _hasHydrated: state }),
        }),
        {
            name: 'prime-it-user-storage',
            storage: createJSONStorage(() => storage),
            onRehydrateStorage: () => (state) => {
                state?.setHasHydrated(true);
            },
        }
    )
);
