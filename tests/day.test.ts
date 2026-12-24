import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as d from '../src/renderer/src/day.ts';

process.env.TZ = 'Asia/Kolkata';
const at = (time: string, day = '2026-12-24') => new Date(`${day}T${time}+05:30`).getTime();
const MIN = 60_000;

function dayWith(...tasks: [string, number][]): d.State {
  return tasks.reduce((s, [title, guess]) => d.addTask(s, title, title, guess), d.emptyState(at('09:00')));
}
const mins = (s: d.State, id: string) => Math.round(s.tasks.find((t) => t.id === id)!.spent / 6) / 10;
/** Ticks every `every` ms, the way an open page does. */
function wait(s: d.State, from: number, ms: number, every = 1000): d.State {
  for (let t = from + every; t <= from + ms; t += every) s = d.tick(s, t);
  return s;
}

test('the timer adds the real time, one second at a time', () => {
  const s = wait(d.start(dayWith(['Essay', 30]), 'Essay', at('09:00')), at('09:00'), 10 * MIN);
  assert.equal(mins(s, 'Essay'), 10);
  assert.equal(d.secsOn(s, '2026-12-24'), 600);
});

test('a background tab that wakes once a minute loses nothing', () => {
  const s = wait(d.start(dayWith(['Essay', 30]), 'Essay', at('09:00')), at('09:00'), 20 * MIN, MIN);
  assert.equal(mins(s, 'Essay'), 20);
});

test('after a long gap the timer stops and asks, and counts only what you say', () => {
  let s = wait(d.start(dayWith(['Essay', 30]), 'Essay', at('09:00')), at('09:00'), 10 * MIN);
  s = d.tick(s, at('09:50'));
  assert.equal(s.run, null);
  assert.deepEqual(s.gap, { taskId: 'Essay', from: at('09:10'), secs: 40 * 60 });
  assert.equal(mins(s, 'Essay'), 10);
  assert.equal(mins(d.answerGap(s, 0), 'Essay'), 10);
  assert.equal(mins(d.answerGap(s, 15), 'Essay'), 25);
  const all = d.answerGap(s, 9999);
  assert.equal(mins(all, 'Essay'), 50);
  assert.equal(all.tasks[0].goal, 50);
  assert.equal(mins(d.answerGap(s, NaN), 'Essay'), 10);
});

test('moving the computer clock does not add or remove time', () => {
  for (const jump of [60, -60]) {
    let s = wait(d.start(dayWith(['Essay', 30]), 'Essay', at('09:00')), at('09:00'), 10 * MIN);
    s = d.tick(s, at('09:10') + jump * MIN + 1000, 1000);
    assert.equal(s.gap, null);
    // A second tab notices the same jump a moment later.
    s = d.tick(s, at('09:10') + jump * MIN + 1500, 1000);
    s = wait(s, at('09:10') + jump * MIN + 1500, 2 * MIN);
    assert.equal(mins(s, 'Essay'), 12, `clock moved ${jump} minutes`);
  }
});

test('two tabs ticking together do not count twice', () => {
  let s = d.start(dayWith(['Essay', 30]), 'Essay', at('09:00'));
  for (let t = 500; t <= 5 * MIN; t += 500) s = d.tick(s, at('09:00') + t);
  assert.equal(mins(s, 'Essay'), 5);
});

test('a full pot stops the timer, and more time can be added', () => {
  let s = wait(d.start(dayWith(['Call', 5]), 'Call', at('09:00')), at('09:00'), 8 * MIN);
  assert.equal(s.run, null);
  assert.equal(mins(s, 'Call'), 5);
  s = d.start(s, 'Call', at('09:08'));
  assert.equal(s.tasks[0].goal, 15);
  assert.equal(s.tasks[0].guess, 5);
});

test('starting twice does not restart the timer', () => {
  const s = d.start(dayWith(['Essay', 30]), 'Essay', at('09:00'));
  assert.equal(d.start(s, 'Essay', at('09:01')), s);
});

test('work across midnight in India is split between the two days', () => {
  const s = wait(d.start(dayWith(['Essay', 60]), 'Essay', at('23:50')), at('23:50'), 30 * MIN);
  assert.equal(Math.round(d.secsOn(s, '2026-12-24')), 600);
  assert.equal(Math.round(d.secsOn(s, '2026-12-25')), 1200);
  const later = d.tick(d.pause(s), at('00:21', '2026-12-25'));
  assert.equal(later.day, '2026-12-25');
  assert.equal(later.tasks[0].where, 'today', 'a task worked on after midnight belongs to the new day');
});

test('just after midnight in India it is the new day, although it is still yesterday in UTC', () => {
  assert.equal(d.dayKey(at('00:05', '2026-12-25')), '2026-12-25');
  assert.equal(d.dayKey(at('23:55')), '2026-12-24');
});

test('unfinished tasks are set aside the next morning, not lost', () => {
  let s = dayWith(['Essay', 30], ['Gym', 45]);
  s = d.addTask(s, 'Trip', 'Trip', 60, 'later');
  s = d.finish(s, 'Gym', at('18:00'));
  s = d.setRoom(s, 120);
  s = d.tick(s, at('07:00', '2026-12-26'));
  assert.deepEqual(d.tasksIn(s, 'left').map((t) => t.id), ['Essay']);
  assert.deepEqual(d.tasksIn(s, 'later').map((t) => t.id), ['Trip']);
  assert.equal(s.leftFrom, '2026-12-24');
  assert.deepEqual(s.days['2026-12-24'].end, { finished: 1, left: 1 });
  assert.equal(d.planDay(s).room, undefined, 'the hours are asked again');
  const row = d.lastDays(s, 7).find((x) => x.day === '2026-12-24')!;
  assert.equal(row.finished, 1);
  assert.equal(row.left, 1);
});

test('the plan fills tasks in order until the hours run out', () => {
  const s = d.setRoom(dayWith(['A', 60], ['B', 60], ['C', 30]), 90);
  const plan = d.planDay(s);
  assert.deepEqual(plan.items.map((i) => i.gets), [60, 30, 0]);
  assert.equal(plan.total, 150);
  assert.equal(plan.over, 60);
  assert.equal(d.planDay(d.doFirst(s, 'C')).items[0].gets, 30);
});

test('time already worked today comes off both the hours and the task', () => {
  let s = d.setRoom(dayWith(['A', 60]), 90);
  s = d.pause(wait(d.start(s, 'A', at('09:00')), at('09:00'), 20 * MIN));
  assert.equal(d.planDay(s).room, 70);
  assert.equal(d.planDay(s).items[0].need, 40);
  assert.equal(d.planDay(d.setRoom(s, 30)).room, 30, 'a new answer means from now on');
});

function finished(s: d.State, id: string, guess: number, took: number, n: number) {
  s = d.addTask(s, id, id, guess);
  const t = s.tasks.find((x) => x.id === id)!;
  t.spent = took * 60;
  return d.finish(s, id, at('08:00') + n);
}

test('guesses are corrected by how long the last tasks really took', () => {
  let s = dayWith(['Next', 60]);
  s = finished(s, 'a', 30, 45, 1);
  s = finished(s, 'b', 60, 80, 2);
  assert.equal(d.trackRecord(s), null, 'two tasks are too few');
  s = finished(s, 'untimed', 30, 0, 3);
  assert.equal(d.trackRecord(s), null, 'a task that was never timed says nothing');
  s = finished(s, 'c', 10, 15, 4);
  const r = d.trackRecord(s)!;
  assert.deepEqual([r.guessed, r.took, r.times], [100, 140, 1.4]);
  assert.equal(d.planDay(s).items[0].need, 84);
  assert.equal(d.planDay(s, 1).items[0].need, 60, 'the plain list on the How it works page');
});

test('one wild task cannot push the correction past three times', () => {
  let s = dayWith();
  for (let i = 0; i < 3; i++) s = finished(s, `t${i}`, 10, 300, i);
  assert.equal(d.trackRecord(s)!.times, 3);
});

test('adding and editing tidies what was typed', () => {
  let s = dayWith();
  assert.equal(d.addTask(s, 'x', '   ', 20), s);
  s = d.addTask(s, 'x', '  Read   chapter 4 ', -5);
  assert.equal(s.tasks[0].title, 'Read chapter 4');
  assert.equal(s.tasks[0].guess, 1);
  s = d.editTask(s, 'x', '', 90000);
  assert.equal(s.tasks[0].title, 'Read chapter 4');
  assert.equal(s.tasks[0].goal, d.MAX_GUESS);
});

test('splitting keeps the place in the list', () => {
  const s = d.splitTask(dayWith(['A', 10], ['Big', 120], ['C', 10]), 'Big', [
    { id: '1', title: 'Outline', guess: 20 }, { id: '2', title: ' ', guess: 20 }, { id: '3', title: 'Draft', guess: 60 },
  ]);
  assert.deepEqual(s.tasks.map((t) => t.title), ['A', 'Outline', 'Draft', 'C']);
  const same = dayWith(['A', 10]);
  assert.equal(d.splitTask(same, 'A', []), same);
});

test('removing the running task stops the timer, its minutes stay in the day', () => {
  let s = wait(d.start(dayWith(['A', 30]), 'A', at('09:00')), at('09:00'), 5 * MIN);
  s = d.removeTask(s, 'A');
  assert.equal(s.run, null);
  assert.equal(d.secsOn(s, s.day), 300);
});

test('a break ends by itself and never counts as work', () => {
  let s = d.takeBreak(d.start(dayWith(['A', 30]), 'A', at('09:00')), 5, at('09:00'));
  s = d.tick(s, at('09:04'));
  assert.equal(Math.round(s.rest!.left), 60);
  s = d.tick(s, at('09:30'));
  assert.equal(s.rest, null);
  assert.equal(mins(s, 'A'), 0);
});

test('saved data comes back the same, damaged data does not break the page', () => {
  let s = d.setRoom(dayWith(['A', 30], ['B', 20]), 60);
  s = d.finish(wait(d.start(s, 'A', at('09:00')), at('09:00'), MIN), 'A', at('09:01'));
  assert.deepEqual(d.readState(JSON.parse(JSON.stringify(s)), at('09:02')), s);
  for (const bad of [null, 5, [], {}, { version: 2 }, { version: 1, tasks: [], days: {} }]) assert.equal(d.readState(bad, 0), null);
  const odd = d.readState({ version: 2, day: 'x', tasks: [null, { id: 'a', title: 'T', where: 'today', guess: 'NaN', spent: -4 }, { id: 'a', title: 'copy', where: 'today' }, { id: 'b', title: 'T', where: 'moon' }], days: { nope: {}, '2026-01-01': { spent: { a: { secs: null } } } }, run: { taskId: 'gone' } }, at('09:00'))!;
  assert.deepEqual(odd.tasks, [{ id: 'a', title: 'T', guess: 25, goal: 25, spent: 0, where: 'today' }]);
  const huge = d.readState({ version: 2, tasks: [{ id: 'a', title: 'T', where: 'today', goal: 1e300, spent: 1e300 }], days: { '2026-01-01': { room: 1e300 } } }, 0)!;
  assert.ok(huge.tasks[0].goal <= 1e5 && huge.tasks[0].spent <= 6e6 && huge.days['2026-01-01'].room! <= 48 * 60);
  assert.equal(odd.run, null);
  assert.deepEqual(Object.keys(odd.days), ['2026-01-01']);
});

test('tasks and focus time come over from version 1', () => {
  const s = d.fromVersion1({
    tasks: [
      { id: 'a', title: 'Essay', duration: 45, columnId: 'today', createdAt: 1 },
      { id: 'b', title: 'Trip', duration: 25, columnId: 'backlog', createdAt: 1 },
      { id: 'c', title: 'Gym', duration: 30, columnId: 'done', completedAt: at('08:00', '2026-02-14') },
    ],
    sessions: [{ taskId: 'c', focusTime: 1200, endedAt: at('08:00', '2026-02-14') }],
  }, at('09:00'))!;
  assert.deepEqual(s.tasks.map((t) => t.where), ['today', 'later', 'done']);
  assert.equal(s.tasks[2].spent, 1200);
  assert.equal(d.secsOn(s, '2026-02-14'), 1200);
  assert.equal(d.fromVersion1({ tasks: 'no' }, 0), null);
});

test('times read the way people say them', () => {
  assert.deepEqual([45, 60, 95].map((m) => d.formatMinutes(m).replaceAll('\u00a0', ' ')), ['45 min', '1 h', '1 h 35 min']);
  assert.deepEqual([0, 59.2, 3600, 754].map(d.formatClock), ['00:00', '01:00', '1:00:00', '12:34']);
});
