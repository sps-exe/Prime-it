import type { Task, UserData } from '../types';
import { dayKey, daysBefore, emptyData, levelFor } from './logic';

/** Made-up sample data for the browser demo. */
export function demoData(): UserData {
    const now = Date.now();
    const data = emptyData();
    const task = (id: string, title: string, duration: number, columnId: Task['columnId'], listId: string, difficulty: Task['difficulty'], extra: Partial<Task> = {}): Task =>
        ({ id, title, duration, columnId, listId, difficulty, createdAt: now, columnSince: now, ...extra });
    data.tasks = [
        task('s1', 'Read chapter 4', 25, 'today', 'default-1', 'medium'),
        task('s2', 'Math homework', 45, 'today', 'default-1', 'deep'),
        task('s3', 'Water the plants', 15, 'today', 'default-2', 'easy'),
        task('s4', 'Pack school bag', 15, 'this-week', 'default-2', 'easy'),
        task('s5', 'Science poster', 45, 'this-week', 'default-1', 'deep'),
        task('s6', 'Clean my desk', 15, 'backlog', 'default-2', 'easy'),
        task('s7', 'Email the teacher', 15, 'done', 'default-1', 'easy', { completedAt: now, rewarded: true, spent: 540, logged: 540 }),
    ];
    for (let i = 1; i < 60; i++) {
        const secs = [0, 1500, 0, 4200, 2400, 8000, 1200][(i * 3) % 7];
        if (!secs) continue;
        const at = daysBefore(i, now);
        data.dailyFocusHistory[dayKey(at)] = secs;
        data.sessions.unshift({ id: `d${i}`, taskId: `d${i}`, taskTitle: 'Sample session', listId: 'default-1', startedAt: at - secs * 1000, endedAt: at, focusTime: secs });
    }
    data.dailyFocusHistory[dayKey(now)] = 540;
    data.sessions.push({ id: 'd0', taskId: 's7', taskTitle: 'Email the teacher', listId: 'default-1', startedAt: now - 540_000, endedAt: now, focusTime: 540 });
    Object.assign(data, { streak: 4, longestStreak: 9, lastStreakDate: dayKey(now), totalTasksCompleted: 23, lastMilestone: 10, xp: 620 });
    data.level = levelFor(data.xp);
    return data;
}
