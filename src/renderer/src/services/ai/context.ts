
import { useTaskStore } from '../../store/useTaskStore';
import { Task } from '../../types';
import { dayKey, startOfDay } from '../../lib/logic';

export function gatherUserContext(): string {
    const state = useTaskStore.getState();
    const tasks: Task[] = state.tasks;
    const streak = state.streak;
    const focusTimeToday = state.dailyFocusHistory[dayKey()] ?? 0;

    // Filter for today's tasks
    const pendingTasks = tasks.filter((t: Task) => t.columnId === 'today');
    const doneTasks = tasks.filter((t: Task) => t.columnId === 'done' && (t.completedAt ?? 0) >= startOfDay());

    // Sort pending by priority/difficulty if available, else just title
    const pendingList = pendingTasks.map((t: Task) =>
        `- ${t.title} (${t.duration || 25}m)${t.difficulty ? ` [${t.difficulty}]` : ''}`
    ).join('\n');

    const doneList = doneTasks.map((t: Task) =>
        `- ${t.title} (Done)`
    ).join('\n');

    return `
User Context:
- Current Streak: ${streak} ${streak === 1 ? 'day' : 'days'}
- Focus Time Today: ${Math.round(focusTimeToday / 60)} minutes
- Tasks Completed Today: ${doneTasks.length}
- Tasks Remaining Today: ${pendingTasks.length}

Pending Tasks:
${pendingList || '(None)'}

Completed Tasks:
${doneList || '(None)'}

The user is strictly focusing on productivity. Be concise, encouraging, and action-oriented.
`;
}
