import { Star, Flame } from 'lucide-react';
import { useUserStore } from '../../store/useUserStore';
import { useTaskStore } from '../../store/useTaskStore';
import { PremiumBadge } from '../common/PremiumBadge';
import { Wedge } from '../ui/Wedge';
import { LEVEL_THRESHOLDS, dayKey, liveStreak, minutesText } from '../../lib/logic';

export function DashboardHeader() {
    const user = useUserStore((state) => state.user);
    const { xp, level } = useTaskStore();
    const streak = useTaskStore((state) => liveStreak(state.streak, state.lastStreakDate));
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
                    <h1 className="text-3xl lg:text-4xl font-bold leading-tight">{greeting}, {name}</h1>
                    {isPremium && <PremiumBadge />}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-2 font-bold">
                        {/* Today's ring: full is 8 hours of work. */}
                        <Wedge part={worked / (8 * 3600)} className="w-10 h-10" />
                        Today: {minutesText(worked)}
                    </span>
                    <div className="panel !rounded-xl px-3 py-1.5" title="Points and level">
                        <div className="flex flex-wrap items-center gap-x-3 text-sm font-bold">
                            <span>Level {level}</span>
                            <span className="flex items-center gap-1"><Star className="w-4 h-4 text-[#e2a300]" fill="currentColor" />{xp.toLocaleString()} points</span>
                            <span className="flex items-center gap-1 text-tomato"><Flame className="w-4 h-4" />{streak} day{streak === 1 ? '' : 's'}</span>
                        </div>
                        <div className="h-2 mt-1 bg-ground rounded-full overflow-hidden">
                            <div className="h-full bg-leaf" style={{ width: `${progress}%` }} />
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
