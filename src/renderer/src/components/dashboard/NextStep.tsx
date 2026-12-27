import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Play } from 'lucide-react';
import { useTaskStore } from '../../store/useTaskStore';
import { startOn } from '../../lib/prime';
import { Wedge } from '../ui/Wedge';
import { flyText } from '../../lib/fx';
import { skyNow } from '../../lib/sky';

/** The one obvious next step: write a task, then start it. */
export function NextStep() {
    const navigate = useNavigate();
    const [title, setTitle] = useState('');
    const input = useRef<HTMLInputElement>(null);
    const addTask = useTaskStore((s) => s.addTask);
    const next = useTaskStore((s) => s.tasks.find((t) => t.id === s.activeTaskId && t.columnId === 'today') ?? s.tasks.find((t) => t.columnId === 'today'));

    const add = (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim()) return input.current?.focus();
        flyText(title.trim(), input.current!, document.querySelector('[data-next]') ?? input.current);
        addTask(title, 25, 'today', undefined, 'medium');
        setTitle('');
    };

    return (
        <section className="sky mb-4 lg:mb-6 overflow-hidden rounded-3xl border-2 border-ink p-4 lg:p-6 flex flex-col lg:flex-row gap-3 lg:items-center" style={{ background: skyNow() }}>
            <span aria-hidden className="orb w-40 h-40 -right-8 -top-14" />
            <form onSubmit={add} className="flex flex-wrap flex-1 gap-2">
                <input ref={input} autoFocus className="field flex-1 min-w-52 text-lg" aria-label="What do you want to do today?" placeholder="What do you want to do today?" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
                <button className={next ? 'btn' : 'btn btn-main'}><Plus className="w-5 h-5" /> Add</button>
            </form>
            {next ? (
                <button key={next.id} data-next className="btn btn-main pop-in !min-h-14 text-lg max-w-full lg:max-w-md" onClick={() => startOn(next.id, navigate)}>
                    <Play className="w-5 h-5 shrink-0 fill-current" /> <span className="truncate">Start: {next.title}</span>
                    <Wedge part={next.duration / 60} className="w-7 h-7" color="var(--color-sun)" />
                </button>
            ) : (
                <p data-next className="lg:max-w-xs">Type one thing and press Add. Then a Start button shows up here.</p>
            )}
        </section>
    );
}
