import { version } from '../../../../../package.json';

import { useState, useEffect } from 'react';
import { useUserStore } from '../../store/useUserStore';
import { useTaskStore } from '../../store/useTaskStore';
import { User, Monitor, LogOut, Key, Download, Zap, Database, Upload, Cloud } from 'lucide-react';
import { PaywallModal } from '../../components/common/PaywallModal';
import { useNavigate } from 'react-router-dom';
import { auth } from '../../lib/auth';
import { useSync, syncNow } from '../../lib/sync';
import { dataOf, readData, restoreBackup, undoRestore, dayKey } from '../../lib/logic';
import { hasAccounts, isDemo, openExternal } from '../../lib/env';

export default function SettingsPage() {
    const { user } = useUserStore();
    const { isPremium, say, replaceData } = useTaskStore();
    const sync = useSync();
    const navigate = useNavigate();
    const [apiKey, setApiKey] = useState('');
    const [isPaywallOpen, setIsPaywallOpen] = useState(false);

    // Load API key on mount
    useEffect(() => {
        const storedKey = localStorage.getItem('gemini_api_key');
        if (storedKey) setApiKey(storedKey);
    }, []);

    const handleSaveKey = () => {
        if (!apiKey.trim()) {
            localStorage.removeItem('gemini_api_key');
            return say('Key removed.');
        }
        if (/^\S{20,}$/.test(apiKey.trim())) {
            localStorage.setItem('gemini_api_key', apiKey.trim());
            say('Key saved.');
        } else {
            say('That does not look like a Gemini key. Copy the whole key, with no spaces.');
        }
    };

    const handleExportData = () => {
        const blob = new Blob([JSON.stringify(dataOf(useTaskStore.getState()), null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `prime-it-backup-${dayKey()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleLogout = async () => {
        await auth.fullSignOut();
        navigate('/welcome');
    };

    // Adds a backup to what is here; nothing gets removed, and Undo takes it back.
    const handleRestore = async (file: File | undefined) => {
        if (!file) return;
        const before = dataOf(useTaskStore.getState());
        try {
            const data = readData(JSON.parse(await file.text()));
            if (!data) throw new Error('not a backup');
            // Tasks deleted earlier come back if the backup has them.
            const after = restoreBackup(before, data);
            replaceData(after);
            say('Backup loaded.', () => replaceData(undoRestore(before, after)));
        } catch {
            say('That file is not a Prime-it backup.');
        }
    };

    return (
        <div className="stagger max-w-3xl mx-auto pb-6">
            <h1 className="text-4xl font-bold mb-6">Settings</h1>

            {/* Profile Section */}
            <section className="mb-8">
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <User className="w-5 h-5" /> Account
                </h2>
                <div className="panel p-5 sm:p-6">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-16 h-16 shrink-0 rounded-full bg-sun border-2 border-ink flex items-center justify-center text-2xl font-bold">
                            {(user?.user_metadata?.first_name || user?.email || '?')[0].toUpperCase()}
                        </div>
                        <div className="min-w-0">
                            <div className="font-bold text-lg">{user?.user_metadata?.first_name || 'User'}</div>
                            <div className="text-mute text-sm break-all">{user?.email}</div>
                            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-ground text-sm font-medium">
                                {isPremium() ? (
                                    <>
                                        <Zap className="w-3 h-3 text-tomato fill-tomato" />
                                        <span className="text-ink">Pro Plan</span>
                                    </>
                                ) : (
                                    <span className="text-mute">Free Plan</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {!isDemo && (
                        <button onClick={handleLogout} className="btn !text-tomato mb-4"><LogOut className="w-4 h-4" /> Log out</button>
                    )}

                    {!isPremium() && (
                        <div className="bg-[#fff0bf] border-2 border-ink rounded-xl p-4 flex flex-wrap gap-3 items-center justify-between">
                            <div>
                                <div className="font-bold">Upgrade to Pro</div>
                                <div className="text-sm text-mute">AI Coach, all your history, and cloud sync</div>
                            </div>
                            <button
                                onClick={() => setIsPaywallOpen(true)}
                                className="btn btn-main"
                            >
                                Upgrade
                            </button>
                        </div>
                    )}
                </div>
            </section>

            {/* AI Settings */}
            <section className="mb-8">
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <Monitor className="w-5 h-5" /> AI Coach key
                </h2>
                <div className="panel p-5 sm:p-6">
                    <div className="flex items-start gap-4">
                        <div className="flex-1 min-w-0">
                            <label className="block text-sm font-medium text-mute mb-2">Your Google Gemini key (under 18? Ask an adult)</label>
                            <div className="flex gap-2">
                                <div className="relative flex-1 min-w-0">
                                    <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-mute" />
                                    <input
                                        type="password"
                                        aria-label="AI Coach key"
                                        value={apiKey}
                                        onChange={(e) => setApiKey(e.target.value)}
                                        placeholder="Paste your key"
                                        className="field w-full !pl-9"
                                    />
                                </div>
                                <button
                                    onClick={handleSaveKey}
                                    className="btn"
                                >
                                    Save
                                </button>
                            </div>
                            <p className="text-sm text-mute mt-2">
                                Free from Google. Only kept on this computer. Save an empty box to remove it.
                                <button onClick={() => openExternal('https://aistudio.google.com/apikey')} className="text-leaf underline ml-1">Get a free key</button>
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Your backup */}
            <section className="mb-8">
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <Database className="w-5 h-5" /> Your backup
                </h2>
                <div className="panel p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <div className="font-bold">Backup file</div>
                            <div className="text-sm text-mute">All your tasks and history, on your computer.</div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <button onClick={handleExportData} className="btn"><Download className="w-4 h-4" /> Save backup</button>
                            <label className="btn cursor-pointer relative focus-within:outline-3 focus-within:outline-sea">
                                <Upload className="w-4 h-4" /> Load backup
                                <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void handleRestore(e.target.files?.[0]); e.target.value = ''; }} />
                            </label>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 mt-5 pt-5 border-t-2 border-line">
                        <div>
                            <div className="font-bold">Cloud sync (Pro)</div>
                            <div className="text-sm text-mute" role="status">
                                {isDemo ? 'Not part of the demo.' : !hasAccounts ? 'This copy has no account server.' : !isPremium() ? 'Keeps your tasks the same on your computers.'
                                    : sync.state === 'saved' ? `Saved online at ${new Date(sync.at).toLocaleTimeString()}.` : sync.state === 'saving' ? 'Saving…'
                                    : sync.state === 'error' ? 'Could not reach the cloud. Your tasks are safe on this computer.' : 'Not synced yet.'}
                            </div>
                        </div>
                        {!isDemo && hasAccounts && (
                            <button className="btn" onClick={() => (isPremium() ? void syncNow() : setIsPaywallOpen(true))}><Cloud className="w-4 h-4" /> Sync now</button>
                        )}
                    </div>
                </div>
            </section>

            <div className="text-center text-sm text-mute">
                v{version}
            </div>

            <PaywallModal
                isOpen={isPaywallOpen}
                onClose={() => setIsPaywallOpen(false)}
            />
        </div>
    );
}
