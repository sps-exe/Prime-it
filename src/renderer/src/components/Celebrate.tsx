import { useEffect, useRef, useState } from 'react';
import { useTaskStore } from '../store/useTaskStore';
import { burst } from '../lib/fx';

/** "Level up!" across the screen. It never takes a click and leaves by itself. */
export function Celebrate() {
    const level = useTaskStore((s) => s.level);
    const owner = useTaskStore((s) => s.ownerId);
    const before = useRef({ level, owner });
    const [shown, setShown] = useState(0);

    useEffect(() => {
        const last = before.current;
        before.current = { level, owner };
        if (owner !== last.owner || level <= last.level) return;
        setShown(level);
        burst(window.innerWidth / 2, window.innerHeight / 2, '', 90);
        const timer = setTimeout(() => setShown(0), 2600);
        return () => clearTimeout(timer);
    }, [level, owner]);

    if (!shown) return null;
    return (
        <div role="status" className="level-up fixed inset-0 z-[10000] pointer-events-none grid place-items-center overflow-hidden">
            <div className="level-rays" aria-hidden />
            <p className="level-card rounded-3xl border-4 border-ink bg-sun px-8 py-4 text-center text-4xl font-bold shadow-2xl">Level up!<br />Level {shown}</p>
        </div>
    );
}
