import { useState } from 'react';
import { Star, Flame, Crown, Settings, LogOut, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useUserStore } from '../../store/useUserStore';
import { useTaskStore } from '../../store/useTaskStore';
import { PaywallModal } from '../common/PaywallModal';
import { PremiumBadge } from '../common/PremiumBadge';
import { LEVEL_THRESHOLDS } from '../../lib/logic';
import { auth } from '../../lib/auth';
import { isDemo } from '../../lib/env';

export function DashboardHeader() {
    const navigate = useNavigate();
    const user = useUserStore((state) => state.user);
    const { xp, level, streak } = useTaskStore();
    const isPremium = useTaskStore((state) => state.isPremium());
    const [isPaywallOpen, setIsPaywallOpen] = useState(false);
    const [isProfileOpen, setIsProfileOpen] = useState(false);

    const name: string = user?.user_metadata?.first_name || user?.email?.split('@')[0] || 'Friend';
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const from = LEVEL_THRESHOLDS[level - 1] ?? 0;
    const to = LEVEL_THRESHOLDS[level];
    const progress = to ? Math.min(100, ((xp - from) / (to - from)) * 100) : 100;

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-bold">{greeting}, {name}</h1>
                    {isPremium && <PremiumBadge />}
                </div>

                <div className="flex items-center gap-2">
                    <div className="rounded-xl border border-purple-500/30 bg-purple-500/10 px-3 py-1.5" title="Points and level">
                        <div className="flex items-center gap-3 text-sm font-bold">
                            <span>Level {level}</span>
                            <span className="flex items-center gap-1"><Star className="w-4 h-4 text-yellow-400" fill="currentColor" />{xp.toLocaleString()} points</span>
                            <span className="flex items-center gap-1 text-orange-300"><Flame className="w-4 h-4" />{streak} day{streak === 1 ? '' : 's'}</span>
                        </div>
                        <div className="h-1.5 mt-1 bg-white/10 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-purple-400 to-blue-400" style={{ width: `${progress}%` }} />
                        </div>
                    </div>

                    {!isPremium && (
                        <button onClick={() => setIsPaywallOpen(true)} className="btn !border-transparent !bg-amber-500 !text-black">
                            <Crown className="w-4 h-4" /> Upgrade
                        </button>
                    )}
                    <button onClick={() => navigate('/settings')} className="btn"><Settings className="w-4 h-4" /> Settings</button>

                    <div className="relative">
                        <button className="btn" aria-expanded={isProfileOpen} onClick={() => setIsProfileOpen(!isProfileOpen)}><User className="w-4 h-4" /> Me</button>
                        {isProfileOpen && (
                            <div className="absolute top-12 right-0 w-56 bg-[#1e1e24] border border-white/15 rounded-xl shadow-2xl z-50 p-2">
                                <p className="px-2 font-bold truncate">{name}</p>
                                <p className="px-2 pb-2 text-sm text-gray-400 truncate">{user?.email}</p>
                                {!isDemo && (
                                    <button className="btn w-full !text-red-300" onClick={async () => { await auth.fullSignOut(); navigate('/welcome'); }}>
                                        <LogOut className="w-4 h-4" /> Log out
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <PaywallModal isOpen={isPaywallOpen} onClose={() => setIsPaywallOpen(false)} />
        </>
    );
}
