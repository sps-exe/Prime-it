// Everything the app knows and decides, with no screen and no clock of its own.
// Each function takes the current state and gives back a new one.

export type Where = 'today' | 'later' | 'left' | 'done';

export interface Task {
  id: string;
  title: string;
  guess: number; // minutes you thought it would take
  goal: number; // minutes the pot holds now: the guess, plus any time added later
  spent: number; // seconds really worked
  where: Where;
  doneAt?: number;
}

export interface DayLog {
  room?: number; // minutes you said you had
  spent: Record<string, { title: string; secs: number }>;
  end?: { finished: number; left: number };
}

export interface State {
  version: 2;
  example?: true; // the made-up day a visitor can try
  day: string;
  leftFrom?: string;
  tasks: Task[];
  days: Record<string, DayLog>;
  run: { taskId: string; seen: number } | null;
  rest: { left: number; seen: number } | null;
  gap: { taskId: string; from: number; secs: number } | null;
}

/** Longer than this without a sign of life and the timer stops and asks. Background tabs wake up once a minute. */
export const GAP_SECS = 180;
export const MAX_TITLE = 120;
export const MAX_GUESS = 600;

export function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Noon, so that adding or removing days never slips over a clock change. */
export function dayDate(key: string, plusDays = 0): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d + plusDays, 12);
}

export function emptyState(now: number): State {
  return { version: 2, day: dayKey(now), tasks: [], days: {}, run: null, rest: null, gap: null };
}

const clampMinutes = (n: number, max = MAX_GUESS) => Math.min(max, Math.max(1, Math.round(n) || 1));

function patchTask(s: State, id: string, change: (t: Task) => Task): State {
  return { ...s, tasks: s.tasks.map((t) => (t.id === id ? change(t) : t)) };
}

/** Pours worked seconds into a task and into the day they were worked, split at midnight. */
function pour(s: State, taskId: string, from: number, secs: number): State {
  const task = s.tasks.find((t) => t.id === taskId);
  if (!task || secs <= 0) return s;
  const key = dayKey(from);
  const midnight = dayDate(key, 1).setHours(0, 0, 0, 0);
  const here = Math.min(secs, (midnight - from) / 1000);
  const log = s.days[key] ?? { spent: {} };
  const poured = {
    ...patchTask(s, taskId, (t) => ({ ...t, spent: t.spent + here })),
    days: {
      ...s.days,
      [key]: { ...log, spent: { ...log.spent, [taskId]: { title: task.title, secs: (log.spent[taskId]?.secs ?? 0) + here } } },
    },
  };
  return secs > here ? pour(poured, taskId, midnight, secs - here) : poured;
}

/**
 * Called every second, before every change and when the page opens.
 * `sinceTick` is the time by the computer's stopwatch, given only when it disagrees with the wall clock.
 */
export function tick(s: State, now: number, sinceTick?: number): State {
  const going = s.run ?? s.rest;
  if (!going) return newDay(s, now);
  if (now === going.seen) return s;
  let secs = (now - going.seen) / 1000;
  if (sinceTick !== undefined) secs = Math.min(sinceTick / 1000, Math.abs(secs));
  secs = Math.max(0, secs);

  if (s.rest) {
    const left = s.rest.left - secs;
    return left > 0 ? { ...s, rest: { left, seen: now } } : newDay({ ...s, rest: null }, now);
  }
  const task = s.tasks.find((t) => t.id === s.run?.taskId);
  if (!task) return newDay({ ...s, run: null }, now);
  if (secs > GAP_SECS) return newDay({ ...s, run: null, gap: { taskId: task.id, from: s.run!.seen, secs: Math.floor(secs) } }, now);

  const space = Math.max(0, task.goal * 60 - task.spent);
  const next = pour(s, task.id, now - secs * 1000, Math.min(secs, space));
  return space <= secs ? newDay({ ...next, run: null }, now) : { ...next, run: { taskId: task.id, seen: now } };
}

/** On the first look at a new day, unfinished tasks are set aside so you can decide about each one. */
function newDay(s: State, now: number): State {
  const today = dayKey(now);
  if (today === s.day) return s;
  const already = s.days[today]?.spent ?? {};
  const moved = s.tasks.filter((t) => t.where === 'today' && !already[t.id]);
  const finished = s.tasks.filter((t) => t.doneAt && dayKey(t.doneAt) === s.day);
  const log = s.days[s.day];
  const used = log || moved.length || finished.length;
  return {
    ...s,
    day: today,
    leftFrom: moved.length ? s.day : s.leftFrom,
    tasks: s.tasks.map((t) => (moved.includes(t) ? { ...t, where: 'left' } : t)),
    days: used
      ? {
          ...s.days,
          [s.day]: {
            ...(log ?? { spent: {} }),
            end: { finished: finished.length, left: moved.length },
          },
        }
      : s.days,
  };
}

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

export function addTask(s: State, id: string, title: string, guess: number, where: Where = 'today'): State {
  const clean = title.trim().replace(/\s+/g, ' ').slice(0, MAX_TITLE);
  if (!clean) return s;
  const minutes = clampMinutes(guess);
  return { ...s, tasks: [...s.tasks, { id, title: clean, guess: minutes, goal: minutes, spent: 0, where }] };
}

export function editTask(s: State, id: string, title: string, guess: number): State {
  const minutes = clampMinutes(guess);
  return patchTask(s, id, (t) => ({
    ...t,
    title: title.trim().replace(/\s+/g, ' ').slice(0, MAX_TITLE) || t.title,
    guess: minutes,
    goal: minutes === t.guess ? t.goal : minutes,
  }));
}

export function moveTask(s: State, id: string, where: Where): State {
  return { ...patchTask(s, id, (t) => ({ ...t, where, doneAt: undefined })), run: s.run?.taskId === id ? null : s.run };
}

export function removeTask(s: State, id: string): State {
  return {
    ...s,
    tasks: s.tasks.filter((t) => t.id !== id),
    run: s.run?.taskId === id ? null : s.run,
    gap: s.gap?.taskId === id ? null : s.gap,
  };
}

/** Puts one task in front of the others. */
export function doFirst(s: State, id: string): State {
  const task = s.tasks.find((t) => t.id === id);
  return task ? { ...s, tasks: [task, ...s.tasks.filter((t) => t !== task)] } : s;
}

/** Swaps a task for smaller ones, in the same place in the list. */
export function splitTask(s: State, id: string, parts: { id: string; title: string; guess: number }[]): State {
  const at = s.tasks.findIndex((t) => t.id === id);
  if (at < 0) return s;
  const made = parts.reduce((all, p) => addTask(all, p.id, p.title, p.guess, s.tasks[at].where), { ...s, tasks: [] as Task[] }).tasks;
  if (!made.length) return s;
  const without = removeTask(s, id);
  return { ...without, tasks: [...without.tasks.slice(0, at), ...made, ...without.tasks.slice(at)] };
}

/** `minutes` is what you have from now on, so time already worked today is added to it. */
export function setRoom(s: State, minutes: number): State {
  const log = s.days[s.day] ?? { spent: {} };
  const room = clampMinutes(minutes, 24 * 60) + Math.round(secsOn(s, s.day) / 60);
  return { ...s, days: { ...s.days, [s.day]: { ...log, room } } };
}

export function start(s: State, id: string, now: number): State {
  const task = s.tasks.find((t) => t.id === id);
  if (!task || s.run?.taskId === id) return s;
  const goal = task.spent >= task.goal * 60 ? Math.ceil(task.spent / 60) + 10 : task.goal;
  const ready = patchTask(s, id, (t) => ({ ...t, where: 'today', goal, doneAt: undefined }));
  return { ...doFirst(ready, id), run: { taskId: id, seen: now }, rest: null, gap: null };
}

export const pause = (s: State): State => ({ ...s, run: null, rest: null });

export const takeBreak = (s: State, minutes: number, now: number): State => ({ ...s, run: null, rest: { left: minutes * 60, seen: now } });

export function finish(s: State, id: string, now: number): State {
  return {
    ...patchTask(s, id, (t) => ({ ...t, where: 'done', doneAt: now })),
    run: s.run?.taskId === id ? null : s.run,
    gap: s.gap?.taskId === id ? null : s.gap,
  };
}

/** Your answer to "the computer was away, were you working?" */
export function answerGap(s: State, minutes: number): State {
  if (!s.gap) return s;
  const { taskId, from, secs } = s.gap;
  const add = Math.min(secs, Math.max(0, minutes || 0) * 60);
  const poured = pour({ ...s, gap: null }, taskId, from, add);
  return patchTask(poured, taskId, (t) => ({ ...t, goal: Math.max(t.goal, Math.ceil(t.spent / 60)) }));
}

export const tasksIn = (s: State, where: Where) => s.tasks.filter((t) => t.where === where);

export const doneOn = (s: State, day: string) => s.tasks.filter((t) => t.where === 'done' && t.doneAt && dayKey(t.doneAt) === day);

export const secsOn = (s: State, day: string) => sum(Object.values(s.days[day]?.spent ?? {}).map((x) => x.secs));

export interface TrackRecord {
  tasks: Task[];
  guessed: number; // minutes
  took: number; // minutes
  times: number; // 1.4 means tasks take 1.4 times the guess
}

/** How your last ten timed tasks compare with your guesses. Needs three before it says anything. */
export function trackRecord(s: State): TrackRecord | null {
  const tasks = s.tasks
    .filter((t) => t.where === 'done' && t.spent >= 60)
    .sort((a, b) => b.doneAt! - a.doneAt!)
    .slice(0, 10);
  if (tasks.length < 3) return null;
  const guessed = sum(tasks.map((t) => t.guess));
  const took = Math.round(sum(tasks.map((t) => t.spent)) / 60);
  return { tasks, guessed, took, times: Math.min(3, Math.max(0.5, Math.round((took / guessed) * 10) / 10)) };
}

/** Minutes a task still needs, once your guess is corrected by your track record. */
export function minutesNeeded(t: Task, times: number): number {
  const whole = t.goal === t.guess ? t.guess * times : Math.max(t.goal, t.guess * times);
  return Math.max(0, Math.ceil(whole - t.spent / 60 - 1e-9));
}

export interface Plan {
  room?: number; // minutes left today
  times: number;
  items: { task: Task; need: number; gets: number }[];
  total: number;
  over: number;
}

/** Fills today's tasks in order until the hours run out. */
export function planDay(s: State, times = trackRecord(s)?.times ?? 1): Plan {
  const said = s.days[s.day]?.room;
  const room = said === undefined ? undefined : Math.max(0, said - Math.round(secsOn(s, s.day) / 60));
  let water = room ?? Infinity;
  const items = tasksIn(s, 'today').map((task) => {
    const need = minutesNeeded(task, times);
    const gets = Math.min(need, water);
    water -= gets;
    return { task, need, gets };
  });
  const total = sum(items.map((i) => i.need));
  return { room, times, items, total, over: room === undefined ? 0 : Math.max(0, total - room) };
}

export function lastDays(s: State, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const day = dayKey(dayDate(s.day, i - count + 1).getTime());
    const log = s.days[day];
    const live = day === s.day;
    const finished = live ? doneOn(s, day) : [];
    const open = live ? tasksIn(s, 'today') : [];
    return {
      day,
      room: log?.room,
      minutes: Math.round(secsOn(s, day) / 60),
      finished: live ? finished.length : (log?.end?.finished ?? 0),
      left: live ? open.length : (log?.end?.left ?? 0),
      work: Object.values(log?.spent ?? {}).sort((a, b) => b.secs - a.secs),
    };
  });
}

export function formatMinutes(minutes: number): string {
  const m = Math.round(minutes);
  // No-break spaces, so "44 min" never splits over two lines.
  if (m < 60) return `${m}\u00a0min`;
  return m % 60 ? `${Math.floor(m / 60)}\u00a0h ${m % 60}\u00a0min` : `${m / 60}\u00a0h`;
}

export function formatClock(secs: number): string {
  const s = Math.max(0, Math.ceil(secs - 1e-6));
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${mm}:${ss}` : `${mm}:${ss}`;
}

// --- Reading saved data. It may be old, edited by hand or damaged, so nothing is trusted.

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
const isWhere = (v: unknown): v is Where => v === 'today' || v === 'later' || v === 'left' || v === 'done';

export function readState(value: unknown, now: number): State | null {
  if (!isObject(value) || value.version !== 2 || !Array.isArray(value.tasks) || !isObject(value.days)) return null;
  const ids = new Set<string>();
  const tasks: Task[] = [];
  for (const t of value.tasks as unknown[]) {
    if (!isObject(t) || typeof t.id !== 'string' || typeof t.title !== 'string' || !isWhere(t.where) || ids.has(t.id)) continue;
    ids.add(t.id);
    const guess = clampMinutes(num(t.guess, 25));
    const done = t.where === 'done' ? { doneAt: num(t.doneAt, now) } : {};
    tasks.push({
      id: t.id, title: t.title.slice(0, MAX_TITLE) || 'Untitled', guess,
      goal: Math.min(1e5, Math.max(1, num(t.goal, guess))), spent: Math.min(6e6, num(t.spent)), where: t.where, ...done,
    });
  }
  const days: State['days'] = {};
  for (const [day, log] of Object.entries(value.days)) {
    if (!isDay(day) || !isObject(log)) continue;
    const spent: DayLog['spent'] = {};
    for (const [id, x] of Object.entries(isObject(log.spent) ? log.spent : {})) {
      if (isObject(x)) spent[id] = { title: String(x.title ?? ''), secs: num(x.secs) };
    }
    days[day] = { spent };
    if (typeof log.room === 'number') days[day].room = clampMinutes(log.room, 48 * 60);
    if (isObject(log.end)) days[day].end = { finished: num(log.end.finished), left: num(log.end.left) };
  }
  const { run, rest, gap } = value;
  return {
    version: 2,
    ...(value.example === true ? { example: true as const } : {}),
    day: isDay(value.day) ? value.day : dayKey(now),
    ...(isDay(value.leftFrom) ? { leftFrom: value.leftFrom } : {}),
    tasks,
    days,
    run: isObject(run) && ids.has(String(run.taskId)) ? { taskId: String(run.taskId), seen: num(run.seen, now) } : null,
    rest: isObject(rest) ? { left: num(rest.left), seen: num(rest.seen, now) } : null,
    gap: isObject(gap) && ids.has(String(gap.taskId)) ? { taskId: String(gap.taskId), from: num(gap.from, now), secs: num(gap.secs) } : null,
  };
}

/** Brings over tasks and focus time from version 1 of the desktop app. */
export function fromVersion1(value: unknown, now: number): State | null {
  if (!isObject(value) || !Array.isArray(value.tasks)) return null;
  const old = (v: unknown) => (Array.isArray(v) ? v.filter(isObject) : []);
  let s = emptyState(now);
  for (const t of old(value.tasks)) {
    const id = String(t.id);
    const where: Where = t.columnId === 'done' ? 'done' : t.columnId === 'today' ? 'today' : 'later';
    if (s.tasks.some((x) => x.id === id)) continue;
    s = addTask(s, id, String(t.title ?? ''), num(t.duration, 25), where);
    if (where === 'done') s = patchTask(s, id, (x) => ({ ...x, doneAt: num(t.completedAt, num(t.createdAt, now)) }));
  }
  for (const x of old(value.sessions)) {
    const secs = num(x.focusTime);
    const from = num(x.endedAt, now) - secs * 1000;
    if (secs > 0 && from > 0) s = pour(s, String(x.taskId), from, secs);
  }
  return s.tasks.length ? s : null;
}
