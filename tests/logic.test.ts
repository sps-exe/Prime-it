import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clock, dayKey, daysBefore, emptyData, levelFor, liveStreak, mergeData, parseDay, parseMinutes, readData, rollover, streakAfter } from '../src/renderer/src/lib/logic.ts';
import { authMessage, countersOf, forgetSession, restoreBackup, signedOut, stable, undoRestore } from '../src/renderer/src/lib/logic.ts';
import { change } from '../supabase/functions/lemonsqueezy-webhook/event.ts';
import { escapeHtml } from '../src/renderer/src/lib/report.ts';
import type { Task } from '../src/renderer/src/types.ts';

const now = new Date(2026, 2, 10, 2, 30).getTime(); // 02:30 at night: UTC would give the day before in India
const task = (id: string, more: Partial<Task> = {}): Task => ({ id, title: id, duration: 25, columnId: 'today', createdAt: daysBefore(20, now), ...more });

test('days are local days', () => {
    assert.equal(dayKey(now), '2026-03-10');
    assert.equal(dayKey(parseDay('2026-03-10')), '2026-03-10');
});

test('streak counts once a day and breaks after a missed day', () => {
    assert.equal(streakAfter(3, '2026-03-09', now), 4);
    assert.equal(streakAfter(4, '2026-03-10', now), 4);
    assert.equal(streakAfter(4, '2026-03-07', now), 1);
    assert.equal(liveStreak(4, '2026-03-07', now), 0);
});

test('rollover uses the day a task entered its column, and scheduled tasks come to Today', () => {
    const [moved, old, due, late] = rollover([
        task('moved', { columnSince: now }),
        task('old', { columnSince: daysBefore(1, now) }),
        task('due', { columnId: 'backlog', scheduledDate: now }),
        task('week', { columnId: 'this-week', columnSince: daysBefore(9, now) }),
    ], now);
    assert.deepEqual([moved.columnId, old.columnId, due.columnId, late.columnId], ['today', 'this-week', 'today', 'backlog']);
});

test('times and typed minutes', () => {
    assert.deepEqual([clock(1500), clock(3723), clock(-65)], ['25:00', '1:02:03', '+01:05']);
    assert.deepEqual([parseMinutes('00:25', 45), parseMinutes('1:30', 1), parseMinutes('abc', 15), parseMinutes('', 15)], [25, 90, 15, 15]);
    assert.equal(levelFor(100), 2);
});

test('merging two computers loses nothing and keeps deletes', () => {
    const a = { ...emptyData(), tasks: [task('x', { title: 'new', updatedAt: 5 }), task('only-a')], xp: 100, dailyFocusHistory: { d: 60 } };
    const b = { ...emptyData(), tasks: [task('x', { title: 'old', updatedAt: 1 }), task('only-b'), task('gone', { updatedAt: 2 })], xp: 40, dailyFocusHistory: { d: 90 } };
    a.deleted = { gone: 3 };
    const m = mergeData(a, b);
    assert.deepEqual(m.tasks.map((t) => t.title), ['new', 'only-a', 'only-b']);
    assert.deepEqual([m.xp, m.dailyFocusHistory.d, m.lists.length], [100, 90, 2]);
});

test('a backup that is not ours is refused; an old export still loads', () => {
    assert.equal(readData({ hello: 1 }), null);
    assert.equal(readData('x'), null);
    assert.equal(readData({ tasks: [task('a'), 5], sessions: [], xp: 250 })!.tasks.length, 1);
    assert.equal(escapeHtml('<img src=x>'), '&#60;img src=x&#62;');
});

test('sign-in errors are said in plain words', () => {
    assert.equal(authMessage(new Error('Invalid login credentials')), 'Wrong email or password. Try again.');
    assert.equal(authMessage(new Error('Password should be at least 6 characters')), 'Password should be at least 6 characters');
    assert.equal(authMessage(undefined), 'Something went wrong. Try again.');
});

test('two devices offline add up, and the longer streak of the same day wins', () => {
    const base = { ...emptyData(), xp: 100, totalTasksCompleted: 10, dailyFocusHistory: { d: 1800 } };
    const a = { ...base, xp: 150, totalTasksCompleted: 12, dailyFocusHistory: { d: 3600 }, streak: 1, lastStreakDate: '2026-03-10' };
    const b = { ...base, xp: 125, totalTasksCompleted: 11, dailyFocusHistory: { d: 3600 }, streak: 10, lastStreakDate: '2026-03-10' };
    const m = mergeData(a, b, countersOf(base));
    assert.deepEqual([m.xp, m.totalTasksCompleted, m.dailyFocusHistory.d, m.streak], [175, 13, 5400, 10]);
    assert.equal(mergeData(m, m, countersOf(m)).xp, 175, 'syncing again adds nothing');
    assert.equal(stable({ b: 1, a: [{ d: 1, c: 2 }] }), stable({ a: [{ c: 2, d: 1 }], b: 1 }));
});

test('a restored backup survives sync, and so does undoing it', () => {
    const backup = { ...emptyData(), tasks: [task('t', { updatedAt: 1 })] };
    const before = { ...emptyData(), deleted: { t: 5 } };
    const cloud = before;
    const after = restoreBackup(before, backup, 10);
    assert.equal(mergeData(after, cloud).tasks.length, 1);
    assert.equal(mergeData(undoRestore(before, after, 20), after).tasks.length, 0);
});

test('offline is not signed out, sign-out forgets the login, old done tasks are already paid', () => {
    assert.equal(signedOut('INITIAL_SESSION', false), false);
    assert.equal(signedOut('SIGNED_OUT', false), true);
    const removed: string[] = [];
    forgetSession({ removeItem: (k) => removed.push(k) }, ['sb-abc-auth-token', 'prime-it-task-storage']);
    assert.deepEqual(removed, ['sb-abc-auth-token']);
    assert.equal(readData({ tasks: [task('x', { columnId: 'done' })] })!.tasks[0].rewarded, true);
});

test('webhook: orders, other products and cancelled subscriptions', () => {
    const order = { id: 77, attributes: { customer_id: 3, first_order_item: { variant_id: 5 } } };
    const saved = change('order_created', order, ['5']);
    assert.equal(saved.kind === 'save' && saved.row.order_id, '77');
    assert.equal(change('order_created', order, ['6']).kind, 'ignore');
    const cancelled = change('subscription_cancelled', { attributes: { variant_id: 5, status: 'cancelled' } }, ['5']);
    assert.equal(cancelled.kind === 'update' && cancelled.row.status, 'active');
});

test('a task whose date passed while the app was closed comes to Today once', () => {
    const day = 86_400_000, now = new Date(2026, 11, 29, 12).getTime();
    const late = { id: '1', title: 'x', listId: 'default-1', columnId: 'backlog' as const, createdAt: now - 9 * day, columnSince: now - 5 * day, scheduledDate: now - 2 * day };
    const once = rollover([late as never], now)[0];
    assert.equal(once.columnId, 'today');
    assert.equal(rollover([once], now + day)[0].columnId, 'this-week');
});

test('a computer that was closed for days does not overwrite newer work when it syncs', () => {
    const then = daysBefore(3, now);
    const stale = task('essay', { updatedAt: then, columnSince: then });
    const done = { ...stale, columnId: 'done' as const, updatedAt: daysBefore(2, now) };
    const merged = (other: Task) => mergeData({ ...emptyData(), tasks: rollover([stale], now) }, { ...emptyData(), tasks: [other] }).tasks[0];
    assert.equal(merged(done).columnId, 'done');
    assert.equal(merged({ ...stale, title: 'Essay, final', updatedAt: daysBefore(2, now) }).title, 'Essay, final');
    assert.equal(mergeData({ ...emptyData(), tasks: rollover([stale], now) }, { ...emptyData(), deleted: { essay: daysBefore(2, now) } }).tasks.length, 0);
});
