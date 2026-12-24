export type ColumnId = 'backlog' | 'this-week' | 'today' | 'done';
export type Difficulty = 'easy' | 'medium' | 'deep';

export interface Subtask {
    id: string;
    title: string;
    done: boolean;
}

export interface Task {
    id: string;
    title: string;
    duration: number; // in minutes
    columnId: ColumnId;
    listId?: string; // Optional linkage to a user-created list
    notes?: string;   // Optional rich text notes
    subtasks?: Subtask[];
    scheduledDate?: number; // Unix timestamp for scheduled date
    difficulty?: Difficulty;
    createdAt: number;
    columnSince?: number; // when it entered its column (rollover)
    completedAt?: number; // Unix timestamp for completion date
    spent?: number; // seconds really worked
    logged?: number; // seconds already written to sessions
    rewarded?: boolean; // XP is given once per task
    updatedAt?: number; // newest copy wins in cloud sync
}

export interface List {
    id: string;
    name: string;
    color: string; // Tailwind class or hex code
    icon?: string; // small data: image
    archived?: boolean;
    updatedAt?: number;
}

// For dnd-kit
export interface DragItem {
    id: string;
    type: 'TASK';
}

// For Reports - Focus Session Logging
export interface FocusSession {
    id: string;
    taskId: string;
    taskTitle: string;
    listId: string;
    startedAt: number;  // Unix timestamp
    endedAt: number;    // Unix timestamp
    focusTime: number;  // Seconds of actual focus (excludes breaks)
}

export interface TimerState {
    mode: 'focus' | 'break';
    isRunning: boolean;
    remaining: number; // seconds left; below zero in focus mode means over time
    duration: number; // total duration for progress calculation
    since: number | null; // wall clock moment counted up to
    awayTask?: string | null;
    away: number; // seconds of a long gap (sleep, app closed) waiting for an answer
}

export interface Reward {
    title: string;
    estimate: number; // minutes
    taken: number; // seconds
    xp: number;
    multiplier: number;
    streak: number;
    milestone: number;
}

/** Everything that belongs to one person and goes to backups and the cloud. */
export interface UserData {
    tasks: Task[];
    lists: List[];
    sessions: FocusSession[];
    dailyFocusHistory: Record<string, number>; // { 'YYYY-MM-DD': seconds }
    visits: Record<string, true>; // days the app was opened
    deleted: Record<string, number>; // id -> when, so a delete also reaches other devices
    streak: number;
    longestStreak: number;
    lastStreakDate: string; // YYYY-MM-DD
    totalTasksCompleted: number;
    lastMilestone: number;
    xp: number;
    level: number;
}
