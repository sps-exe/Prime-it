import { addTask, answerGap, emptyState, start, tick } from './day.ts';

/** One thing that happens to the page: `ms` later by the wall clock, `real` later by the stopwatch, perhaps after a reload. */
interface Step { ms: number; real?: number; every: number; reload?: boolean }

export interface TimerCase {
  id: string;
  button: string;
  worked: number; // minutes really worked
  steps: Step[];
  story: [string, string][];
}

const MIN = 60_000;
const work = (minutes: number, every = 1000): Step => ({ ms: minutes * MIN, every });

export const CASES: TimerCase[] = [
  {
    id: 'sleep', button: 'Close the laptop for 40 minutes', worked: 15,
    steps: [work(10), { ms: 40 * MIN, every: 40 * MIN }, work(5)],
    story: [['10:00', 'You start a 30 minute task.'], ['10:10', 'You close the laptop and go for lunch.'], ['10:50', 'You open it again and work 5 more minutes.']],
  },
  {
    id: 'hidden', button: 'Work in another tab for 20 minutes', worked: 20,
    steps: [work(5), work(15, MIN)],
    story: [['10:00', 'You start the timer and switch to your notes.'], ['10:05', 'To save battery, the browser now wakes the timer once a minute.'], ['10:20', 'You come back.']],
  },
  {
    id: 'clock', button: 'Move the clock an hour ahead', worked: 12,
    steps: [work(10), { ms: 60 * MIN + 1000, real: 1000, every: 60 * MIN + 1000 }, work(2)],
    story: [['10:00', 'You start.'], ['10:10', 'The computer corrects its clock. It now says 11:10.'], ['11:12', 'You worked 2 more minutes.']],
  },
  {
    id: 'reload', button: 'Reload the page', worked: 15,
    steps: [work(10), { ms: 5000, every: 5000, reload: true }, work(5)],
    story: [['10:00', 'You start.'], ['10:10', 'The page reloads, which empties its memory.'], ['10:15', 'You worked 5 more minutes.']],
  },
];

/** Runs one case through two usual timers and through the timer of this app. All answers in seconds. */
export function runCase(c: TimerCase, begin = new Date(2026, 0, 5, 10).getTime()) {
  let counted = 0;
  let startedAt = begin;
  let now = begin;
  let asked = 0;
  let s = start(addTask(emptyState(begin), 't', 'Task', 30), 't', begin);
  for (const step of c.steps) {
    if (step.reload) {
      counted = 0;
      startedAt = now + step.ms;
    }
    for (let t = 0; t < step.ms; t += step.every) {
      now += step.every;
      if (!step.reload) counted += 1;
      s = tick(s, now, step.real);
      if (s.gap) {
        asked = s.gap.secs;
        s = start(answerGap(s, 0), 't', now); // you answer: I was away
      }
    }
  }
  return { counted, clock: Math.round((now - startedAt) / 1000), ours: Math.round(s.tasks[0].spent), asked };
}
