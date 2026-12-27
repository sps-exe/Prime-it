import { Task } from '../../types';
import { Check, FileText, MoreHorizontal, Copy, Calendar, ArrowRightLeft, Trash2, Mic, Pause, Play, X, Bold, Italic, Strikethrough, List as ListIcon, ListChecks, Undo, Redo, AlertTriangle, Zap, Brain, Flame, Plus, RotateCcw, Pencil } from 'lucide-react';
import { useTaskStore } from '../../store/useTaskStore';
import { clsx } from 'clsx';
import { useState, useRef } from 'react';
import { Modal } from '../ui/Modal';
import { useNavigate } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { COLUMNS } from './columns';
import { Note } from './Note';
import { Wedge } from '../ui/Wedge';
import { dayKey, parseDay, startOfDay, daysBefore } from '../../lib/logic';
import { startOn } from '../../lib/prime';
import { burst, centre } from '../../lib/fx';

const DIFFICULTY = {
    easy: { label: 'Easy', color: 'text-green-900 bg-green-200', icon: Zap },
    medium: { label: 'Medium', color: 'text-yellow-950 bg-sun', icon: Flame },
    deep: { label: 'Hard', color: 'text-red-900 bg-red-200', icon: Brain },
};
const summary = 'btn w-full list-none';
const row = 'flex items-center gap-3 w-full px-3 py-2.5 text-sm text-ink hover:bg-ground rounded-lg text-left';
const small = 'btn !min-h-10 !px-2.5 !gap-1.5 text-sm';

/** Keeps a click on a button from starting a drag. */
const noDrag = { onPointerDown: (e: React.PointerEvent) => e.stopPropagation(), onKeyDown: (e: React.KeyboardEvent) => e.stopPropagation() };

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
    return (
        <Modal label={title} onClose={onClose}>
            <div className="flex items-center justify-between gap-3 mb-3">
                <h3 className="font-bold truncate">{title}</h3>
                <button className="btn shrink-0" onClick={onClose}><X className="w-4 h-4" /> Close</button>
            </div>
            {children}
        </Modal>
    );
}

export function TaskCard({ task }: { task: Task }) {
    const { moveTask, completeTask, deleteTask, addTask, updateTask, lists, say } = useTaskStore();
    const navigate = useNavigate();
    const [open, setOpen] = useState<'menu' | 'edit' | 'notes' | 'steps' | null>(null);

    const due = task.scheduledDate;
    const done = task.columnId === 'done';
    const isOverdue = !done && due !== undefined && due < startOfDay();
    const difficulty = task.difficulty ? DIFFICULTY[task.difficulty] : null;
    const steps = task.subtasks ?? [];
    const close = () => setOpen(null);

    const schedule = (date: number | undefined) => {
        updateTask(task.id, { scheduledDate: date });
        if (date !== undefined && startOfDay(date) === startOfDay()) moveTask(task.id, 'today');
        close();
    };

    return (
        <>
            <div className={clsx('p-3 rounded-xl border-2 cursor-grab space-y-2', isOverdue ? 'border-tomato bg-red-50' : 'bg-white border-line hover:border-ink')}>
                <p className={clsx('font-medium leading-snug break-words', done ? 'text-mute line-through' : 'text-ink')}>{task.title}</p>

                <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-mute">
                    <span className="flex items-center gap-1.5"><Wedge part={task.duration / 60} />{task.duration} min</span>
                    {difficulty && <span className={clsx('px-2 py-0.5 rounded-full flex items-center gap-1', difficulty.color)}><difficulty.icon className="w-3 h-3" />{difficulty.label}</span>}
                    {isOverdue && <span className="px-2 py-0.5 rounded-full bg-tomato text-white flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Late</span>}
                    {due !== undefined && !isOverdue && !done && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(due).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>}
                    {steps.length > 0 && <span className="flex items-center gap-1"><ListChecks className="w-3 h-3" />{steps.filter((s) => s.done).length}/{steps.length}</span>}
                </div>

                {task.notes && <p className="text-sm text-mute line-clamp-2 break-words"><Note text={task.notes} /></p>}

                <div {...noDrag} className="flex items-center gap-2 cursor-default">
                    {!done && (
                        <button className="btn !px-0 w-11 shrink-0 !rounded-full !border-leaf" aria-label="Done" title="Done" onClick={(e) => { const at = centre(e.currentTarget); const r = completeTask(task.id); if (r) burst(...at, r.xp ? `+${r.xp}` : ''); if (r) say(r.xp ? `Well done! +${r.xp} points` : 'Well done!'); }}><Check className="w-5 h-5 text-leaf" /></button>
                    )}
                    {done ? <button className="btn flex-1" onClick={() => moveTask(task.id, 'today')}><RotateCcw className="w-4 h-4" /> Not done</button>
                        : task.columnId === 'today' ? <button className="btn btn-main flex-1" onClick={() => startOn(task.id, navigate)}><Play className="w-4 h-4 fill-current" /> Start</button>
                        : <button className="btn flex-1" onClick={() => moveTask(task.id, 'today')}>Do today</button>}
                    <button className="btn !px-0 w-11 shrink-0" aria-label="More" title="More" onClick={() => setOpen('menu')}><MoreHorizontal className="w-5 h-5" /></button>
                </div>
            </div>

            {open === 'menu' && (
                <Dialog title={task.title} onClose={close}>
                    <div className="space-y-3">
                        <div>
                            <p className="text-sm text-mute mb-1 flex items-center gap-2"><ArrowRightLeft className="w-4 h-4" /> Move to</p>
                            <div className="grid grid-cols-2 gap-2">
                                {COLUMNS.map((c) => <button key={c.id} className={small} disabled={c.id === task.columnId} onClick={() => { moveTask(task.id, c.id); close(); }}>{c.title}</button>)}
                            </div>
                        </div>
                        <button className={row} onClick={() => setOpen('edit')}><Pencil className="w-4 h-4" /> Edit</button>
                        <button className={row} onClick={() => setOpen('notes')}><FileText className="w-4 h-4" /> Notes</button>
                        <button className={row} onClick={() => setOpen('steps')}><ListChecks className="w-4 h-4" /> Small steps</button>
                        <button className={`${row} !text-tomato`} onClick={() => deleteTask(task.id)}><Trash2 className="w-4 h-4" /> Delete</button>
                        <details className="space-y-3">
                            <summary className={summary}>More options</summary>
                            <div>
                                <p className="text-sm text-mute mb-1 flex items-center gap-2"><Calendar className="w-4 h-4" /> When is it due?</p>
                                <div className="grid grid-cols-2 gap-2">
                                    <button className={small} onClick={() => schedule(startOfDay())}>Due today</button>
                                    <button className={small} onClick={() => schedule(startOfDay(daysBefore(-1)))}>Due tomorrow</button>
                                    <input type="date" aria-label="Pick a date" className="field !min-h-10" value={due !== undefined ? dayKey(due) : ''} min={dayKey()} onChange={(e) => { const date = parseDay(e.target.value); if (date && date >= startOfDay()) schedule(date); }} />
                                    <button className={small} disabled={due === undefined} onClick={() => schedule(undefined)}>No date</button>
                                </div>
                            </div>
                            <label className="block text-sm text-mute">
                                Change list
                                <select className="field w-full mt-1" value={task.listId ?? ''} onChange={(e) => { updateTask(task.id, { listId: e.target.value }); close(); }}>
                                    {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                                </select>
                            </label>
                            <button className={row} onClick={() => { addTask(`${task.title} (Copy)`, task.duration, done ? 'today' : task.columnId, task.listId, task.difficulty); close(); }}><Copy className="w-4 h-4" /> Make a copy</button>
                        </details>
                    </div>
                </Dialog>
            )}
            {open === 'edit' && <Edit task={task} onClose={close} />}
            {open === 'steps' && <Steps task={task} onClose={close} />}
            {open === 'notes' && <NotesEditor task={task} onClose={close} />}
        </>
    );
}

function Edit({ task, onClose }: { task: Task; onClose: () => void }) {
    const updateTask = useTaskStore((s) => s.updateTask);
    const [title, setTitle] = useState(task.title);
    const [minutes, setMinutes] = useState(String(task.duration));
    const [level, setLevel] = useState(task.difficulty ?? '');
    const save = (e: React.FormEvent) => {
        e.preventDefault();
        updateTask(task.id, { title: title.trim(), duration: Number(minutes), difficulty: (level || undefined) as Task['difficulty'] });
        onClose();
    };
    return (
        <Dialog title="Edit task" onClose={onClose}>
            <form className="space-y-3" onSubmit={save}>
                <label className="block text-sm text-mute">Name
                    <input data-autofocus required pattern=".*\S.*" maxLength={200} className="field w-full mt-1" value={title} onChange={(e) => setTitle(e.target.value)} />
                </label>
                <label className="block text-sm text-mute">Minutes
                    <input type="number" required min={1} max={600} className="field w-full mt-1" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
                </label>
                <label className="block text-sm text-mute">How hard is it?
                    <select className="field w-full mt-1" value={level} onChange={(e) => setLevel(e.target.value)}>
                        <option value="">Not set</option>
                        {Object.entries(DIFFICULTY).map(([id, d]) => <option key={id} value={id}>{d.label}</option>)}
                    </select>
                </label>
                <button className="btn btn-main w-full">Save</button>
            </form>
        </Dialog>
    );
}

function Steps({ task, onClose }: { task: Task; onClose: () => void }) {
    const updateTask = useTaskStore((s) => s.updateTask);
    const [title, setTitle] = useState('');
    const steps = task.subtasks ?? [];
    const save = (subtasks: Task['subtasks']) => updateTask(task.id, { subtasks });
    return (
        <Dialog title={`Small steps: ${task.title}`} onClose={onClose}>
            <ul className="space-y-1 mb-3">
                {steps.map((step) => (
                    <li key={step.id} className="flex items-center gap-2">
                        <label className="flex flex-1 items-center gap-3 py-2 break-all">
                            <input type="checkbox" className="w-5 h-5 accent-leaf shrink-0" checked={step.done} onChange={() => save(steps.map((s) => (s.id === step.id ? { ...s, done: !s.done } : s)))} />
                            <span className={clsx(step.done && 'line-through text-mute')}>{step.title}</span>
                        </label>
                        <button className="btn !px-2" aria-label={`Remove ${step.title}`} onClick={() => save(steps.filter((s) => s.id !== step.id))}><X className="w-4 h-4" /></button>
                    </li>
                ))}
            </ul>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (title.trim()) { save([...steps, { id: uuidv4(), title: title.trim(), done: false }]); setTitle(''); } }}>
                <input data-autofocus className="field flex-1 min-w-0" aria-label="New small step" placeholder="One small step" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
                <button className="btn" disabled={!title.trim()}><Plus className="w-4 h-4" /> Add</button>
            </form>
        </Dialog>
    );
}

interface Recognition {
    continuous: boolean; interimResults: boolean; lang: string;
    onresult: (e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void;
    onerror: () => void; onend: () => void;
    start(): void; stop(): void;
}

function NotesEditor({ task, onClose }: { task: Task; onClose: () => void }) {
    const updateTask = useTaskStore((s) => s.updateTask);
    const [history, setHistory] = useState({ past: [] as string[], text: task.notes ?? '', future: [] as string[] });
    const [voice, setVoice] = useState<'off' | 'listening' | 'paused'>('off');
    const [voiceError, setVoiceError] = useState('');
    const area = useRef<HTMLTextAreaElement>(null);
    const recognition = useRef<Recognition | null>(null);
    const text = history.text;

    // Saved as you type, so nothing is lost when the window closes.
    const write = (next: string) => {
        setHistory((h) => ({ past: [...h.past.slice(-99), h.text], text: next, future: [] }));
        updateTask(task.id, { notes: next });
    };
    const undo = () => {
        if (!history.past.length) return;
        const next = history.past[history.past.length - 1];
        setHistory({ past: history.past.slice(0, -1), text: next, future: [text, ...history.future] });
        updateTask(task.id, { notes: next });
    };
    const redo = () => {
        if (!history.future.length) return;
        const next = history.future[0];
        setHistory({ past: [...history.past, text], text: next, future: history.future.slice(1) });
        updateTask(task.id, { notes: next });
    };

    const wrap = (mark: string) => {
        const { selectionStart: a, selectionEnd: b } = area.current!;
        write(`${text.slice(0, a)}${mark}${text.slice(a, b) || 'words'}${mark}${text.slice(b)}`);
        area.current!.focus();
    };
    const bullet = () => {
        const a = area.current!.selectionStart;
        write(`${text.slice(0, a)}${a && text[a - 1] !== '\n' ? '\n' : ''}- ${text.slice(a)}`);
        area.current!.focus();
    };

    const stopVoice = (state: 'off' | 'paused') => {
        if (recognition.current) recognition.current.onend = () => {};
        recognition.current?.stop();
        recognition.current = null;
        setVoice(state);
    };
    const startVoice = () => {
        const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
        const Engine = w.SpeechRecognition || w.webkitSpeechRecognition;
        const fail = () => { stopVoice('off'); setVoiceError('Voice typing did not work here. On Windows press the Windows key + H instead.'); };
        if (!Engine) return fail();
        setVoiceError('');
        const r = new Engine();
        r.continuous = true;
        r.interimResults = false;
        r.lang = navigator.language || 'en-US';
        r.onresult = (e) => {
            let heard = '';
            for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) heard += e.results[i][0].transcript;
            if (!heard.trim()) return;
            setHistory((h) => {
                const next = `${h.text}${h.text ? ' ' : ''}${heard.trim()}`;
                updateTask(task.id, { notes: next });
                return { past: [...h.past, h.text], text: next, future: [] };
            });
        };
        r.onerror = fail;
        r.onend = () => setVoice('off');
        recognition.current = r;
        r.start();
        setVoice('listening');
    };

    const close = () => { stopVoice('off'); onClose(); };
    const tool = 'btn !min-h-10 !px-2.5 !gap-1 text-sm';

    return (
        <Dialog title={`Notes: ${task.title}`} onClose={close}>
            <div className="flex flex-wrap items-start gap-1 mb-2">
                {voice === 'listening'
                    ? <button className={tool} onClick={() => stopVoice('paused')}><Pause className="w-4 h-4 text-tomato" /> Pause voice</button>
                    : <button className={tool} onClick={startVoice}><Mic className="w-4 h-4" /> {voice === 'paused' ? 'Go on' : 'Speak'}</button>}
                <button className={tool} onClick={undo} disabled={!history.past.length}><Undo className="w-4 h-4" /> Undo</button>
                <details>
                    <summary className={`${tool} list-none`}>More</summary>
                    <div className="flex flex-wrap gap-1 mt-1">
                        <button className={tool} onClick={() => wrap('**')}><Bold className="w-4 h-4" /> Bold</button>
                        <button className={tool} onClick={() => wrap('_')}><Italic className="w-4 h-4" /> Slant</button>
                        <button className={tool} onClick={() => wrap('~~')}><Strikethrough className="w-4 h-4" /> Cross out</button>
                        <button className={tool} onClick={bullet}><ListIcon className="w-4 h-4" /> Dots</button>
                        <button className={tool} onClick={redo} disabled={!history.future.length}><Redo className="w-4 h-4" /> Redo</button>
                    </div>
                </details>
            </div>
            {voice === 'listening' && <p role="status" className="text-sm text-tomato mb-2 animate-pulse">Listening…</p>}
            {voiceError && <p role="alert" className="text-sm text-tomato mb-2">{voiceError}</p>}
            <textarea ref={area} data-autofocus aria-label="Note" className="field w-full !py-3 min-h-[140px]" placeholder="Type a note…" value={text} onChange={(e) => write(e.target.value)} />
            {/\*\*|_|~~|^- /m.test(text) && <div className="mt-2 rounded-lg bg-ground p-3 text-sm whitespace-pre-wrap break-words"><Note text={text} /></div>}
        </Dialog>
    );
}
