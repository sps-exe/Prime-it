// Pure rules of the app. No imports with side effects, so `node --test` can run them.
import type { ColumnId, Difficulty, Task, UserData, FocusSession } from '../types.ts';

/** YYYY-MM-DD in the computer's own time zone. */
export const dayKey = (time: number | Date = Date.now()) => {
    const d = new Date(time);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const startOfDay = (time = Date.now()) => new Date(time).setHours(0, 0, 0, 0);
export const daysBefore = (days: number, time = Date.now()) => {
    const d = new Date(time);
    d.setDate(d.getDate() - days);
    return d.getTime();
};
/** A date picker's YYYY-MM-DD as local midnight (new Date(text) would read it as UTC). */
export const parseDay = (text: string) => {
    const [y, m, d] = text.split('-').map(Number);
    return y && m && d ? new Date(y, m - 1, d).getTime() : undefined;
};

/** 05:00, 25:00, 1:02:03. Over time is shown with a plus. */
export function clock(seconds: number) {
    const s = Math.floor(Math.abs(seconds || 0));
    const two = (n: number) => String(n).padStart(2, '0');
    const h = Math.floor(s / 3600);
    const text = `${h ? `${h}:` : ''}${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
    return seconds < 0 ? `+${text}` : text;
}

export function minutesText(seconds: number) {
    const m = Math.floor(seconds / 60);
    if (seconds > 0 && m < 1) return 'under 1 min';
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** "25", "00:25", "1:30" -> minutes. Anything else -> the fallback. */
export function parseMinutes(text: string, fallback: number) {
    const match = /^\s*(?:(\d{1,2}):)?(\d{1,3})\s*$/.exec(text);
    const minutes = match ? Number(match[1] || 0) * 60 + Number(match[2]) : 0;
    return minutes > 0 ? minutes : fallback;
}

export const LEVEL_THRESHOLDS = [
    0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200,
    4000, 5000, 6200, 7600, 9200, 11000, 13000, 15200, 17600, 20250,
    23150, 26300, 29700, 33350, 37250, 41400, 45800, 50450, 55350, 60500,
    65900, 71550, 77450, 83600, 90000, 96650, 103550, 110700, 118100, 125750,
    133650, 141800, 150200, 158850, 167750, 176900, 186300, 195950, 205850, 216000,
];
export const levelFor = (xp: number) => LEVEL_THRESHOLDS.filter((t) => xp >= t).length;
export const MILESTONES = [10, 25, 50, 100, 250, 500, 1000];
export const XP_VALUES: Record<Difficulty, number> = { easy: 10, medium: 25, deep: 50 };

export function streakAfter(streak: number, lastDay: string, now = Date.now()) {
    if (lastDay === dayKey(now)) return streak;
    return lastDay === dayKey(daysBefore(1, now)) ? streak + 1 : 1;
}
/** A streak that was not continued yesterday or today is over. */
export const liveStreak = (streak: number, lastDay: string, now = Date.now()) =>
    lastDay === dayKey(now) || lastDay === dayKey(daysBefore(1, now)) ? streak : 0;
export const multiplierFor = (streak: number) => (streak >= 14 ? 2 : streak >= 7 ? 1.5 : streak >= 3 ? 1.25 : 1);

/** Scheduled tasks come to Today; unfinished ones drift back after a day (Today) or a week (This Week). */
export function rollover(tasks: Task[], now = Date.now()): Task[] {
    const today = startOfDay(now);
    const weekAgo = daysBefore(7, today);
    return tasks.map((task) => {
        if (task.columnId === 'done') return task;
        const due = task.scheduledDate !== undefined ? startOfDay(task.scheduledDate) : undefined;
        const since = Math.max(task.columnSince ?? task.createdAt, due ?? 0);
        let to: ColumnId = task.columnId;
        // A date that passed while the app was closed still brings the task in, once.
        if (due !== undefined && (due === today || (due < today && (task.columnSince ?? task.createdAt) < due))) to = 'today';
        else if (to === 'today' && since < today) to = 'this-week';
        else if (to === 'this-week' && since < weekAgo) to = 'backlog';
        // Not an edit: stamping it would let a computer that was closed for days overwrite newer work when it syncs.
        return to === task.columnId ? task : { ...task, columnId: to, columnSince: now };
    });
}

/** Longer silences than this (sleep, app closed) are not counted without asking. */
export const AWAY_SECONDS = 300;

export const emptyData = (): UserData => ({
    tasks: [],
    lists: [
        { id: 'default-1', name: 'Work', color: 'bg-blue-500' },
        { id: 'default-2', name: 'Personal', color: 'bg-teal-400' },
    ],
    sessions: [], dailyFocusHistory: {}, visits: {}, deleted: {},
    streak: 0, longestStreak: 0, lastStreakDate: '',
    totalTasksCompleted: 0, lastMilestone: 0, xp: 0, level: 1,
});
export const DATA_KEYS = Object.keys(emptyData()) as (keyof UserData)[];
export const dataOf = (state: UserData): UserData =>
    Object.fromEntries(DATA_KEYS.map((k) => [k, state[k]])) as unknown as UserData;

const COLUMN_IDS: ColumnId[] = ['backlog', 'this-week', 'today', 'done'];

/** Accepts a backup file, a cloud copy or nothing sensible (null). */
export function readData(raw: unknown): UserData | null {
    const r = raw as Partial<UserData> | null;
    if (!r || typeof r !== 'object' || !Array.isArray(r.tasks)) return null;
    const out = { ...emptyData(), ...dataOf({ ...emptyData(), ...r }) };
    const ok = (v: unknown): v is { id: string } => !!v && typeof (v as { id?: unknown }).id === 'string';
    out.tasks = out.tasks.filter((t) => ok(t) && typeof t.title === 'string')
        .map((t) => ({ ...t, columnId: COLUMN_IDS.includes(t.columnId) ? t.columnId : 'backlog', duration: Number(t.duration) || 25, createdAt: Number(t.createdAt) || Date.now() }));
    out.lists = Array.isArray(out.lists) ? out.lists.filter((l) => ok(l) && typeof l.name === 'string') : emptyData().lists;
    out.sessions = Array.isArray(out.sessions) ? out.sessions.filter((s: FocusSession) => ok(s)) : [];
    out.tasks = markRewarded(out.tasks);
    out.level = levelFor(Number(out.xp) || 0);
    return out;
}

type Counters = Pick<UserData, 'xp' | 'totalTasksCompleted' | 'dailyFocusHistory'>;
export const countersOf = (d: UserData): Counters => ({ xp: d.xp, totalTasksCompleted: d.totalTasksCompleted, dailyFocusHistory: d.dailyFocusHistory });

/**
 * Puts two copies together: nothing is lost, the newer edit wins, deletes stay deleted.
 * With `base` (what both sides last agreed on) points, finished tasks and time add up.
 */
export function mergeData(a: UserData, b: UserData, base?: Counters): UserData {
    const deleted = { ...b.deleted };
    for (const [id, at] of Object.entries(a.deleted)) deleted[id] = Math.max(at, deleted[id] ?? 0);
    const byId = <T extends { id: string; updatedAt?: number }>(x: T[], y: T[]) => {
        const map = new Map<string, T>();
        for (const item of [...x, ...y]) {
            const have = map.get(item.id);
            if (!have || (item.updatedAt ?? 0) > (have.updatedAt ?? 0)) map.set(item.id, item);
        }
        return [...map.values()].filter((i) => !(deleted[i.id] >= (i.updatedAt ?? 0)));
    };
    // shortcut: the same task finished on two devices counts twice; keep per-task awards if that matters.
    const sum = (x: number, y: number, old?: number) => (base ? Math.max(0, x + y - (old ?? 0)) : Math.max(x, y));
    const history = { ...a.dailyFocusHistory };
    for (const [day, secs] of Object.entries(b.dailyFocusHistory)) history[day] = sum(history[day] ?? 0, secs, base?.dailyFocusHistory[day]);
    const newer = a.lastStreakDate > b.lastStreakDate || (a.lastStreakDate === b.lastStreakDate && a.streak >= b.streak) ? a : b;
    const xp = sum(a.xp, b.xp, base?.xp);
    return {
        tasks: byId(a.tasks, b.tasks),
        lists: byId(a.lists, b.lists),
        sessions: byId<FocusSession>(a.sessions, b.sessions).sort((x, y) => x.startedAt - y.startedAt),
        dailyFocusHistory: history,
        visits: { ...a.visits, ...b.visits },
        deleted,
        streak: newer.streak,
        lastStreakDate: newer.lastStreakDate,
        longestStreak: Math.max(a.longestStreak, b.longestStreak, newer.streak),
        totalTasksCompleted: sum(a.totalTasksCompleted, b.totalTasksCompleted, base?.totalTasksCompleted),
        lastMilestone: Math.max(a.lastMilestone, b.lastMilestone),
        xp,
        level: levelFor(xp),
    };
}

/** JSON with sorted keys: the database hands keys back in its own order. */
export const stable = (value: unknown) => JSON.stringify(value, (_, v) =>
    (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1))) : v));

/** Adds a backup to what is here. What it brings back is stamped now, so an old delete cannot remove it again. */
export function restoreBackup(before: UserData, backup: UserData, now = Date.now()): UserData {
    const merged = mergeData({ ...before, deleted: {} }, { ...backup, deleted: {} });
    const stamp = <T extends { id: string }>(items: T[], old: T[]) => {
        const had = new Set(old);
        return items.map((i) => (had.has(i) ? i : { ...i, updatedAt: now }));
    };
    const deleted = { ...before.deleted };
    for (const item of [...merged.tasks, ...merged.lists]) delete deleted[item.id];
    return { ...merged, deleted, tasks: stamp(merged.tasks, before.tasks), lists: stamp(merged.lists, before.lists) };
}

/** Takes a restore back in a way that sync does not undo. */
export function undoRestore(before: UserData, after: UserData, now = Date.now()): UserData {
    const deleted = { ...before.deleted };
    const back = <T extends { id: string }>(old: T[], restored: T[]) => {
        const had = new Map(old.map((i) => [i.id, i]));
        for (const i of restored) if (!had.has(i.id)) deleted[i.id] = now;
        const changed = new Set(restored.filter((i) => had.has(i.id) && had.get(i.id) !== i).map((i) => i.id));
        return old.map((i) => (changed.has(i.id) ? { ...i, updatedAt: now } : i));
    };
    return { ...before, tasks: back(before.tasks, after.tasks), lists: back(before.lists, after.lists), deleted };
}

/** Tasks finished before points were tracked have had their reward. */
export const markRewarded = (tasks: Task[]) => tasks.map((t) => (t.columnId === 'done' && !t.rewarded ? { ...t, rewarded: true } : t));

/** Only a real sign-out logs out. No session at start can simply mean no internet. */
export const signedOut = (event: string, hasSession: boolean) => !hasSession && event === 'SIGNED_OUT';

/** Removes the saved login, which supabase keeps when its sign-out call cannot reach the server. */
export function forgetSession(storage: Pick<Storage, 'removeItem'>, keys: string[]) {
    for (const key of keys) if (/^sb-.+-auth-token/.test(key)) storage.removeItem(key);
}

/** A sign-in error in words a child can act on. */
export function authMessage(error: unknown) {
    const text = error instanceof Error ? error.message : '';
    if (/invalid login credentials/i.test(text)) return 'Wrong email or password. Try again.';
    if (/already registered/i.test(text)) return 'That email already has an account. Press Log in.';
    if (/failed to fetch|network/i.test(text)) return 'No internet. Check it and try again.';
    return text || 'Something went wrong. Try again.';
}
