import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { useTaskStore } from '../../store/useTaskStore';
import { useEffect, useMemo, useRef, useState } from 'react';

export function HeatMap() {
    const dailyFocusHistory = useTaskStore((state) => state.dailyFocusHistory);
    const visits = useTaskStore((state) => state.visits);
    const [viewMode, setViewMode] = useState<'year' | 'month'>('year');
    const [currentDate, setCurrentDate] = useState(new Date());
    // The newest weeks are on the right: show them first when the chart is wider than its card.
    const scroller = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const box = scroller.current;
        if (box) box.scrollLeft = currentDate.getFullYear() === new Date().getFullYear() ? box.scrollWidth : 0;
    }, [viewMode, currentDate]);

    // Generate data
    const {
        weeks,
        months,
        viewLabel
    } = useMemo(() => {
        let startDate: Date;
        let endDate: Date;
        let label = '';

        if (viewMode === 'year') {
            const currentYear = currentDate.getFullYear();
            // Always show full year Jan 1 - Dec 31
            startDate = new Date(currentYear, 0, 1);
            endDate = new Date(currentYear, 11, 31);
            label = `${currentYear}`;
        } else {
            // Month view: 1st to last day of month
            const year = currentDate.getFullYear();
            const month = currentDate.getMonth();
            startDate = new Date(year, month, 1);
            endDate = new Date(year, month + 1, 0);

            label = startDate.toLocaleString('default', { month: 'long', year: 'numeric' });
        }

        const data: { date: string; value: number; intensity: number; month: number }[] = [];
        let totalMinutes = 0;
        let activeDays = 0;

        const formatDate = (date: Date) => {
            const y = date.getFullYear();
            const m = String(date.getMonth() + 1).padStart(2, '0');
            const d = String(date.getDate()).padStart(2, '0');
            return `${y}-${m}-${d}`;
        };

        const iterDate = new Date(startDate);
        let safetyCount = 0;
        while (iterDate <= endDate && safetyCount < 366) {
            const dateStr = formatDate(iterDate);
            // Use dateStr directly to query history
            const minutes = Math.round((dailyFocusHistory[dateStr] || 0) / 60);

            if (minutes > 0) {
                totalMinutes += minutes;
                activeDays++;
            }

            let intensity = 0;
            if (minutes > 0) intensity = 1;
            if (minutes >= 30) intensity = 2;
            if (minutes >= 60) intensity = 3;
            if (minutes >= 120) intensity = 4;

            data.push({
                date: dateStr,
                value: minutes,
                intensity,
                month: iterDate.getMonth()
            });

            iterDate.setDate(iterDate.getDate() + 1);
            safetyCount++;
        }

        // Group into weeks
        const weeks: { date: string; value: number; intensity: number; month: number }[][] = [];
        let currentWeek: { date: string; value: number; intensity: number; month: number }[] = [];

        // Pad first week
        const firstDayOfWeek = startDate.getDay(); // 0 = Sunday
        for (let i = 0; i < firstDayOfWeek; i++) {
            currentWeek.push({ date: '', value: 0, intensity: -1, month: -1 });
        }

        data.forEach((day) => {
            currentWeek.push(day);
            if (currentWeek.length === 7) {
                weeks.push(currentWeek);
                currentWeek = [];
            }
        });

        if (currentWeek.length > 0) {
            while (currentWeek.length < 7) {
                currentWeek.push({ date: '', value: 0, intensity: -1, month: -1 });
            }
            weeks.push(currentWeek);
        }

        // Generate Labels for year view
        const monthLabels: { name: string; index: number }[] = [];
        if (viewMode === 'year') {
            let lastMonth = -1;
            weeks.forEach((week, index) => {
                const validDays = week.filter(d => d.month !== -1);
                if (validDays.length === 0) return;
                const m = validDays[0].month;
                if (m !== lastMonth) {
                    const d = new Date(currentDate.getFullYear(), m, 1);
                    monthLabels.push({
                        name: d.toLocaleString('default', { month: 'short' }),
                        index
                    });
                    lastMonth = m;
                }
            });
        }

        return { weeks, months: monthLabels, totalMinutes, activeDays, viewLabel: label };
    }, [dailyFocusHistory, viewMode, currentDate]);

    // Navigation handlers
    const handlePrev = () => {
        const newDate = new Date(currentDate);
        if (viewMode === 'year') {
            newDate.setFullYear(newDate.getFullYear() - 1);
        } else {
            newDate.setMonth(newDate.getMonth() - 1);
        }
        setCurrentDate(newDate);
    };

    const handleNext = () => {
        const newDate = new Date(currentDate);
        if (viewMode === 'year') {
            newDate.setFullYear(newDate.getFullYear() + 1);
        } else {
            newDate.setMonth(newDate.getMonth() + 1);
        }
        setCurrentDate(newDate);
    };

    // White to deep green: more minutes, darker square.
    const getColor = (intensity: number) =>
        ['bg-ground', 'bg-emerald-200', 'bg-emerald-400', 'bg-emerald-600', 'bg-emerald-800'][intensity] ?? 'opacity-0';

    const getWeekGap = (index: number) => {
        if (viewMode === 'month') return false;
        if (index === 0) return false;
        const prev = weeks[index - 1].find(d => d.month !== -1)?.month;
        const curr = weeks[index].find(d => d.month !== -1)?.month;
        return prev !== undefined && curr !== undefined && prev !== curr;
    };



    return (
        <div className="panel p-6 relative overflow-hidden flex flex-col">

            {/* Header */}
            <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between mb-6 gap-4">
                <div className="flex flex-col gap-1 w-full sm:w-auto">
                    <h3 className="font-bold text-lg flex items-center gap-2">
                        <Calendar className="w-5 h-5" />
                        Your work days
                    </h3>
                    <p className="text-sm text-mute">Greener means more work. A red edge means you opened the app.</p>

                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                    {/* View Toggle */}
                    <div className="flex bg-ground rounded-lg p-1">
                        <button
                            onClick={() => setViewMode('year')}
                            className={`px-3 py-1 text-sm rounded-md transition-all ${viewMode === 'year' ? 'bg-ink text-white' : 'text-mute hover:text-ink'
                                }`}
                        >
                            Year
                        </button>
                        <button
                            onClick={() => setViewMode('month')}
                            className={`px-3 py-1 text-sm rounded-md transition-all ${viewMode === 'month' ? 'bg-ink text-white' : 'text-mute hover:text-ink'
                                }`}
                        >
                            Month
                        </button>
                    </div>

                    {/* Date Navigation */}
                    <div className="flex items-center gap-1 bg-ground rounded-lg px-1 py-1">
                        <button onClick={handlePrev} aria-label="Earlier" className="p-2 hover:bg-white rounded text-ink">
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-sm font-medium min-w-[80px] text-center">
                            {viewLabel}
                        </span>
                        <button onClick={handleNext} aria-label="Later" className="p-2 hover:bg-white rounded text-ink">
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Grid Container */}
            <div ref={scroller} className="relative z-10 w-full overflow-x-auto pb-2">
                <div className={`${viewMode === 'year' ? 'min-w-max' : 'w-full'}`}>
                    {/* Header Labels */}
                    {viewMode === 'year' && (
                        <div className="flex mb-2 text-sm text-mute h-4 relative">
                            {months.map((month, i) => (
                                <div key={i} className="absolute" style={{ left: `${month.index * 14 + i * 8}px` }}>
                                    {month.name}
                                </div>
                            ))}
                        </div>
                    )}

                    {viewMode === 'month' && (
                        <div className="grid grid-cols-7 gap-1 mb-2 w-full">
                            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                                <div key={d} className="text-center text-sm text-mute font-medium py-1">{d}</div>
                            ))}
                        </div>
                    )}

                    {/* Grid */}
                    {viewMode === 'year' ? (
                        <div className="flex" style={{ height: '100px' }}>
                            {weeks.map((week, wIndex) => {
                                const isNewMonth = getWeekGap(wIndex);
                                return (
                                    <div key={wIndex} className={`flex flex-col gap-1 ${isNewMonth ? 'ml-3' : 'ml-1'}`}>
                                        {week.map((day, dIndex) => (
                                            <div
                                                key={`${wIndex}-${dIndex}`}
                                                style={{ animationDelay: `${wIndex * 12 + dIndex * 20}ms` }}
                                                className={`cell w-2.5 h-2.5 rounded-sm group relative ${getColor(day.intensity)} ${day.intensity === 0 && visits[day.date] ? 'border-2 border-tomato' : ''}`}
                                                title={day.date ? `${day.date}: ${day.value} min` : undefined}
                                            >
                                            </div>
                                        ))}
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        // Month View: Compact Grid
                        <div className="flex flex-col gap-1 w-full">
                            {weeks.map((week, wIndex) => (
                                <div key={wIndex} className="grid grid-cols-7 gap-1 w-full">
                                    {week.map((day, dIndex) => (
                                        <div
                                            key={`${wIndex}-${dIndex}`}
                                            title={day.date ? `${day.date}: ${day.value} min` : undefined}
                                            className={`cell ${day.intensity === 0 && visits[day.date] ? '!border-tomato ' : ''}h-8 w-full rounded-md flex items-center justify-center text-sm transition-all duration-300 group relative border ${day.intensity === -1 ? 'border-transparent text-transparent' :
                                                day.intensity <= 2 ? `border-transparent ${getColor(day.intensity)}` :
                                                    `border-transparent text-white font-bold ${getColor(day.intensity)}`
                                                }`}
                                        >
                                            <span className="relative z-10">{day.date ? day.date.split('-')[2].replace(/^0/, '') : ''}</span>

                                            {day.date && day.value > 0 && (
                                                <div className="absolute opacity-0 group-hover:opacity-100 bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-ink text-white text-sm rounded-lg whitespace-nowrap z-50 pointer-events-none shadow-xl">
                                                    <span className="font-bold">{day.value} mins</span>
                                                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-ink"></div>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
