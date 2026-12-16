import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  addDaysISO,
  formatDateIT,
  formatLocalISO,
  getTodayISO,
  parseLocalDate,
} from '../utils/dateUtils';

interface DatePickerDropdownProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (date: string) => void;
  minDate?: string;
  maxDate?: string;
  rangeStart?: string;
  rangeEnd?: string;
  placeholder?: string;
  allowClear?: boolean;
  compact?: boolean;
  align?: 'left' | 'right';
}

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

export function DatePickerDropdown({
  value,
  onChange,
  minDate,
  maxDate,
  rangeStart,
  rangeEnd,
  placeholder = 'Seleziona data...',
  allowClear = false,
  compact = false,
  align = 'left',
}: DatePickerDropdownProps) {
  const today = getTodayISO();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const base = value ? parseLocalDate(value) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  useEffect(() => {
    if (open) {
      const base = value ? parseLocalDate(value) : new Date();
      setViewMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    }
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const monthLabel = useMemo(() => {
    const label = new Intl.DateTimeFormat('it-IT', {
      month: 'long',
      year: 'numeric',
    }).format(viewMonth);
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, [viewMonth]);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;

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

  const selectDate = (iso: string) => {
    if (minDate && iso < minDate) return;
    if (maxDate && iso > maxDate) return;
    onChange(iso);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative inline-block w-full">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 rounded-lg border transition-all cursor-pointer text-left ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
        } ${
          open
            ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-white dark:bg-slate-900'
            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Calendar className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-indigo-500 shrink-0`} />
          <span
            className={`truncate font-mono-num ${
              value
                ? 'text-slate-900 dark:text-slate-100 font-medium'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {value ? formatDateIT(value) : placeholder}
          </span>
        </span>

        <span className="flex items-center gap-1 shrink-0">
          {allowClear && value && (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600"
              title="Cancella data"
            >
              <X className="w-3 h-3" />
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-150 ${
              open ? 'rotate-180 text-indigo-500' : ''
            }`}
          />
        </span>
      </button>

      {open && (
        <div
          className={`absolute z-50 mt-1.5 w-72 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 space-y-2.5 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {/* Month Navigation */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                setViewMonth((p) => new Date(p.getFullYear(), p.getMonth() - 1, 1))
              }
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              title="Mese precedente"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
              {monthLabel}
            </span>

            <button
              type="button"
              onClick={() =>
                setViewMonth((p) => new Date(p.getFullYear(), p.getMonth() + 1, 1))
              }
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              title="Mese successivo"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAYS.map((w) => (
              <div
                key={w}
                className="text-center text-[10px] font-semibold uppercase text-slate-400 py-0.5"
              >
                {w}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell) => {
              const disabled =
                (minDate ? cell.iso < minDate : false) ||
                (maxDate ? cell.iso > maxDate : false);
              const isSelected = cell.iso === value;
              const isToday = cell.iso === today;
              const inRange =
                Boolean(rangeStart && rangeEnd && rangeStart <= rangeEnd) &&
                cell.iso >= rangeStart! &&
                cell.iso <= rangeEnd!;
              const isRangeEndpoint =
                (rangeStart && cell.iso === rangeStart) || (rangeEnd && cell.iso === rangeEnd);

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={disabled}
                  onClick={() => selectDate(cell.iso)}
                  className={`h-8 w-full rounded-lg text-xs font-mono-num flex items-center justify-center transition-colors ${
                    disabled
                      ? 'opacity-25 cursor-not-allowed text-slate-400'
                      : 'cursor-pointer'
                  } ${
                    isSelected || isRangeEndpoint
                      ? 'bg-indigo-600 text-white font-bold shadow-xs'
                      : inRange
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                      : isToday
                      ? 'ring-1 ring-indigo-500 text-indigo-600 dark:text-indigo-400 font-bold hover:bg-indigo-50 dark:hover:bg-indigo-950/40'
                      : cell.inMonth
                      ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      : 'text-slate-400 dark:text-slate-600 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Quick Actions Footer */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={Boolean(minDate && today < minDate)}
                onClick={() => selectDate(today)}
                className="px-2 py-1 rounded-md text-[11px] font-medium bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 disabled:opacity-40 cursor-pointer"
              >
                Oggi
              </button>
              <button
                type="button"
                disabled={Boolean(minDate && addDaysISO(today, -1) < minDate)}
                onClick={() => selectDate(addDaysISO(today, -1))}
                className="px-2 py-1 rounded-md text-[11px] font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
              >
                Ieri
              </button>
            </div>

            {allowClear && value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="text-[11px] font-medium text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Cancella
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
