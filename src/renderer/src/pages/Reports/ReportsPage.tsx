import { useState, useMemo } from 'react';
import { ArrowLeft, Calendar, Download, BarChart3, List, Flame, Clock, CheckCircle2, Target } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTaskStore } from '../../store/useTaskStore';
import { FocusSession, Task } from '../../types';
import type { TaskState } from '../../store/useTaskStore';
import { dayKey, daysBefore, startOfDay, minutesText as formatTime, liveStreak } from '../../lib/logic';
import { escapeHtml } from '../../lib/report';
import { HeatMap } from '../../components/dashboard/HeatMap';
import { Mascot } from '../../components/ui/Mascot';
import { ListBadge } from '../../components/dashboard/ListBadge';
import { PaywallModal } from '../../components/common/PaywallModal';

const RANGES = [{ days: 7, label: 'Last 7 days' }, { days: 30, label: 'Last 30 days' }, { days: 365, label: 'Last year' }, { days: 0, label: 'All time' }];

type TabType = 'overview' | 'sessions';

export default function ReportsPage() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState<TabType>('overview');
    const [days, setDays] = useState(7);
    const [isPaywallOpen, setIsPaywallOpen] = useState(false);
    const isPremium = useTaskStore((state) => state.isPremium());
    // Free shows the last 7 days; Pro shows everything.
    const range = isPremium ? days : 7;

    // Store data
    const sessions = useTaskStore((state: TaskState) => state.sessions);
    const tasks = useTaskStore((state: TaskState) => state.tasks);
    const lists = useTaskStore((state: TaskState) => state.lists);
    const dailyFocusHistory = useTaskStore((state: TaskState) => state.dailyFocusHistory);
    const streak = useTaskStore((state: TaskState) => liveStreak(state.streak, state.lastStreakDate));
    const dateRange = useMemo(() => {
        const first = Object.keys(dailyFocusHistory).sort()[0];
        const all = first ? new Date(`${first}T00:00`).getTime() : Date.now();
        return { start: new Date(range ? startOfDay(daysBefore(range - 1)) : all), end: new Date(new Date().setHours(23, 59, 59, 999)) };
    }, [range, dailyFocusHistory]);
    const longestStreak = useTaskStore((state: TaskState) => state.longestStreak);

    // Filter sessions by date range
    const filteredSessions = useMemo(() => {
        return sessions.filter((s: FocusSession) => {
            const sessionDate = new Date(s.startedAt);
            return sessionDate >= dateRange.start && sessionDate <= dateRange.end;
        });
    }, [sessions, dateRange]);

    // Calculate stats
    const stats = useMemo(() => {
        const from = dayKey(dateRange.start);
        const worked = Object.entries(dailyFocusHistory).filter(([day, secs]) => day >= from && secs > 0);
        // Same numbers as the home page and the activity map.
        const totalFocusTime = worked.reduce((sum, [, secs]) => sum + secs, 0);
        const totalTasks = new Set(filteredSessions.map((s: FocusSession) => s.taskId)).size;
        const completedTasks = tasks.filter((t: Task) => {
            if (!t.completedAt) return false;
            const completedDate = new Date(t.completedAt);
            return completedDate >= dateRange.start && completedDate <= dateRange.end;
        }).length;

        const workDays = worked.length;

        const avgTimePerTask = totalTasks > 0 ? Math.round(totalFocusTime / totalTasks) : 0;

        return {
            totalFocusTime,
            totalTasks: completedTasks,
            workDays,
            avgTimePerTask,
            totalSessions: filteredSessions.length
        };
    }, [filteredSessions, tasks, dateRange, dailyFocusHistory]);

    
    // Daily chart data (last 7 days)
    const chartData = useMemo(() => {
        const days: { label: string; value: number; date: string }[] = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date(daysBefore(i));
            const dateStr = dayKey(date);
            const dayLabel = date.toLocaleDateString('en-US', { weekday: 'short' });
            days.push({
                label: dayLabel,
                value: dailyFocusHistory[dateStr] || 0,
                date: dateStr
            });
        }
        return days;
    }, [dailyFocusHistory]);

    const maxChartValue = Math.max(...chartData.map(d => d.value), 1);

    // Export to PDF function
    const exportToPDF = () => {
        const printContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Prime-it - Focus Report</title>
                <style>
                    * { margin: 0; padding: 0; box-sizing: border-box; }
                    body { font-family: Bahnschrift, 'DIN Alternate', 'Segoe UI', sans-serif; padding: 40px; background: #fff; color: #140a2e; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                    h1 { font-size: 28px; margin-bottom: 8px; }
                    .subtitle { color: #666; margin-bottom: 24px; }
                    .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 32px; }
                    .stat-card { background: #f4ecff; padding: 20px; border-radius: 12px; }
                    .stat-label { font-size: 11px; color: #888;  margin-bottom: 8px; }
                    .stat-value { font-size: 28px; font-weight: 700; }
                    .streak-banner { background: #ffd23f; padding: 20px; border-radius: 12px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; }
                    .streak-value { font-size: 32px; font-weight: 700; }
                    .streak-label { font-size: 12px;   }
                    .sessions-table { width: 100%; border-collapse: collapse; margin-top: 24px; }
                    .sessions-table th, .sessions-table td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; }
                    .sessions-table th { font-size: 11px; color: #888;  }
                    .chart-container { margin-top: 32px; padding: 20px; background: #f9f9f9; border-radius: 12px; }
                    .chart-title { font-size: 12px; color: #888;  margin-bottom: 16px; }
                    .chart-bars { display: flex; align-items: flex-end; justify-content: space-between; height: 120px; gap: 8px; }
                    .chart-bar { background: #d01257; border-radius: 4px 4px 0 0; }
                    .chart-label { text-align: center; font-size: 10px; color: #888; margin-top: 8px; }
                </style>
            </head>
            <body>
                <h1>Prime-it focus report</h1>
                <p class="subtitle">${dateRange.start.toLocaleDateString()} - ${dateRange.end.toLocaleDateString()}</p>
                
                <div class="streak-banner">
                    <div>
                        <div class="streak-label">Current Streak</div>
                        <div class="streak-value">${streak} ${streak === 1 ? 'day' : 'days'}</div>
                    </div>
                    <div style="text-align: right;">
                        <div class="streak-label">Longest</div>
                        <div style="font-size: 20px; font-weight: 600;">${longestStreak} ${longestStreak === 1 ? 'day' : 'days'}</div>
                    </div>
                </div>
                
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-label">Work Days</div>
                        <div class="stat-value">${stats.workDays}</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-label">Tasks Done</div>
                        <div class="stat-value">${stats.totalTasks}</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-label">Total Focus</div>
                        <div class="stat-value">${formatTime(stats.totalFocusTime)}</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-label">Avg per Task</div>
                        <div class="stat-value">${formatTime(stats.avgTimePerTask)}</div>
                    </div>
                </div>

                <div class="chart-container">
                    <div class="chart-title">Daily Focus Time</div>
                    <div class="chart-bars">
                        ${chartData.map(day => `
                            <div style="flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: stretch;">
                                <div class="chart-bar" style="height: ${Math.max((day.value / maxChartValue) * 80, 3)}%;"></div>
                                <div class="chart-label">${day.label}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>

                ${filteredSessions.length > 0 ? `
                    <h2 style="margin-top: 32px; font-size: 18px;">Sessions</h2>
                    <table class="sessions-table">
                        <thead>
                            <tr>
                                <th>Task</th>
                                <th>List</th>
                                <th>Date</th>
                                <th>Time</th>
                                <th>Duration</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${filteredSessions.map(session => {
            const list = lists.find(l => l.id === session.listId);
            const startDate = new Date(session.startedAt);
            const endDate = new Date(session.endedAt);
            return `
                                    <tr>
                                        <td><strong>${escapeHtml(session.taskTitle)}</strong></td>
                                        <td>${escapeHtml(list?.name || '-')}</td>
                                        <td>${startDate.toLocaleDateString('en-US', { day: '2-digit', month: 'short' })}</td>
                                        <td>${startDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })} → ${endDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</td>
                                        <td><strong>${formatTime(session.focusTime)}</strong></td>
                                    </tr>
                                `;
        }).join('')}
                        </tbody>
                    </table>
                ` : ''}
                
                <p style="margin-top: 40px; font-size: 12px; color: #aaa; text-align: center;">Generated by Prime-it • ${new Date().toLocaleDateString()}</p>
            </body>
            </html>
        `;

        // A hidden frame: no pop-up window needed, in the app or in a browser.
        const frame = document.createElement('iframe');
        frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
        frame.srcdoc = printContent;
        frame.onload = () => {
            frame.contentWindow?.focus();
            frame.contentWindow?.print();
            setTimeout(() => frame.remove(), 60_000);
        };
        document.body.appendChild(frame);
    };

    return (
        <div className="h-full w-full flex flex-col">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="flex items-center gap-4">
                    <button onClick={() => navigate('/dashboard')} className="btn">
                        <ArrowLeft className="w-4 h-4" /> Home
                    </button>
                    <h1 className="text-3xl font-bold">Reports</h1>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    {/* Date range: longer ones are Pro */}
                    <label className="flex items-center gap-2 text-sm">
                        <Calendar className="w-4 h-4" />
                        <select aria-label="How far back" className="field" value={range} onChange={(e) => (isPremium ? setDays(Number(e.target.value)) : setIsPaywallOpen(true))}>
                            {RANGES.map((r) => <option key={r.days} value={r.days}>{r.label}{!isPremium && r.days !== 7 ? ' (Pro)' : ''}</option>)}
                        </select>
                    </label>

                    {/* Export PDF */}
                    <button onClick={exportToPDF} className="btn">
                        <Download className="w-4 h-4" /> Save as PDF
                    </button>
                    <PaywallModal isOpen={isPaywallOpen} onClose={() => setIsPaywallOpen(false)} />
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 py-2 border-b-2 border-line">
                <button
                    onClick={() => setActiveTab('overview')}
                    aria-pressed={activeTab === 'overview'}
                    className={`btn !min-h-10 ${activeTab === 'overview' ? '!bg-sun' : ''}`}
                >
                    <BarChart3 className="w-4 h-4" /> Summary
                </button>
                <button
                    onClick={() => setActiveTab('sessions')}
                    aria-pressed={activeTab === 'sessions'}
                    className={`btn !min-h-10 ${activeTab === 'sessions' ? '!bg-sun' : ''}`}
                >
                    <List className="w-4 h-4" /> Every session
                </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto py-4">
                {activeTab === 'overview' ? (
                    <div className="space-y-6">
                        {/* Streak Banner */}
                        <div className="bg-sun border-2 border-ink rounded-2xl p-4 flex items-center gap-4">
                            <div className="w-12 h-12 rounded-full bg-white border-2 border-ink flex items-center justify-center">
                                <Flame className="mascot w-6 h-6 text-tomato" />
                            </div>
                            <div>
                                <div className="text-sm font-bold">Days in a row</div>
                                <div className="text-3xl font-bold">{streak} {streak === 1 ? 'day' : 'days'}</div>
                            </div>
                            <div className="ml-auto text-right">
                                <div className="text-sm font-bold">Longest</div>
                                <div className="text-lg font-bold">{longestStreak} {longestStreak === 1 ? 'day' : 'days'}</div>
                            </div>
                        </div>

                        {/* Stats Grid */}
                        <div className="stagger grid grid-cols-2 lg:grid-cols-4 gap-3">
                            <StatCard
                                icon={<Calendar className="w-5 h-5" />}
                                label="Days worked"
                                value={stats.workDays.toString()}
                                color="ink"
                            />
                            <StatCard
                                icon={<CheckCircle2 className="w-5 h-5" />}
                                label="Tasks done"
                                value={stats.totalTasks.toString()}
                                color="leaf"
                            />
                            <StatCard
                                icon={<Clock className="w-5 h-5" />}
                                label="Time worked"
                                value={formatTime(stats.totalFocusTime)}
                                color="tomato"
                            />
                            <StatCard
                                icon={<Target className="w-5 h-5" />}
                                label="Time per task"
                                value={formatTime(stats.avgTimePerTask)}
                                color="sun"
                            />
                        </div>

                        {/* Bar Chart */}
                        <div className="panel p-6">
                            <h3 className="text-lg font-bold mb-6">Time worked each day</h3>
                            <div className="flex items-end justify-between h-40 gap-2">
                                {chartData.map((day, i) => (
                                    <div key={i} className="flex-1 h-full flex flex-col justify-end items-center gap-2" title={formatTime(day.value)}>
                                        <div
                                            className="rise w-full bg-gradient-to-t from-violet to-tomato rounded-t-lg transition-[height] duration-500"
                                            style={{
                                                animationDelay: `${i * 0.08}s`,
                                                height: `${Math.max((day.value / maxChartValue) * 80, 2)}%`,
                                                minHeight: day.value > 0 ? '8px' : '4px',
                                                opacity: day.value > 0 ? 1 : 0.2
                                            }}
                                        />
                                        <span className="text-sm text-mute font-bold">{day.label}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <HeatMap />
                    </div>
                ) : (
                    <div className="space-y-4 max-w-3xl mx-auto">
                        {/* Sessions List */}
                        {filteredSessions.length === 0 ? (
                            <div className="text-center py-16 text-mute">
                                <Mascot className="w-20 h-20 mb-4" />
                                <p className="font-bold">Nothing here yet</p>
                                <p className="text-sm">Start a task and it shows up here.</p>
                            </div>
                        ) : (
                            <div className="stagger space-y-2">
                                {filteredSessions.slice().reverse().map(session => {
                                    const list = lists.find(l => l.id === session.listId);
                                    const startDate = new Date(session.startedAt);

                                    const endDate = new Date(session.endedAt);

                                    return (
                                        <div
                                            key={session.id}
                                            title={`${startDate.toLocaleTimeString()} to ${endDate.toLocaleTimeString()}`}
                                            className="bg-white border-2 border-line rounded-xl p-4 flex items-center gap-4"
                                        >
                                            {/* Task Info */}
                                            <div className="flex-1 min-w-0">
                                                <div className="font-bold truncate">{session.taskTitle}</div>
                                                {list && (
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <ListBadge list={list} small />
                                                        <span className="text-sm text-mute">{list.name}</span>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Date */}
                                            <div className="text-sm text-mute">
                                                {startDate.toLocaleDateString('en-US', { day: '2-digit', month: 'short' })}
                                            </div>

                                            {/* Duration */}
                                            <div className="text-sm font-bold text-tomato min-w-[60px] text-right">
                                                {formatTime(session.focusTime)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

// Stat Card Component
function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) {
    const colorClasses: Record<string, string> = { ink: 'border-t-ink', leaf: 'border-t-leaf', tomato: 'border-t-tomato', sun: 'border-t-sun' };

    return (
        <div className={`panel !border-t-8 p-5 ${colorClasses[color]}`}>
            <div className="flex items-center gap-2 mb-3">
                {icon}
                <span className="text-sm font-bold text-mute">{label}</span>
            </div>
            <div className="text-4xl font-bold">{value}</div>
        </div>
    );
}
