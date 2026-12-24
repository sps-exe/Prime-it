import { Star, Flame } from 'lucide-react';
import { useUserStore } from '../../store/useUserStore';
import { useTaskStore } from '../../store/useTaskStore';
import { PremiumBadge } from '../common/PremiumBadge';
import { LEVEL_THRESHOLDS, dayKey, minutesText } from '../../lib/logic';

export function DashboardHeader() {
    const user = useUserStore((state) => state.user);
    const { xp, level, streak } = useTaskStore();
    const isPremium = useTaskStore((state) => state.isPremium());
    const worked = useTaskStore((state) => state.dailyFocusHistory[dayKey()] ?? 0);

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

                <div className="flex flex-wrap items-center gap-3">
                    <span className="font-bold text-gray-200">Today: {minutesText(worked)}</span>
                    <div className="rounded-xl border border-purple-500/30 bg-purple-500/10 px-3 py-1.5" title="Points and level">
                        <div className="flex flex-wrap items-center gap-x-3 text-sm font-bold">
                            <span>Level {level}</span>
                            <span className="flex items-center gap-1"><Star className="w-4 h-4 text-yellow-400" fill="currentColor" />{xp.toLocaleString()} points</span>
                            <span className="flex items-center gap-1 text-orange-300"><Flame className="w-4 h-4" />{streak} day{streak === 1 ? '' : 's'}</span>
                        </div>
                        <div className="h-1.5 mt-1 bg-white/10 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-purple-400 to-blue-400" style={{ width: `${progress}%` }} />
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
