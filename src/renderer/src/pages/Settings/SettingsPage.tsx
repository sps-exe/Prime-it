
import { useState, useEffect } from 'react';
import { useUserStore } from '../../store/useUserStore';
import { useTaskStore } from '../../store/useTaskStore';
import { User, Monitor, LogOut, Key, Download, Zap, Database, Upload, Cloud } from 'lucide-react';
import { PaywallModal } from '../../components/common/PaywallModal';
import { useNavigate } from 'react-router-dom';
import { auth } from '../../lib/auth';
import { useSync, syncNow } from '../../lib/sync';
import { dataOf, mergeData, readData, dayKey } from '../../lib/logic';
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
        if (apiKey.trim().startsWith('AIza') && apiKey.trim().length > 20) {
            localStorage.setItem('gemini_api_key', apiKey.trim());
            say('Key saved.');
        } else {
            say('That does not look like a Gemini key. It starts with AIza.');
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
            replaceData(mergeData({ ...before, deleted: {} }, { ...data, deleted: {} }));
            say('Backup loaded.', () => replaceData(before));
        } catch {
            say('That file is not a Prime-it backup.');
        }
    };

    return (
        <div className="max-w-3xl mx-auto pb-6">
            <h1 className="text-3xl font-bold mb-8">Settings</h1>

            {/* Profile Section */}
            <section className="mb-8">
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <User className="w-5 h-5 text-indigo-400" /> Account
                </h2>
                <div className="bg-[#1a1a20] rounded-2xl border border-white/5 p-6 backdrop-blur-sm">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-2xl font-bold">
                            {(user?.user_metadata?.first_name || user?.email || '?')[0].toUpperCase()}
                        </div>
                        <div>
                            <div className="font-bold text-lg">{user?.user_metadata?.first_name || 'User'}</div>
                            <div className="text-gray-400 text-sm">{user?.email}</div>
                            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-xs font-medium">
                                {isPremium() ? (
                                    <>
                                        <Zap className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                                        <span className="text-yellow-100">Pro Plan</span>
                                    </>
                                ) : (
                                    <span className="text-gray-400">Free Plan</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {!isPremium() && (
                        <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-4 flex items-center justify-between">
                            <div>
                                <div className="font-medium text-indigo-300">Upgrade to Pro</div>
                                <div className="text-sm text-indigo-200/60">AI Coach, all your history, and cloud sync</div>
                            </div>
                            <button
                                onClick={() => setIsPaywallOpen(true)}
                                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-semibold transition-colors"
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
                    <Monitor className="w-5 h-5 text-emerald-400" /> AI Coach key
                </h2>
                <div className="bg-[#1a1a20] rounded-2xl border border-white/5 p-6">
                    <div className="flex items-start gap-4">
                        <div className="flex-1">
                            <label className="block text-sm font-medium text-gray-300 mb-2">Gemini API Key</label>
                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                    <input
                                        type="password"
                                        value={apiKey}
                                        onChange={(e) => setApiKey(e.target.value)}
                                        placeholder="AIza..."
                                        className="w-full bg-black/30 border border-white/10 rounded-lg pl-9 pr-4 py-2 text-sm focus:border-emerald-500/50 focus:outline-none"
                                    />
                                </div>
                                <button
                                    onClick={handleSaveKey}
                                    className="btn"
                                >
                                    Save
                                </button>
                            </div>
                            <p className="text-xs text-gray-400 mt-2">
                                Free from Google. Only kept on this computer. Save an empty box to remove it.
                                <button onClick={() => openExternal('https://aistudio.google.com/apikey')} className="text-emerald-400 hover:underline ml-1">Get a free key</button>
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Data Management */}
            <section className="mb-8">
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <Database className="w-5 h-5 text-blue-400" /> Data Management
                </h2>
                <div className="bg-[#1a1a20] rounded-2xl border border-white/5 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <div className="font-medium text-white">Backup file</div>
                            <div className="text-sm text-gray-400">All your tasks and history, on your computer.</div>
                        </div>
                        <div className="flex gap-2">
                            <button onClick={handleExportData} className="btn"><Download className="w-4 h-4" /> Save backup</button>
                            <label className="btn cursor-pointer">
                                <Upload className="w-4 h-4" /> Load backup
                                <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void handleRestore(e.target.files?.[0]); e.target.value = ''; }} />
                            </label>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 mt-5 pt-5 border-t border-white/10">
                        <div>
                            <div className="font-medium text-white">Cloud sync (Pro)</div>
                            <div className="text-sm text-gray-400" role="status">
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

            {!isDemo && <div className="flex justify-center mt-6 mb-4">
                <button
                    onClick={handleLogout}
                    className="btn !text-red-300"
                >
                    <LogOut className="w-4 h-4" />
                    Sign out
                </button>
            </div>}

            <div className="text-center text-xs text-gray-400">
                v1.0.0 • Made with ❤️ by Prime-it
            </div>

            <PaywallModal
                isOpen={isPaywallOpen}
                onClose={() => setIsPaywallOpen(false)}
            />
        </div>
    );
}
