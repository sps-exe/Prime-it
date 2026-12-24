import { useTaskStore } from '../../store/useTaskStore';
import { dayKey, minutesText } from '../../lib/logic';

const GOAL = 8 * 3600; // a full ring is 8 hours of work

export function ProductivityTimer() {
    const seconds = useTaskStore((state) => state.dailyFocusHistory[dayKey()] ?? 0);
    const circumference = 2 * Math.PI * 88;

    return (
        <div className="bg-[#0f0f13] border border-purple-500/30 rounded-3xl p-4 flex justify-center">
            <div className="relative w-44 h-44">
                <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90">
                    <circle cx="100" cy="100" r="88" fill="none" stroke="#1f2937" strokeWidth="16" />
                    <circle
                        cx="100" cy="100" r="88" fill="none" stroke="url(#ring)" strokeWidth="16" strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={circumference * (1 - Math.min(seconds / GOAL, 1))}
                        opacity={seconds ? 1 : 0}
                    />
                    <defs>
                        <linearGradient id="ring"><stop offset="0%" stopColor="#8b5cf6" /><stop offset="100%" stopColor="#3b82f6" /></linearGradient>
                    </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <p className="text-sm text-gray-300">Worked today</p>
                    <p className="text-xl font-bold">{minutesText(seconds)}</p>
                </div>
            </div>
        </div>
    );
}
