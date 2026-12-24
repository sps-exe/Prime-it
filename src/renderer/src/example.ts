import { addTask, dayDate, dayKey, emptyState, finish, setRoom, type State } from './day.ts';

/** Made-up tasks, so a visitor can see a used app: a few finished days, and today still to plan. */
export function exampleDay(now: number): State {
  const past: [number, string, number, number][] = [ // days ago, title, guess, minutes it took
    [6, 'Problem set 3', 60, 85], [6, 'Call home', 15, 20], [5, 'Read chapter 3', 30, 45],
    [4, 'Slides for the seminar', 45, 70], [4, 'Laundry', 20, 20], [2, 'Fix the login bug', 40, 65],
    [2, 'Mail the hostel office', 10, 10], [1, 'Read chapter 4', 30, 40],
  ];
  let s = emptyState(now);
  past.forEach(([ago, title, guess, took], i) => {
    const id = `past-${i}`;
    const day = dayDate(s.day, -ago);
    const from = day.getTime() + i * 60_000;
    s = finish(addTask(s, id, title, guess), id, from + took * 60_000);
    s.tasks = s.tasks.map((t) => (t.id === id ? { ...t, spent: took * 60 } : t));
    const key = dayKey(from);
    const log = s.days[key] ?? { room: 120, spent: {}, end: { finished: 0, left: ago % 2 } };
    s.days[key] = { ...log, spent: { ...log.spent, [id]: { title, secs: took * 60 } }, end: { left: log.end!.left, finished: log.end!.finished + 1 } };
  });
  for (const [title, guess] of [['Internship form', 25], ['Lab report', 60], ['Gym', 45], ['Clean the room', 30]] as const) {
    s = addTask(s, title, title, guess);
  }
  return { ...setRoom(addTask(s, 'Trip photos', 'Sort the trip photos', 40, 'later'), 180), example: true };
}

/** The same day an hour later, for the picture on the first screen: one task done, one being worked on. */
export function exampleLater(now: number): State {
  const s = finish(exampleDay(now), 'Internship form', now);
  return {
    ...s,
    tasks: s.tasks.map((t) => (t.id === 'Lab report' ? { ...t, spent: 36 * 60 } : t)),
    run: { taskId: 'Lab report', seen: now },
  };
}
