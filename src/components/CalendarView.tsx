import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Edit3, Plus, Trash2 } from 'lucide-react';
import type { Activity, Category } from '../types';
import {
  formatDateLongIT,
  formatDurationIT,
  formatLocalISO,
  getActivityDailyBreakdown,
  getTodayISO,
} from '../utils/dateUtils';
import { CategoryIcon } from '../utils/icons';

interface CalendarViewProps {
  activities: Activity[];
  categories: Category[];
  dailyTargetHours: number;
  onLogForDate: (date: string) => void;
  onEditActivity: (activity: Activity) => void;
  onDeleteActivity: (id: string) => Promise<void>;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

export function CalendarView({
  activities,
  categories,
  dailyTargetHours,
  onLogForDate,
  onEditActivity,
  onDeleteActivity,
}: CalendarViewProps) {
  const today = getTodayISO();
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(today);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // Precompute hours & activities per day
  const dayDataMap = useMemo(() => {
    const map = new Map<
      string,
      { totalHours: number; items: { activity: Activity; allocatedHours: number }[] }
    >();
    for (const act of activities) {
      const slices = getActivityDailyBreakdown(act);
      for (const s of slices) {
        const current = map.get(s.date) || { totalHours: 0, items: [] };
        current.totalHours += s.hours;
        current.items.push({ activity: act, allocatedHours: s.hours });
        map.set(s.date, current);
      }
    }
    return map;
  }, [activities]);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // Monday = 0 ... Sunday = 6
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
    const cells: { iso: string; day: number; inMonth: boolean }[] = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      cells.push({ iso: formatLocalISO(d), day: d.getDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ iso: formatLocalISO(d), day, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - startOffset - daysInMonth + 1;
      const d = new Date(year, month + 1, nextDay);
      cells.push({ iso: formatLocalISO(d), day: d.getDate(), inMonth: false });
    }
    return cells;
  }, [viewMonth]);

  const monthLabel = useMemo(() => {
    const str = new Intl.DateTimeFormat('it-IT', {
      month: 'long',
      year: 'numeric',
    }).format(viewMonth);
    return str.charAt(0).toUpperCase() + str.slice(1);
  }, [viewMonth]);

  const selectedDayInfo = dayDataMap.get(selectedDate) || { totalHours: 0, items: [] };

  const prevMonth = () =>
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  const nextMonth = () =>
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  const goToday = () => {
    const now = new Date();
    setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(today);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Month Grid */}
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">{monthLabel}</h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goToday}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Oggi
            </button>
            <button
              type="button"
              onClick={prevMonth}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 mb-1.5">
          {WEEKDAYS.map((w) => (
            <div
              key={w}
              className="text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400 py-1"
            >
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell) => {
            const info = dayDataMap.get(cell.iso);
            const isSelected = cell.iso === selectedDate;
            const isToday = cell.iso === today;
            const hours = info?.totalHours || 0;
            const pct = dailyTargetHours > 0 ? Math.min(1, hours / dailyTargetHours) : 0;

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setSelectedDate(cell.iso)}
                className={`min-h-[76px] sm:min-h-[88px] rounded-xl border p-1.5 sm:p-2 flex flex-col justify-between text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/40 dark:bg-indigo-950/30'
                    : 'border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                } ${!cell.inMonth ? 'opacity-40 bg-slate-50/50 dark:bg-slate-900/30' : 'bg-white dark:bg-slate-900'}`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold font-mono-num ${
                      isToday
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {hours > 0 && (
                    <span className="text-[10px] font-bold font-mono-num px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                      {formatDurationIT(hours)}
                    </span>
                  )}
                </div>

                {info && info.items.length > 0 && (
                  <div className="space-y-1 w-full mt-1">
                    <div className="flex flex-wrap gap-1">
                      {info.items.slice(0, 4).map((item, idx) => {
                        const c = catMap.get(item.activity.categoryId);
                        return (
                          <span
                            key={`${item.activity.id}-${idx}`}
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: c?.color || '#64748b' }}
                            title={item.activity.description}
                          />
                        );
                      })}
                      {info.items.length > 4 && (
                        <span className="text-[9px] text-slate-400">+{info.items.length - 4}</span>
                      )}
                    </div>
                    <div className="w-full h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-500"
                        style={{ width: `${pct * 100}%` }}
                      />
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Panel */}
      <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Dettaglio Giorno
            </p>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              {formatDateLongIT(selectedDate)}
            </h4>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold font-mono-num">
            {formatDurationIT(selectedDayInfo.totalHours)}
          </span>
        </div>

        <div className="flex-1 py-4 space-y-2.5 overflow-y-auto max-h-[420px]">
          {selectedDayInfo.items.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-xs text-slate-400">Nessuna attività registrata per questa data.</p>
            </div>
          ) : (
            selectedDayInfo.items.map(({ activity, allocatedHours }) => {
              const c = catMap.get(activity.categoryId);
              return (
                <div
                  key={activity.id}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor: `${c?.color || '#64748b'}18`,
                        color: c?.color || '#64748b',
                      }}
                    >
                      <CategoryIcon name={c?.icon || 'wrench'} className="w-3 h-3" />
                      {c?.name || 'Altro'}
                    </span>
                    <span className="text-xs font-bold font-mono-num text-slate-700 dark:text-slate-200">
                      {formatDurationIT(allocatedHours)}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-100">
                    {activity.description}
                  </p>
                  <div className="flex items-center justify-end gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() => onEditActivity(activity)}
                      className="p-1 rounded text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 cursor-pointer"
                      title="Modifica"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteActivity(activity.id)}
                      className="p-1 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60 cursor-pointer"
                      title="Elimina"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={() => onLogForDate(selectedDate)}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold py-2.5 px-4 shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Registra attività per questo giorno
        </button>
      </div>
    </div>
  );
}
