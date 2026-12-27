import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Pause, Minimize2, Maximize2, Plus, SkipForward, Coffee, FileText, Check, Home, Minus, X } from 'lucide-react';
import { useTaskStore } from '../../store/useTaskStore';
import { clock, startOfDay } from '../../lib/logic';
import { invoke, isDemo } from '../../lib/env';
import type { Reward } from '../../types';
import { Wedge } from '../../components/ui/Wedge';
import { Mascot } from '../../components/ui/Mascot';
import { burst } from '../../lib/fx';

// --- CELEBRATION GIFS --- (Using direct GIPHY CDN URLs)
const CELEBRATION_GIFS = [
    "https://i.giphy.com/media/v1.Y2lkPTc5MGI3NjExcG1qNTBhY2k5OHR2bWNlMXE5YjIyZ2g3dGl0OGluYjR0azRzdWNlbSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/artj9zsVs8MFy/giphy.gif", // Leo cheers
    "https://i.giphy.com/media/v1.Y2lkPTc5MGI3NjExbTRlMjN3cWx1dnA0Z2E5YnJsZmMzZG96dGVlYjdwaTBpYnY4a3Q5biZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3oz8xAFtqoOUUrsh7W/giphy.gif", // Celebrate dance
    "https://i.giphy.com/media/v1.Y2lkPTc5MGI3NjExOWRtNWZ1cjVwb2tjNm04eGsyZWE3OXBpbGNzNGxyNW5vbnpjdTM0eiZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT9DPNb9JdOdO4GfKg/giphy.gif", // Champion
    "https://i.giphy.com/media/v1.Y2lkPTc5MGI3NjExNTZ2aTE1aW54OXA3NnNxeHJobzJqaXpvcjVheHY5am1qazliazRlMCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3o7abGQa0aRJUurpII/giphy.gif", // Yes!
    "https://i.giphy.com/media/v1.Y2lkPTc5MGI3NjExcjd5MnV1ZmFqODM0NHdkcm54aXIzZnA3MmZhdnpkb2cxZnc3NWplYSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l0MYt5jPR6QX5pnqM/giphy.gif", // Happy
    "https://i.giphy.com/media/v1.Y2lkPTc5MGI3NjExMXV6OXNudXQ3dWt4b2VqdGd3anBzMXR5OWNlc2FkMGV3aGw4OHF2YiZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/26u4cqiYI30juCOGY/giphy.gif", // Excited
    "https://i.giphy.com/media/v1.Y2lkPTc5MGI3NjExZmV2N251b3g0enRlYnhxamNkZHFpMjFhMG5udHFsb3VjYTJ3dnNneCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l0HlHFRbmaZtBRhXG/giphy.gif", // Friends Joey
    "https://i.giphy.com/media/v1.Y2lkPTc5MGI3NjExYnc5OThsdm40aWNnbHR6NDV3ajRqcWNyNGpuamNwNzQ0MjZyN2JpMSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT0xeJpnrWC4XWblEk/giphy.gif", // Good job
    "https://i.giphy.com/media/v1.Y2lkPTc5MGI3NjExNzZremhhM2dhbXk5ZnQ3cjIxbDB0bnJqbWpkN2F5NWI3OGxydGJnZiZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3ohzdIuqJoo8QdKlnW/giphy.gif", // Clapping
    "https://i.giphy.com/media/v1.Y2lkPTc5MGI3NjExOWh5OGF5NXF3cjE4cWZtYWhyMjB1ZGpvbWNiNzF6cTdkZHYwNTI4YyZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/g9582DNuQppxC/giphy.gif", // Gatsby toast
    "https://i.giphy.com/media/v1.Y2lkPTc5MGI3NjExc3pqcm82azJqZWV0MnBuNnNtZW5hYWRrOXdhemZmeXZmbGRjbmw0dSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/XreQmk7ETCak0/giphy.gif", // Thumbs up
    "https://i.giphy.com/media/v1.Y2lkPTc5MGI3NjExY3dhNGt0NzV3eDlsY2ZxZ2h4cG14djB5bjl1aWhrcnpjbGppMWpieSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/11sBLVxNs7v6WA/giphy.gif" // Minions
];

const row = 'btn !flex-col !gap-0.5 !px-1 !py-1.5 text-sm';

export default function FocusModePage() {
    const navigate = useNavigate();
    const [mini, setMini] = useState(false);
    const [showNotes, setShowNotes] = useState(false);
    const [reward, setReward] = useState<(Reward & { gif: string }) | null>(null);
    const [newTaskTitle, setNewTaskTitle] = useState<string | null>(null);

    const store = useTaskStore();
    const { tasks, activeTaskId, timerState, lists, setActiveTask } = store;
    const todayTasks = tasks.filter((t) => t.columnId === 'today');
    const activeTask = tasks.find((t) => t.id === activeTaskId && t.columnId !== 'done');
    const doneTasks = tasks.filter((t) => t.columnId === 'done' && (t.completedAt ?? 0) >= startOfDay());
    const next = todayTasks.find((t) => t.id !== activeTaskId);
    const onBreak = timerState.mode === 'break';
    const over = !onBreak && timerState.remaining <= 0 && !!activeTask;

    useEffect(() => { void invoke('set-overlay-mode', true); }, []);
    useEffect(() => { void invoke('set-mini-mode', mini); }, [mini]);
    useEffect(() => { if (mini) void invoke('set-mini-mode-height', showNotes ? 300 : 150); }, [mini, showNotes]);

    // Pick a task to show, without starting its clock.
    useEffect(() => {
        if (!activeTask && todayTasks.length > 0) setActiveTask(todayTasks[0].id);
    }, [activeTask, todayTasks, setActiveTask]);

    // A beep when the time runs out or the break ends.
    const before = useRef({ over, onBreak });
    useEffect(() => {
        const rang = (over && !before.current.over) || (!onBreak && before.current.onBreak);
        before.current = { over, onBreak };
        if (!rang) return;
        try {
            const audio = new AudioContext();
            const tone = audio.createOscillator();
            tone.connect(audio.destination);
            tone.frequency.value = 880;
            tone.start();
            tone.stop(audio.currentTime + 0.4);
        } catch { /* no sound on this device */ }
    }, [over, onBreak]);

    const goHome = async () => {
        store.pauseTimer();
        await invoke('set-mini-mode', false);
        await invoke('set-overlay-mode', false);
        navigate('/dashboard');
    };
    const complete = () => {
        if (!activeTask) return;
        const result = store.completeTask(activeTask.id); // saved right away
        if (!result) return;
        burst(window.innerWidth / 2, window.innerHeight / 3, `+${result.xp}`, 70);
        setReward({ ...result, gif: CELEBRATION_GIFS[Math.floor(Math.random() * CELEBRATION_GIFS.length)] });
        setMini(false);
    };
    const skip = () => {
        if (!todayTasks.length) return;
        const i = todayTasks.findIndex((t) => t.id === activeTaskId);
        setActiveTask(todayTasks[(i + 1) % todayTasks.length].id);
    };
    const addTask = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTaskTitle?.trim()) return;
        store.addTask(newTaskTitle, 25, 'today', activeTask?.listId, 'medium');
        setNewTaskTitle(null);
    };
    const nextTask = (rest: boolean) => {
        setReward(null);
        if (next) setActiveTask(next.id);
        if (rest) store.startBreak(10 * 60);
    };

    // Each digit that changes drops into place; the others stay still.
    const time = (
        <span role="timer" aria-label={clock(timerState.remaining)} className={`font-bold tabular-nums [font-stretch:condensed] ${over ? 'text-tomato' : onBreak ? 'text-leaf' : 'text-ink'}`}>
            {[...clock(timerState.remaining)].map((c, i) => <span aria-hidden key={`${i}${c}`} className="digit">{c}</span>)}
        </span>
    );
    // The disc empties with the clock; time over is a full red disc.
    const left = over ? 1 : timerState.duration ? timerState.remaining / timerState.duration : 0;
    const discColor = onBreak ? 'var(--color-leaf)' : 'var(--color-tomato)';
    const title = onBreak ? 'Break time' : activeTask?.title ?? 'No task';
    const playButton = (className: string) => (
        <button className={className} onClick={store.toggleTimer} disabled={!activeTask && !onBreak}>
            {timerState.isRunning ? <><Pause className="w-4 h-4" /> Pause</> : <><Play className="w-4 h-4 fill-current" /> Start</>}
        </button>
    );
    const notes = activeTask && (
        <textarea className="field w-full !py-2 h-28 text-sm" aria-label="Notes for this task" placeholder="Notes for this task…" value={activeTask.notes || ''} onChange={(e) => store.updateTask(activeTask.id, { notes: e.target.value })} />
    );

    if (reward) {
        const early = Math.floor((reward.estimate * 60 - reward.taken) / 60);
        return (
            <div className="h-full overflow-y-auto relative flex flex-col items-center p-4 text-ink">
                {Array.from({ length: 24 }, (_, i) => (
                    <span key={i} aria-hidden className="confetti" style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 8) * 0.3}s`, background: ['#ff2e7e', '#ffd23f', '#b8ff5c', '#fff6e9'][i % 4] }} />
                ))}
                <div className="stagger relative panel !border-ink p-5 w-full max-w-sm my-auto text-center space-y-3">
                    <h2 className="text-4xl font-bold text-violet">Well done!</h2>
                    <p className="text-mute break-words">{reward.title}</p>
                    {!isDemo && <img src={reward.gif} alt="" className="w-full max-h-48 object-cover rounded-xl mx-auto" onError={(e) => (e.currentTarget.hidden = true)} />}
                    <p className="font-bold text-leaf">{early >= 1 && reward.taken >= 60 ? `You finished ${early} min early!` : 'You finished it!'}</p>
                    {reward.milestone > 0 && <p className="rounded-full bg-sun border-2 border-ink py-2 font-bold">{reward.milestone} tasks done in total!</p>}
                    <p className="font-bold">+{reward.xp} points{reward.multiplier > 1 && ` (extra for your streak)`} · {reward.streak} days in a row</p>
                    <button className="btn btn-main w-full !min-h-14 text-lg" autoFocus onClick={() => nextTask(false)}>
                        <SkipForward className="w-5 h-5" /> {next ? 'Next task' : 'All done'}
                    </button>
                    <button className="btn w-full" onClick={() => nextTask(true)}><Coffee className="w-4 h-4" /> Take a 10 minute break</button>
                    <p className="text-sm text-mute">Planned {reward.estimate} min · worked {Math.round(reward.taken / 60)} min</p>
                </div>
            </div>
        );
    }

    if (mini) {
        return (
            <div className="h-full overflow-y-auto p-2 text-ink">
                <div className="panel !border-ink p-2 space-y-2">
                    <div className="flex items-center gap-2 px-1 drag">
                        <span className="flex-1 min-w-0 truncate font-bold">{title}</span>
                        <Wedge part={left} color={discColor} className="w-7 h-7" />
                        <span className="text-2xl">{time}</span>
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                        {playButton(`${row} btn-main`)}
                        <button className={row} onClick={complete} disabled={!activeTask || onBreak}><Check className="w-4 h-4" /> Done</button>
                        <button className={row} onClick={() => (onBreak ? store.endBreak() : store.startBreak())}><Coffee className="w-4 h-4" /> {onBreak ? 'End' : 'Break'}</button>
                        <button className={row} onClick={() => setShowNotes(!showNotes)} aria-pressed={showNotes} disabled={!activeTask}><FileText className="w-4 h-4" /> Notes</button>
                        <button className={row} onClick={skip} disabled={todayTasks.length < 2}><SkipForward className="w-4 h-4" /> Skip</button>
                        <button className={row} onClick={() => setMini(false)}><Maximize2 className="w-4 h-4" /> Bigger</button>
                    </div>
                    {showNotes && notes}
                </div>
            </div>
        );
    }

    const list = activeTask && lists.find((l) => l.id === activeTask.listId);
    return (
        <div className="h-full w-full max-w-md mx-auto flex flex-col">
            <header className="drag flex items-center justify-between gap-2 px-3 pt-3 pb-2 [&_.btn]:text-ink">
                <button className="btn" onClick={goHome}><Home className="w-4 h-4" /> Home</button>
                <span className="text-sm font-bold">{doneTasks.length} of {todayTasks.length + doneTasks.length} done</span>
                <button className="btn" onClick={() => void invoke('minimize-window')}><Minus className="w-4 h-4" /> Hide</button>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3 space-y-3">
                <section key={onBreak ? 'break' : activeTask?.id ?? 'none'} aria-label="Current task" className="enter panel !border-ink p-4 text-center space-y-2 text-ink">
                    {onBreak || activeTask ? (
                        <>
                            <h2 className="text-lg font-bold break-words">{title}</h2>
                            {list && !onBreak && <span className="inline-block text-sm px-2 py-0.5 rounded-full bg-ground">{list.name}</span>}
                            <div className="flex justify-center py-1">
                                <span className={`relative inline-flex rounded-full ${timerState.isRunning ? 'pulse-rings' : ''}`} style={{ '--ring': discColor } as React.CSSProperties}>
                                <Wedge part={left} color={discColor} className="w-44 h-44 !border-4">
                                    {/* dial marks every 5 minutes of an hour face */}
                                    <span className="absolute inset-0 rounded-full bg-[repeating-conic-gradient(var(--color-ink)_0_1.2deg,transparent_1.2deg_30deg)] [mask:radial-gradient(closest-side,transparent_86%,black_87%)]" />
                                </Wedge>
                                </span>
                            </div>
                            <div className="text-6xl leading-none">{time}</div>
                            <p className="text-sm text-mute">{over ? 'Time is up! Press Done, or add 5 minutes.' : timerState.isRunning ? 'Counting down…' : 'Press Start when you are ready.'}</p>
                            {onBreak ? (
                                <button className="btn btn-main w-full !min-h-14 text-lg" onClick={store.endBreak}><SkipForward className="w-5 h-5" /> End break</button>
                            ) : (
                                <>
                                    {playButton('btn btn-main w-full !min-h-14 text-lg')}
                                    <button className="btn w-full !min-h-14 text-lg !bg-leaf !text-white" onClick={complete}><Check className="w-5 h-5" /> Done</button>
                                    <div className="grid grid-cols-3 gap-2">
                                        <button className={row} onClick={() => store.addMinutes(5)}><Plus className="w-4 h-4" /> 5 min</button>
                                        <button className={row} onClick={() => store.startBreak()}><Coffee className="w-4 h-4" /> Break</button>
                                        <button className={row} onClick={skip} disabled={todayTasks.length < 2}><SkipForward className="w-4 h-4" /> Skip</button>
                                    </div>
                                </>
                            )}
                        </>
                    ) : doneTasks.length > 0 ? (
                        <>
                            <Mascot className="w-24 h-24" />
                            <h2 className="text-2xl font-bold">Woohoo!</h2>
                            <p className="text-mute">All tasks done for today.</p>
                            <button className="btn btn-main w-full" onClick={goHome}><Home className="w-4 h-4" /> Go relax</button>
                        </>
                    ) : (
                        <div className="py-4"><Mascot className="w-20 h-20 mb-3" /><p className="text-mute">No task for today yet. Add one below.</p></div>
                    )}
                </section>

                {newTaskTitle === null ? (
                    <button className="btn w-full !text-ink" onClick={() => setNewTaskTitle('')}><Plus className="w-4 h-4" /> Add task</button>
                ) : (
                    <form onSubmit={addTask} onKeyDown={(e) => e.key === 'Escape' && setNewTaskTitle(null)} className="flex gap-2 text-ink">
                        <input autoFocus aria-label="New task" placeholder="What to do?" maxLength={120} className="field flex-1 min-w-0" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} />
                        <button className="btn btn-main" disabled={!newTaskTitle.trim()}><Check className="w-4 h-4" /> Add</button>
                        <button type="button" className="btn !px-2" aria-label="Cancel" onClick={() => setNewTaskTitle(null)}><X className="w-4 h-4" /></button>
                    </form>
                )}

                {todayTasks.some((t) => t.id !== activeTaskId) && <h3 className="text-sm font-bold">Up next</h3>}
                {todayTasks.filter((t) => t.id !== activeTaskId).map((task) => (
                    <button key={task.id} onClick={() => setActiveTask(task.id)} className="pop-in w-full flex items-center gap-3 p-3 rounded-xl bg-white text-ink border-2 border-line hover:border-ink hover:translate-x-1 transition-[translate] text-left">
                        <Play className="w-4 h-4 shrink-0" />
                        <span className="flex-1 min-w-0 break-words">{task.title}</span>
                        <span className="text-sm text-mute whitespace-nowrap">{task.duration} min</span>
                    </button>
                ))}

                {doneTasks.length > 0 && <h3 className="text-sm font-bold">{doneTasks.length} done</h3>}
                {doneTasks.map((task) => (
                    <p key={task.id} className="pop-in flex items-center gap-3 px-3">
                        <Check className="w-4 h-4 shrink-0 text-sun" /><span className="line-through break-words">{task.title}</span>
                    </p>
                ))}
            </div>

            <footer className="flex gap-2 p-3 border-t-2 border-white/25 [&_.btn]:text-ink">
                {activeTask && <button className="btn flex-1" onClick={() => setShowNotes(!showNotes)} aria-pressed={showNotes}><FileText className="w-4 h-4" /> Notes</button>}
                <button className="btn flex-1" onClick={() => setMini(true)} disabled={!activeTask && !onBreak}><Minimize2 className="w-4 h-4" /> Tiny window</button>
            </footer>
            {showNotes && <div className="px-3 pb-3 text-ink">{notes}</div>}
        </div>
    );
}
