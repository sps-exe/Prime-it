import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { OnboardingLayout } from './layouts/OnboardingLayout';
import { DashboardLayout } from './layouts/DashboardLayout';
import WelcomePage from './pages/Onboarding/WelcomePage';
import DashboardPage from './pages/Dashboard/DashboardPage';
import ReportsPage from './pages/Reports/ReportsPage';
import AICoachPage from './pages/AI/AICoachPage';
import AuthPage from './pages/Onboarding/AuthPage';
import SetupProfilePage from './pages/Onboarding/SetupProfilePage';
import SettingsPage from './pages/Settings/SettingsPage';
import { OverlayLayout } from './layouts/OverlayLayout';
import FocusModePage from './pages/Overlay/FocusModePage';
import { useUserStore } from './store/useUserStore';
import { useTaskStore } from './store/useTaskStore';
import { supabase } from './lib/supabase';
import { verifySubscription } from './services/payment/lemonsqueezy';
import { UpdateNotification } from './components/UpdateNotification';
import { Notices } from './components/Notices';
import { Celebrate } from './components/Celebrate';
import { Mascot } from './components/ui/Mascot';
import { hasAccounts, isDemo } from './lib/env';
import { demoUser, localUser } from './lib/auth';
import { startSync } from './lib/sync';
import { signedOut } from './lib/logic';

/** Loads the plan of a signed-in account and shows that account's data. */
async function openAccount(user: User) {
    useTaskStore.getState().switchOwner(user.id);
    useTaskStore.getState().markVisit();
    useTaskStore.getState().rolloverTasks();
    const tier = await verifySubscription(user.id);
    if (!tier || useTaskStore.getState().ownerId !== user.id) return;
    useUserStore.getState().setProfile({ email: user.email ?? '', tier });
    useTaskStore.getState().setTier(tier);
}

const hydrated = (store: { persist: { hasHydrated(): boolean; onFinishHydration(fn: () => void): () => void } }) =>
    new Promise<void>((done) => {
        if (store.persist.hasHydrated()) done();
        else store.persist.onFinishHydration(() => done());
    });

function App() {
    const user = useUserStore((state) => state.user);
    const isOnboarded = useUserStore((state) => state.isOnboarded);
    const userTier = useTaskStore((state) => state.userTier);
    const [isReady, setIsReady] = useState(false);

    useEffect(() => {
        let subscription: { unsubscribe(): void } | undefined;
        let closed = false;
        const load = async () => {
            await Promise.all([hydrated(useTaskStore), hydrated(useUserStore)]);
            if (closed) return;
            const { setUser, setSession, completeOnboarding } = useUserStore.getState();
            useTaskStore.getState().markVisit();
            useTaskStore.getState().rolloverTasks();
            // A clock that is still running must be on screen.
            if (useTaskStore.getState().timerState.isRunning && ['', '#/'].includes(window.location.hash)) window.location.hash = '#/focus';
            if (isDemo) {
                setUser(demoUser);
                completeOnboarding();
                setIsReady(true);
                return;
            }
            if (!hasAccounts) {
                if (useUserStore.getState().user?.id === localUser.id) completeOnboarding();
                setIsReady(true);
                return;
            }
            // Open with what is saved at once; check the account in the background.
            const enter = (next: User) => openAccount(next).catch((e) => console.error('Account check failed:', e));
            subscription = supabase.auth.onAuthStateChange((event, session) => {
                // Calling Supabase inside this callback deadlocks, so leave it first.
                setTimeout(() => {
                    if (!session?.user) {
                        if (signedOut(event, false)) useUserStore.getState().logout();
                        setIsReady(true);
                        return;
                    }
                    setUser(session.user);
                    setSession(session);
                    if (event === 'INITIAL_SESSION') completeOnboarding();
                    if (event !== 'TOKEN_REFRESHED') void enter(session.user);
                    setIsReady(true);
                }, 0);
            }).data.subscription;
            // Never hang on the loading screen.
            setTimeout(() => setIsReady(true), 5000);
        };
        void load();
        return () => {
            closed = true;
            subscription?.unsubscribe();
        };
    }, []);

    // In the browser, two tabs share one list, so each reads what the other saved.
    useEffect(() => {
        if (!isDemo) return;
        const reread = (e: StorageEvent) => {
            if (e.key?.endsWith('prime-it-task-storage')) void useTaskStore.persist.rehydrate();
        };
        window.addEventListener('storage', reread);
        return () => window.removeEventListener('storage', reread);
    }, []);

    // The clock runs on every page, and the day rolls over while the app stays open.
    useEffect(() => {
        let day = new Date().getDate();
        const timer = setInterval(() => {
            useTaskStore.getState().syncTimer();
            if (new Date().getDate() !== day) {
                day = new Date().getDate();
                useTaskStore.getState().markVisit();
                useTaskStore.getState().rolloverTasks();
            }
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        if (isReady && !isDemo && hasAccounts && user && userTier !== 'free') return startSync();
    }, [isReady, user?.id, userTier]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!isReady) {
        return (
            <div className="h-screen w-full flex items-center justify-center bg-ground">
                <div className="text-ink text-lg text-center"><Mascot className="w-16 h-16 mb-2" />Loading…</div>
            </div>
        );
    }

    return (
        <HashRouter>
            <UpdateNotification />
            <Notices />
            <Celebrate />
            <Routes>
                {/* Onboarding Flow */}
                <Route element={<OnboardingLayout />}>
                    <Route path="/welcome" element={<WelcomePage />} />
                    <Route path="/auth" element={<AuthPage />} />
                    <Route path="/setup-profile" element={<SetupProfilePage />} />
                </Route>

                {/* Main App */}
                <Route element={<DashboardLayout />}>
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/reports" element={<ReportsPage />} />
                    <Route path="/ai" element={<AICoachPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                </Route>

                {/* Overlay / Focus Mode */}
                <Route element={<OverlayLayout />}>
                    <Route path="/focus" element={<FocusModePage />} />
                </Route>

                <Route path="*" element={<Navigate to={user && isOnboarded ? '/dashboard' : '/welcome'} replace />} />
            </Routes>
        </HashRouter>
    );
}

export default App;
