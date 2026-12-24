import { Download, Crown } from 'lucide-react';
import { isDemo } from '../lib/env';
import { useTaskStore } from '../store/useTaskStore';

export function DemoBar() {
    const tier = useTaskStore((s) => s.userTier);
    const setTier = useTaskStore((s) => s.setTier);
    if (!isDemo) return null;
    return (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-amber-400 px-3 py-1.5 text-sm font-bold text-black">
            <span>Demo with sample data. It stays in this browser; no account, no payments.</span>
            <button className="inline-flex items-center gap-1 underline" onClick={() => setTier(tier === 'free' ? 'pro' : 'free')}>
                <Crown className="w-4 h-4" /> {tier === 'free' ? 'Look at the Pro screens' : 'Back to free'}
            </button>
            <a className="inline-flex items-center gap-1 underline" href="https://github.com/sps-exe/Prime-it/releases" target="_blank" rel="noreferrer">
                <Download className="w-4 h-4" /> Get the app
            </a>
        </div>
    );
}
