import { ArrowLeft, Search, LayoutGrid, MoreHorizontal, Plus, Zap, Flame, Brain, Play, X, Check } from 'lucide-react';
import { useTaskStore } from '../../store/useTaskStore';
import { TaskCard } from './TaskCard';
import { SortableTask } from './SortableTask';
import { ListBadge } from './ListBadge';
import { Wedge } from '../ui/Wedge';
import { Mascot } from '../ui/Mascot';
import { burst, landed } from '../../lib/fx';
import { clsx } from 'clsx';
import { useState } from 'react';
import { ColumnId, Task, Difficulty } from '../../types';
import { useNavigate } from 'react-router-dom';
import { daysBefore, parseMinutes, startOfDay } from '../../lib/logic';
import { startOn } from '../../lib/prime';
import { COLUMNS } from './columns';
import {
    DndContext, DragOverlay, closestCorners, pointerWithin, KeyboardSensor, PointerSensor, useSensor, useSensors,
    useDroppable, useDndContext, DragStartEvent, DragEndEvent,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';

interface BoardViewProps {
    listId: string;
    onBack: () => void;
}

export function BoardView({ listId, onBack }: BoardViewProps) {
    const activeList = useTaskStore((state) => state.lists.find((l) => l.id === listId));
    const { tasks, moveTask, reorderTasks } = useTaskStore();
    const [activeId, setActiveId] = useState<string | null>(null);
    const [doneFilter, setDoneFilter] = useState<'today' | 'weekly'>('today');
    const [search, setSearch] = useState<string | null>(null);
    const [grid, setGrid] = useState(false);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    if (!activeList) {
        return (
            <div className="w-full h-full flex items-center justify-center gap-4">
                <p>That list is gone.</p>
                <button onClick={onBack} className="btn btn-main"><ArrowLeft className="w-4 h-4" /> Back home</button>
            </div>
        );
    }

    const inList = tasks.filter((t) => t.listId === listId);
    const doneSince = doneFilter === 'today' ? startOfDay() : daysBefore(7);
    const column = (id: ColumnId) => inList.filter((t) =>
        t.columnId === id
        && (id !== 'done' || (t.completedAt ?? 0) >= doneSince)
        && (!search || t.title.toLowerCase().includes(search.toLowerCase())));

    // Moving happens once, on drop: passing over Done on the way must not finish the task.
    const handleDragEnd = ({ active, over }: DragEndEvent) => {
        setActiveId(null);
        if (!over || active.id === over.id) return;
        const task = tasks.find((t) => t.id === active.id);
        if (!task) return;
        const overTask = tasks.find((t) => t.id === over.id);
        const target = overTask?.columnId ?? (over.id as ColumnId);
        if (target !== task.columnId) {
            landed.add(task.id);
            const rect = active.rect.current.translated;
            if (target === 'done' && rect) burst(rect.left + rect.width / 2, rect.top + rect.height / 2);
            moveTask(task.id, target);
        }
        else if (overTask) {
            const ids = column(target).map((t) => t.id);
            reorderTasks(arrayMove(ids, ids.indexOf(task.id), ids.indexOf(overTask.id)));
        }
    };

    const doneToday = inList.filter((t) => t.columnId === 'done' && (t.completedAt ?? 0) >= startOfDay()).length;
    const dragged = tasks.find((t) => t.id === activeId);

    return (
        <DndContext sensors={sensors} collisionDetection={(a) => { const hit = pointerWithin(a); return hit.length ? hit : closestCorners(a); }} onDragStart={(e: DragStartEvent) => setActiveId(e.active.id as string)} onDragEnd={handleDragEnd}>
            <div className="h-full w-full flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                        <button onClick={onBack} className="btn"><ArrowLeft className="w-4 h-4" /> Home</button>
                        <ListBadge list={activeList} />
                        <h1 className="min-w-0 font-bold text-xl leading-tight line-clamp-2 break-words">{activeList.name}</h1>
                        <span className="text-sm text-mute whitespace-nowrap">{inList.length} task{inList.length === 1 ? '' : 's'}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {search === null
                            ? <button className="btn" onClick={() => setSearch('')}><Search className="w-4 h-4" /> Find</button>
                            : (
                                <span className="flex gap-1">
                                    <input autoFocus className="field w-44" aria-label="Find a task" placeholder="Find a task" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setSearch(null)} />
                                    <button className="btn" aria-label="Stop finding" onClick={() => setSearch(null)}><X className="w-4 h-4" /></button>
                                </span>
                            )}
                        <details className="relative">
                            <summary className="btn list-none" aria-label="More" title="More"><MoreHorizontal className="w-5 h-5" /></summary>
                            <div className="absolute right-0 top-12 z-40 panel !border-ink p-2 shadow-xl">
                                <button className="btn" aria-pressed={grid} onClick={(e) => { setGrid(!grid); e.currentTarget.closest('details')!.open = false; }}><LayoutGrid className="w-4 h-4" /> {grid ? 'In a row' : 'Grid'}</button>
                            </div>
                        </details>
                    </div>
                </div>

                <div className={clsx('stagger flex-1 min-h-0 grid gap-3 overflow-y-auto', grid ? 'grid-cols-1 min-[600px]:grid-cols-2 auto-rows-max' : 'grid-cols-1 min-[600px]:grid-cols-2 auto-rows-max min-[1100px]:auto-rows-fr min-[1100px]:grid-cols-4 min-[1100px]:overflow-hidden')}>
                    {COLUMNS.map((c) => (
                        <KanbanColumn key={c.id} {...c} listId={listId} searching={Boolean(search)} tasks={column(c.id)}
                            progress={c.id === 'today' ? { done: doneToday, total: doneToday + column('today').length } : undefined}
                            headerAction={c.id === 'done' ? (
                                <select aria-label="Which finished tasks" value={doneFilter} onChange={(e) => setDoneFilter(e.target.value as 'today' | 'weekly')} className="field !min-h-9 !px-2 text-sm">
                                    <option value="today">Today</option>
                                    <option value="weekly">Last 7 days</option>
                                </select>
                            ) : undefined}
                        />
                    ))}
                </div>

                <DragOverlay dropAnimation={{ duration: 260, easing: 'cubic-bezier(.2, 1, .3, 1)' }}>{dragged ? <div className="held cursor-grabbing"><TaskCard task={dragged} /></div> : null}</DragOverlay>
            </div>
        </DndContext>
    );
}

const DIFFICULTIES: { id: Difficulty; label: string; minutes: number; icon: typeof Zap; on: string }[] = [
    { id: 'easy', label: 'Easy', minutes: 15, icon: Zap, on: '!bg-green-200' },
    { id: 'medium', label: 'Medium', minutes: 25, icon: Flame, on: '!bg-sun' },
    { id: 'deep', label: 'Hard', minutes: 45, icon: Brain, on: '!bg-red-200' },
];

function KanbanColumn({ id, title, hint, listId, tasks, progress, headerAction, searching }: {
    id: ColumnId;
    title: string;
    hint: string;
    listId: string;
    tasks: Task[];
    progress?: { done: number; total: number };
    headerAction?: React.ReactNode;
    searching?: boolean;
}) {
    const [isAdding, setIsAdding] = useState(false);
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [minutes, setMinutes] = useState('');
    const [difficulty, setDifficulty] = useState<Difficulty>('medium');
    const addTask = useTaskStore((state) => state.addTask);
    const navigate = useNavigate();
    const { setNodeRef } = useDroppable({ id });
    // Light the column while the card is over it or over any card inside it.
    const { over } = useDndContext();
    const isOver = !!over && (over.id === id || tasks.some((t) => t.id === over.id));
    const usual = DIFFICULTIES.find((d) => d.id === difficulty)!.minutes;

    // Overdue first in Today, otherwise the order the user dragged them into.
    const overdue = (t: Task) => (t.scheduledDate !== undefined && t.scheduledDate < startOfDay() ? 0 : 1);
    const sorted = id === 'today' ? [...tasks].sort((a, b) => overdue(a) - overdue(b)) : tasks;

    const handleAddTask = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTaskTitle.trim()) return;
        addTask(newTaskTitle, parseMinutes(minutes, usual), id, listId, difficulty);
        setNewTaskTitle('');
        setMinutes('');
        setIsAdding(false);
    };

    return (
        <section ref={setNodeRef} aria-label={title} className={clsx('panel flex flex-col min-h-[260px] overflow-hidden transition-colors duration-200', id === 'today' && '!border-ink !bg-[#fff0bf] order-first min-[1100px]:order-none', isOver && '!border-tomato !bg-[#ffe4dc]')}>
            <div className="p-3 flex-1 min-h-0 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-lg">{title} <span className="block text-sm font-normal text-mute">{hint}</span></h3>
                    {headerAction}
                </div>

                {progress && progress.total > 0 && (
                    <div className="flex items-center gap-2 text-sm text-mute">
                        <Wedge part={progress.done / progress.total} color="var(--color-leaf)" className="w-6 h-6" />
                        {progress.done} of {progress.total} done
                    </div>
                )}

                {id === 'today' && sorted.length > 0 && (
                    <button onClick={() => startOn(sorted[0].id, navigate)} className="btn btn-main w-full shrink-0">
                        <Play className="w-4 h-4 fill-current" /> Start first task
                    </button>
                )}

                {id !== 'done' && !isAdding && (
                    <button onClick={() => setIsAdding(true)} className="btn w-full"><Plus className="w-4 h-4" /> Add task</button>
                )}

                {isAdding && (
                    <form onSubmit={handleAddTask} onKeyDown={(e) => e.key === 'Escape' && setIsAdding(false)} className="bg-white p-3 rounded-xl border-2 border-ink space-y-3">
                        <input autoFocus aria-label="Task name" className="field w-full" placeholder="What to do?" maxLength={120} value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} />
                        <details className="space-y-3">
                            <summary className="btn w-full list-none">How long? (optional)</summary>
                            <div className="grid grid-cols-3 gap-1" role="group" aria-label="How hard">
                                {DIFFICULTIES.map((d) => (
                                    <button key={d.id} type="button" aria-pressed={difficulty === d.id} onClick={() => setDifficulty(d.id)} className={clsx('btn !flex-col !gap-0 !px-1 !py-1 text-sm', difficulty === d.id && d.on)}>
                                        <d.icon className="w-4 h-4" /> {d.label}
                                    </button>
                                ))}
                            </div>
                            <label className="flex items-center gap-2 text-sm text-mute">
                                Minutes
                                <input aria-label="Minutes" inputMode="numeric" className="field w-full min-w-0 text-center" placeholder={String(usual)} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
                            </label>
                        </details>
                        <div className="flex gap-2">
                            <button type="button" className="btn flex-1" onClick={() => setIsAdding(false)}><X className="w-4 h-4" /> Cancel</button>
                            <button type="submit" className="btn btn-main flex-1" disabled={!newTaskTitle.trim()}><Check className="w-4 h-4" /> Add</button>
                        </div>
                    </form>
                )}

                <SortableContext items={sorted.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                    <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pt-1">
                        {sorted.map((task) => <SortableTask key={task.id} task={task} />)}
                        {sorted.length === 0 && <div className="py-6 text-center text-sm text-mute"><Mascot className="w-11 h-11 mb-2 opacity-70" /><p>{searching ? 'No task with that name.' : id === 'done' ? 'Finished tasks land here.' : 'Nothing here.'}</p></div>}
                    </div>
                </SortableContext>
            </div>
        </section>
    );
}
