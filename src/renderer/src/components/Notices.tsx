import { useEffect } from 'react';
import { Undo2, X, Moon, Check } from 'lucide-react';
import { useTaskStore } from '../store/useTaskStore';
import { minutesText } from '../lib/logic';

/** Small messages at the bottom (with Undo), and the question after a long pause. */
export function Notices() {
    const notice = useTaskStore((s) => s.notice);
    const away = useTaskStore((s) => s.timerState.away);
    const clearNotice = useTaskStore((s) => s.clearNotice);
    const answerAway = useTaskStore((s) => s.answerAway);

    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(clearNotice, 8000);
        return () => clearTimeout(timer);
    }, [notice, clearNotice]);

    return (
        <div className="fixed inset-x-0 bottom-24 z-[10000] flex flex-col items-center gap-2 px-3 pointer-events-none">
            {away > 0 && (
                <div role="alertdialog" className="pointer-events-auto max-w-sm rounded-2xl border border-purple-500/50 bg-[#1a1a20] p-4 text-center shadow-2xl">
                    <p className="font-bold text-white">The timer stopped: you were away {minutesText(away)}.</p>
                    <p className="text-sm text-gray-300 mb-3">Were you working in that time?</p>
                    <div className="flex gap-2 justify-center">
                        <button className="btn btn-main" onClick={() => answerAway(false)}><Moon className="w-4 h-4" /> No, I was away</button>
                        <button className="btn" onClick={() => answerAway(true)}><Check className="w-4 h-4" /> Yes, count it</button>
                    </div>
                </div>
            )}
            {notice && (
                <div role="status" className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/15 bg-[#25252e] py-2 pl-4 pr-2 shadow-2xl">
                    <span className="text-sm text-white">{notice.text}</span>
                    {notice.undo && (
                        <button className="btn btn-main" onClick={() => { notice.undo!(); clearNotice(); }}><Undo2 className="w-4 h-4" /> Undo</button>
                    )}
                    <button aria-label="Close message" className="p-2 text-gray-400 hover:text-white" onClick={clearNotice}><X className="w-4 h-4" /></button>
                </div>
            )}
        </div>
    );
}
