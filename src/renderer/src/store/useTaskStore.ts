import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { v4 as uuidv4 } from 'uuid';
import type { ColumnId, Difficulty, List, Reward, Task, TimerState, UserData } from '../types';
import {
    AWAY_SECONDS, XP_VALUES, countersOf, markRewarded, startOfDay, MILESTONES, dayKey, emptyData, dataOf, levelFor, liveStreak,
    multiplierFor, rollover, streakAfter,
} from '../lib/logic';
import { storage, isDemo } from '../lib/env';
import { demoData } from '../lib/demo';

export type Tier = 'free' | 'pro' | 'lifetime';

export interface TaskState extends UserData {
    activeTaskId: string | null;
    timerState: TimerState;
    userTier: Tier;
    ownerId: string; // account the data on screen belongs to
    vault: Record<string, UserData>; // data of other accounts used on this computer
    notice: { text: string; undo?: () => void } | null;
    syncBase: Record<string, ReturnType<typeof countersOf>>; // per account: what the cloud last had

    addTask: (title: string, duration: number, columnId: ColumnId, listId?: string, difficulty?: Difficulty) => string;
    updateTask: (taskId: string, changes: Partial<Task>) => void;
    moveTask: (taskId: string, targetColumnId: ColumnId) => void;
    completeTask: (taskId: string) => Reward | null;
    deleteTask: (taskId: string) => void;
    reorderTasks: (orderedIds: string[]) => void;

    addList: (name: string, color: string, icon?: string) => string;
    updateList: (listId: string, updates: Partial<List>) => void;
    deleteList: (listId: string) => void;
    duplicateList: (listId: string) => void;
    toggleArchiveList: (listId: string) => void;

    setActiveTask: (taskId: string | null) => void;
    startTimer: () => void;
    pauseTimer: () => void;
    toggleTimer: () => void;
    addMinutes: (minutes: number) => void;
    syncTimer: () => void;
    answerAway: (count: boolean) => void;
    startBreak: (seconds?: number) => void;
    endBreak: () => void;
    rolloverTasks: () => void;
    markVisit: () => void;

    setTier: (tier: Tier) => void;
    isPremium: () => boolean;
    switchOwner: (userId: string) => void;
    replaceData: (data: UserData) => void;
    say: (text: string, undo?: () => void) => void;
    clearNotice: () => void;
}

const idleTimer: TimerState = { mode: 'focus', isRunning: false, remaining: 25 * 60, duration: 25 * 60, since: null, away: 0 };
/** The "were you away?" question stays open until it is answered. */
const keepAway = (from: TimerState, to: TimerState): TimerState => ({ ...to, away: from.away, awayTask: from.awayTask });
const focusTimer = (task?: Task): TimerState => {
    const duration = (task?.duration || 25) * 60;
    return { ...idleTimer, duration, remaining: duration - (task?.spent ?? 0) };
};

/** Adds `secs` of real work to the current task and to today. */
function addWork(s: TaskState, secs: number, now: number): Partial<TaskState> {
    const today = dayKey(now);
    const tasks = s.tasks.map((t) => (t.id === s.activeTaskId ? { ...t, spent: (t.spent ?? 0) + secs, updatedAt: now } : t));
    return {
        tasks,
        timerState: { ...s.timerState, remaining: s.timerState.remaining - secs },
        dailyFocusHistory: { ...s.dailyFocusHistory, [today]: (s.dailyFocusHistory[today] ?? 0) + secs },
    };
}

/** Writes the not-yet-logged work of a task to the session list. */
function logWork(s: Pick<TaskState, 'tasks' | 'sessions'>, taskId: string | null, atLeast: number) {
    const task = s.tasks.find((t) => t.id === taskId);
    const secs = task ? (task.spent ?? 0) - (task.logged ?? 0) : 0;
    if (!task || secs < atLeast) return {};
    const now = Date.now();
    return {
        tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, logged: t.spent } : t)),
        sessions: [...s.sessions, {
            id: uuidv4(), taskId: task.id, taskTitle: task.title, listId: task.listId || '',
            startedAt: now - secs * 1000, endedAt: now, focusTime: secs,
        }],
    };
}

export const useTaskStore = create<TaskState>()(
    persist(
        (set, get) => ({
            ...emptyData(),
            ...(isDemo ? demoData() : {}),
            activeTaskId: null,
            timerState: idleTimer,
            userTier: 'free',
            ownerId: '',
            vault: {},
            notice: null,
            syncBase: {},

            addTask: (title, duration, columnId, listId, difficulty) => {
                const id = uuidv4();
                const now = Date.now();
                set((s) => ({
                    tasks: [...s.tasks, { id, title: title.trim(), duration, columnId, listId: listId ?? s.lists.find((l) => !l.archived)?.id, difficulty, createdAt: now, columnSince: now, updatedAt: now, notes: '' }],
                }));
                return id;
            },

            updateTask: (taskId, changes) => set((s) => ({
                tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, ...changes, updatedAt: Date.now() } : t)),
            })),

            moveTask: (taskId, targetColumnId) => {
                if (targetColumnId === 'done') return void get().completeTask(taskId);
                const task = get().tasks.find((t) => t.id === taskId);
                if (!task || task.columnId === targetColumnId) return;
                // A date that has arrived would pull the task straight back to Today.
                const arrived = targetColumnId !== 'today' && task.scheduledDate !== undefined && startOfDay(task.scheduledDate) <= startOfDay();
                get().updateTask(taskId, { columnId: targetColumnId, columnSince: Date.now(), completedAt: undefined, ...(arrived ? { scheduledDate: undefined } : {}) });
            },

            // The one way a task gets done: board, drag, side panel and mini window all come here.
            completeTask: (taskId) => {
                get().syncTimer();
                const s = get();
                const task = s.tasks.find((t) => t.id === taskId);
                if (!task || task.columnId === 'done') return null;
                const now = Date.now();
                const first = !task.rewarded;
                const streak = streakAfter(s.streak, s.lastStreakDate, now);
                const multiplier = multiplierFor(streak);
                const xp = first ? Math.round(XP_VALUES[task.difficulty || 'medium'] * multiplier) : 0;
                const total = s.totalTasksCompleted + (first ? 1 : 0);
                const milestone = first && MILESTONES.includes(total) ? total : 0;
                const logged = logWork(s, taskId, 1);
                set({
                    ...logged,
                    tasks: (logged.tasks ?? s.tasks).map((t) => (t.id === taskId ? { ...t, columnId: 'done', completedAt: now, rewarded: true, updatedAt: now } : t)),
                    ...(s.activeTaskId === taskId ? { activeTaskId: null, timerState: keepAway(s.timerState, idleTimer) } : {}),
                    streak,
                    longestStreak: Math.max(s.longestStreak, streak),
                    lastStreakDate: dayKey(now),
                    totalTasksCompleted: total,
                    lastMilestone: milestone || s.lastMilestone,
                    xp: s.xp + xp,
                    level: levelFor(s.xp + xp),
                });
                return { title: task.title, estimate: task.duration, taken: task.spent ?? 0, xp, multiplier, streak, milestone };
            },

            deleteTask: (taskId) => {
                const task = get().tasks.find((t) => t.id === taskId);
                if (!task) return;
                set((s) => ({
                    tasks: s.tasks.filter((t) => t.id !== taskId),
                    deleted: { ...s.deleted, [taskId]: Date.now() },
                    ...(s.activeTaskId === taskId ? { activeTaskId: null, timerState: idleTimer } : {}),
                }));
                get().say(`Deleted "${task.title}"`, () => set((s) => ({ tasks: [...s.tasks, { ...task, updatedAt: Date.now() }] })));
            },

            reorderTasks: (orderedIds) => set((s) => {
                const slots = orderedIds.map((id) => s.tasks.findIndex((t) => t.id === id)).filter((i) => i !== -1).sort((a, b) => a - b);
                if (slots.length !== orderedIds.length) return s;
                const tasks = [...s.tasks];
                slots.forEach((slot, i) => { tasks[slot] = s.tasks.find((t) => t.id === orderedIds[i])!; });
                return { tasks };
            }),

            addList: (name, color, icon) => {
                const id = uuidv4();
                set((s) => ({ lists: [...s.lists, { id, name: name.trim(), color, icon, updatedAt: Date.now() }] }));
                return id;
            },

            updateList: (listId, updates) => set((s) => ({
                lists: s.lists.map((l) => (l.id === listId ? { ...l, ...updates, updatedAt: Date.now() } : l)),
            })),

            deleteList: (listId) => {
                const list = get().lists.find((l) => l.id === listId);
                const tasks = get().tasks.filter((t) => t.listId === listId);
                if (!list) return;
                const now = Date.now();
                set((s) => ({
                    lists: s.lists.filter((l) => l.id !== listId),
                    tasks: s.tasks.filter((t) => t.listId !== listId),
                    deleted: { ...s.deleted, ...Object.fromEntries([listId, ...tasks.map((t) => t.id)].map((id) => [id, now])) },
                    ...(tasks.some((t) => t.id === s.activeTaskId) ? { activeTaskId: null, timerState: idleTimer } : {}),
                }));
                get().say(`Deleted list "${list.name}" and ${tasks.length} task(s)`, () => set((s) => ({
                    lists: [...s.lists, { ...list, updatedAt: Date.now() }],
                    tasks: [...s.tasks, ...tasks.map((t) => ({ ...t, updatedAt: Date.now() }))],
                })));
            },

            duplicateList: (listId) => {
                const list = get().lists.find((l) => l.id === listId);
                if (!list) return;
                const id = get().addList(`${list.name} Copy`, list.color, list.icon);
                const now = Date.now();
                set((s) => ({
                    tasks: [...s.tasks, ...s.tasks.filter((t) => t.listId === listId).map((t) => ({
                        ...t, id: uuidv4(), listId: id, spent: 0, logged: 0, updatedAt: now,
                        rewarded: t.columnId === 'done' ? true : undefined,
                    }))],
                }));
            },

            toggleArchiveList: (listId) => get().updateList(listId, { archived: !get().lists.find((l) => l.id === listId)?.archived }),

            // Choosing a task never starts the clock.
            setActiveTask: (taskId) => {
                if (taskId === get().activeTaskId) return;
                get().pauseTimer();
                set((s) => ({ activeTaskId: taskId, timerState: keepAway(s.timerState, focusTimer(s.tasks.find((t) => t.id === taskId))) }));
            },

            startTimer: () => set((s) => (s.activeTaskId || s.timerState.mode === 'break'
                ? { timerState: { ...s.timerState, isRunning: true, since: Date.now() } } : s)),

            pauseTimer: () => {
                get().syncTimer();
                set((s) => ({
                    ...(s.timerState.mode === 'focus' ? logWork(s, s.activeTaskId, 60) : {}),
                    timerState: { ...s.timerState, isRunning: false, since: null },
                }));
            },

            toggleTimer: () => (get().timerState.isRunning ? get().pauseTimer() : get().startTimer()),

            addMinutes: (minutes) => {
                const task = get().tasks.find((t) => t.id === get().activeTaskId);
                if (!task) return;
                get().updateTask(task.id, { duration: task.duration + minutes });
                set((s) => ({ timerState: { ...s.timerState, duration: s.timerState.duration + minutes * 60, remaining: s.timerState.remaining + minutes * 60 } }));
            },

            syncTimer: () => {
                // Every set() writes the whole store to disk, so do nothing while idle.
                if (!get().timerState.isRunning || !get().timerState.since) return;
                set((s) => {
                const t = s.timerState;
                if (!t.isRunning || !t.since) return s;
                const now = Date.now();
                const secs = Math.floor((now - t.since) / 1000);
                if (secs < 1) return secs < -1 ? { timerState: { ...t, since: now } } : s;
                if (t.mode === 'break') {
                    const remaining = t.remaining - secs;
                    return remaining > 0
                        ? { timerState: { ...t, remaining, since: t.since + secs * 1000 } }
                        : { timerState: keepAway(t, focusTimer(s.tasks.find((x) => x.id === s.activeTaskId))) };
                }
                if (secs > AWAY_SECONDS) return { timerState: { ...t, isRunning: false, since: null, away: secs + (t.awayTask === s.activeTaskId ? t.away : 0), awayTask: s.activeTaskId } };
                const next = addWork(s, secs, now);
                return { ...next, timerState: { ...next.timerState!, since: t.since + secs * 1000 } };
                });
            },

            // The gap belongs to the task that was running, even if it has been finished or left since.
            answerAway: (count) => set((s) => {
                const { away: secs, awayTask: id, ...t } = s.timerState;
                const closed = { ...t, away: 0, awayTask: undefined };
                if (!count || !secs) return { timerState: closed };
                const next = addWork({ ...s, activeTaskId: id ?? null }, secs, Date.now());
                const done = next.tasks!.find((x) => x.id === id)?.columnId === 'done';
                return {
                    ...next,
                    ...(done ? logWork({ tasks: next.tasks!, sessions: s.sessions }, id ?? null, 1) : {}),
                    timerState: id === s.activeTaskId && t.mode === 'focus' ? { ...closed, remaining: t.remaining - secs } : closed,
                };
            }),

            startBreak: (seconds = 5 * 60) => {
                get().pauseTimer();
                set((s) => ({ timerState: keepAway(s.timerState, { mode: 'break', isRunning: true, remaining: seconds, duration: seconds, since: Date.now(), away: 0 }) }));
            },

            endBreak: () => set((s) => ({ timerState: keepAway(s.timerState, focusTimer(s.tasks.find((t) => t.id === s.activeTaskId))) })),

            rolloverTasks: () => set((s) => ({ tasks: rollover(s.tasks) })),

            // Opening the app marks the day on the activity map; it adds no focus time.
            markVisit: () => set((s) => ({ visits: { ...s.visits, [dayKey()]: true } })),

            setTier: (tier) => set({ userTier: tier }),
            isPremium: () => get().userTier !== 'free',

            // Every account sees only its own tasks on a shared computer.
            switchOwner: (userId) => {
                const s = get();
                if (s.ownerId === userId) return;
                if (!s.ownerId) return set({ ownerId: userId }); // data made before accounts were tracked
                const { [userId]: mine, ...others } = s.vault;
                set({
                    ...(mine ?? emptyData()),
                    vault: { ...others, [s.ownerId]: dataOf(s) },
                    ownerId: userId,
                    activeTaskId: null,
                    timerState: idleTimer,
                    userTier: 'free', // the other account's plan is not this one's
                });
            },

            replaceData: (data) => set({ ...data, activeTaskId: null, timerState: idleTimer }),

            say: (text, undo) => set({ notice: { text, undo } }),
            clearNotice: () => set({ notice: null }),
        }),
        {
            name: 'prime-it-task-storage',
            storage: createJSONStorage(() => storage),
            version: 1,
            partialize: (s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'notice')) as unknown as TaskState,
            migrate: (persisted, version) => (version === 0 ? { ...(persisted as object), userTier: 'free' } : persisted) as TaskState,
            merge: (persisted, current) => {
                const p = (persisted ?? {}) as Partial<TaskState>;
                const state = { ...current, ...p };
                // A damaged value falls back to the empty one instead of breaking every page.
                const fallback = current as unknown as Record<string, unknown>;
                for (const [key, value] of Object.entries(state)) {
                    const good = fallback[key];
                    if (Array.isArray(good) ? !Array.isArray(value) : good && typeof good === 'object' && (!value || typeof value !== 'object'))
                        (state as unknown as Record<string, unknown>)[key] = good;
                }
                // A timer saved by version 1 has no `since`.
                state.timerState = { ...idleTimer, ...p.timerState, ...(p.timerState && p.timerState.since === undefined ? { isRunning: false } : {}) };
                state.tasks = markRewarded(state.tasks);
                state.streak = liveStreak(state.streak, state.lastStreakDate);
                return state;
            },
        }
    )
);
