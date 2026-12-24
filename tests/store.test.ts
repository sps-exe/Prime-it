// The real store, run in a browser-like setting (which is the demo), through Vite so its imports resolve.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('timer, completing, undo and accounts', async () => {
    const memory = new Map<string, string>();
    Object.assign(globalThis, {
        window: {},
        localStorage: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v), removeItem: (k: string) => memory.delete(k) },
    });
    let clock = new Date(2026, 2, 10, 12).getTime();
    Date.now = () => clock;
    const server = await createServer({ configFile: false, root: 'src/renderer', logLevel: 'silent', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
    try {
        const { useTaskStore: store } = await server.ssrLoadModule('/src/store/useTaskStore.ts');
        const s = () => store.getState();
        store.setState({ tasks: [], sessions: [], dailyFocusHistory: {}, xp: 0, streak: 0, lastStreakDate: '', totalTasksCompleted: 0 });
        const today = () => s().dailyFocusHistory['2026-03-10'] ?? 0;

        const id = s().addTask('Homework', 25, 'today');
        s().setActiveTask(id);
        assert.equal(s().timerState.isRunning, false, 'choosing does not start');
        s().startTimer();
        clock += 120_000; s().syncTimer();
        assert.equal(s().timerState.remaining, 25 * 60 - 120);
        assert.equal(today(), 120);

        const other = s().addTask('Other', 10, 'today');
        s().setActiveTask(other);
        s().setActiveTask(id);
        assert.equal(s().timerState.remaining, 25 * 60 - 120, 'switching keeps the time');

        s().startTimer();
        clock += 3600_000; s().syncTimer();
        assert.equal(s().timerState.isRunning, false, 'a long sleep pauses');
        assert.equal(today(), 120, 'and is not counted');
        s().answerAway(false);

        s().startTimer();
        s().startBreak(300);
        clock += 301_000; s().syncTimer();
        assert.deepEqual([s().timerState.mode, s().timerState.remaining, today()], ['focus', 25 * 60 - 120, 120]);

        const reward = s().completeTask(id);
        assert.deepEqual([reward.xp, reward.taken, s().sessions.length, s().streak], [25, 120, 1, 1]);
        s().moveTask(id, 'today');
        assert.equal(s().completeTask(id).xp, 0, 'points are given once');

        s().deleteTask(other);
        s().notice.undo();
        assert.ok(s().tasks.some((t: { id: string }) => t.id === other));

        s().switchOwner('anna');
        s().switchOwner('ben');
        assert.equal(s().tasks.length, 0, "ben does not see anna's tasks");
        s().switchOwner('anna');
        assert.equal(s().tasks.length, 2);
    } finally {
        await server.close();
    }
});
