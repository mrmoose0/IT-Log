import { useMemo, useState } from 'react';
import {
  Activity as ActivityIcon,
  Award,
  BarChart3,
  Calendar,
  Clock,
  Download,
  PieChart,
  TrendingUp,
} from 'lucide-react';
import type { Activity, Category } from '../types';
import {
  activityOverlapsRange,
  type DatePresetKey,
  formatDateIT,
  formatDateShortIT,
  formatDurationIT,
  getActivityDailyBreakdown,
  getActivityHoursInRange,
  getPresetRange,
} from '../utils/dateUtils';
import { CategoryIcon } from '../utils/icons';
import { exportActivitiesToCSV } from '../utils/exportUtils';
import { DatePickerDropdown } from './DatePickerDropdown';

interface ReportsViewProps {
  activities: Activity[];
  categories: Category[];
}

export function ReportsView({ activities, categories }: ReportsViewProps) {
  const [datePreset, setDatePreset] = useState<DatePresetKey>('this_month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [chartMetric, setChartMetric] = useState<'hours' | 'count'>('hours');
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);
  const [hoveredDayKey, setHoveredDayKey] = useState<string | null>(null);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const effectiveRange = useMemo(() => {
    if (datePreset === 'custom') {
      return {
        start: customStart || undefined,
        end: customEnd || undefined,
      };
    }
    const preset = getPresetRange(datePreset);
    return preset ? { start: preset.start, end: preset.end } : { start: undefined, end: undefined };
  }, [datePreset, customStart, customEnd]);

  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      if (categoryFilter !== 'all' && act.categoryId !== categoryFilter) return false;
      if (
        (effectiveRange.start || effectiveRange.end) &&
        !activityOverlapsRange(act, effectiveRange.start, effectiveRange.end)
      ) {
        return false;
      }
      return true;
    });
  }, [activities, categoryFilter, effectiveRange]);

  const categoryStats = useMemo(() => {
    const map = new Map<
      string,
      { categoryId: string; hours: number; count: number }
    >();

    for (const act of filteredActivities) {
      const hours = getActivityHoursInRange(act, effectiveRange.start, effectiveRange.end);
      const existing = map.get(act.categoryId) || {
        categoryId: act.categoryId,
        hours: 0,
        count: 0,
      };
      existing.hours += hours;
      existing.count += 1;
      map.set(act.categoryId, existing);
    }

    const totalHours = Array.from(map.values()).reduce((s, r) => s + r.hours, 0);
    const totalCount = Array.from(map.values()).reduce((s, r) => s + r.count, 0);

    return Array.from(map.values())
      .map((item) => {
        const cat = catMap.get(item.categoryId);
        return {
          ...item,
          name: cat?.name || 'Altro',
          color: cat?.color || '#64748b',
          icon: cat?.icon || 'wrench',
          hoursShare: totalHours > 0 ? (item.hours / totalHours) * 100 : 0,
          countShare: totalCount > 0 ? (item.count / totalCount) * 100 : 0,
          avgHours: item.count > 0 ? item.hours / item.count : 0,
        };
      })
      .sort((a, b) => (chartMetric === 'hours' ? b.hours - a.hours : b.count - a.count));
  }, [filteredActivities, effectiveRange, catMap, chartMetric]);

  const dailyBreakdown = useMemo(() => {
    const dayMap = new Map<
      string,
      {
        date: string;
        totalHours: number;
        count: number;
        byCategory: Record<string, number>;
      }
    >();

    for (const act of filteredActivities) {
      const slices = getActivityDailyBreakdown(act, effectiveRange.start, effectiveRange.end);
      for (const slice of slices) {
        const entry = dayMap.get(slice.date) || {
          date: slice.date,
          totalHours: 0,
          count: 0,
          byCategory: {},
        };
        entry.totalHours += slice.hours;
        entry.count += 1;
        entry.byCategory[act.categoryId] = (entry.byCategory[act.categoryId] || 0) + slice.hours;
        dayMap.set(slice.date, entry);
      }
    }

    return Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredActivities, effectiveRange]);

  const totalHours = useMemo(
    () => categoryStats.reduce((s, c) => s + c.hours, 0),
    [categoryStats]
  );
  const totalCount = filteredActivities.length;
  const activeDaysCount = dailyBreakdown.length;
  const avgHoursPerDay = activeDaysCount > 0 ? totalHours / activeDaysCount : 0;
  const topCategory = categoryStats[0] || null;

  // Donut Chart geometry
  const donutSegments = useMemo(() => {
    const totalValue = categoryStats.reduce(
      (s, c) => s + (chartMetric === 'hours' ? c.hours : c.count),
      0
    );
    if (totalValue === 0) return [];
    const radius = 66;
    const circumference = 2 * Math.PI * radius;
    let cumulativeOffset = 0;

    return categoryStats.map((cat) => {
      const value = chartMetric === 'hours' ? cat.hours : cat.count;
      const fraction = value / totalValue;
      const strokeLength = fraction * circumference;
      const segment = {
        ...cat,
        value,
        fraction,
        circumference,
        strokeLength,
        dashOffset: -cumulativeOffset,
      };
      cumulativeOffset += strokeLength;
      return segment;
    });
  }, [categoryStats, chartMetric]);

  const hoveredSegment = useMemo(
    () => donutSegments.find((s) => s.categoryId === hoveredCatId) || null,
    [donutSegments, hoveredCatId]
  );

  // Bar Chart data (cap visible columns nicely; group by month if > 45 days)
  const barSeries = useMemo(() => {
    if (dailyBreakdown.length <= 35) {
      return dailyBreakdown.map((d) => ({
        key: d.date,
        label: formatDateShortIT(d.date),
        fullLabel: formatDateIT(d.date),
        total: d.totalHours,
        count: d.count,
        byCategory: d.byCategory,
      }));
    }
    // Group by YYYY-MM
    const monthMap = new Map<
      string,
      { key: string; label: string; fullLabel: string; total: number; count: number; byCategory: Record<string, number> }
    >();
    for (const d of dailyBreakdown) {
      const ym = d.date.slice(0, 7);
      const [y, m] = ym.split('-').map(Number);
      const monthName = new Intl.DateTimeFormat('it-IT', { month: 'short', year: '2-digit' }).format(
        new Date(y, m - 1, 1)
      );
      const existing = monthMap.get(ym) || {
        key: ym,
        label: monthName,
        fullLabel: monthName,
        total: 0,
        count: 0,
        byCategory: {},
      };
      existing.total += d.totalHours;
      existing.count += d.count;
      for (const [cid, h] of Object.entries(d.byCategory)) {
        existing.byCategory[cid] = (existing.byCategory[cid] || 0) + h;
      }
      monthMap.set(ym, existing);
    }
    return Array.from(monthMap.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [dailyBreakdown]);

  const maxBarHours = useMemo(() => {
    const m = Math.max(...barSeries.map((b) => b.total), 0);
    return m > 0 ? Math.ceil(m) : 8;
  }, [barSeries]);

  const hoveredBar = useMemo(
    () => barSeries.find((b) => b.key === hoveredDayKey) || null,
    [barSeries, hoveredDayKey]
  );

  return (
    <div className="space-y-6">
      {/* Report Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['today', 'Oggi'],
                ['this_week', 'Questa settimana'],
                ['last_7', 'Ultimi 7 gg'],
                ['this_month', 'Questo mese'],
                ['last_30', 'Ultimi 30 gg'],
                ['all', 'Tutto'],
                ['custom', 'Intervallo...'],
              ] as [DatePresetKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDatePreset(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  datePreset === key
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">Tutte le categorie</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setChartMetric('hours')}
                className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
                  chartMetric === 'hours'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500'
                }`}
              >
                Ore
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('count')}
                className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
                  chartMetric === 'count'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500'
                }`}
              >
                N° Interventi
              </button>
            </div>

            <button
              type="button"
              onClick={() => exportActivitiesToCSV(filteredActivities, categories)}
              disabled={filteredActivities.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Esporta CSV
            </button>
          </div>
        </div>

        {datePreset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-500">Dal:</span>
            <div className="w-44">
              <DatePickerDropdown
                value={customStart}
                rangeStart={customStart}
                rangeEnd={customEnd}
                placeholder="Data inizio"
                allowClear
                compact
                onChange={(val) => {
                  setCustomStart(val);
                  if (val && customEnd && customEnd < val) setCustomEnd(val);
                }}
              />
            </div>
            <span className="text-xs font-medium text-slate-500">Al:</span>
            <div className="w-44">
              <DatePickerDropdown
                value={customEnd}
                minDate={customStart || undefined}
                rangeStart={customStart}
                rangeEnd={customEnd}
                placeholder="Data fine"
                allowClear
                compact
                onChange={(val) => setCustomEnd(val)}
              />
            </div>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Ore Totali
            </span>
            <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono-num">
            {formatDurationIT(totalHours)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            su {activeDaysCount} {activeDaysCount === 1 ? 'giorno attivo' : 'giorni attivi'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Interventi Registrati
            </span>
            <span className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <ActivityIcon className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono-num">
            {totalCount}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {categoryStats.length} {categoryStats.length === 1 ? 'categoria coinvolta' : 'categorie coinvolte'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Media / Giorno
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono-num">
            {formatDurationIT(avgHoursPerDay)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            nei giorni con attività
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Categoria Principale
            </span>
            <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 text-base font-bold text-slate-900 dark:text-white truncate">
            {topCategory ? topCategory.name : '—'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-num">
            {topCategory
              ? `${formatDurationIT(topCategory.hours)} (${topCategory.hoursShare.toFixed(0)}%)`
              : 'Nessun dato'}
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Donut Chart: Distribuzione per Categoria */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <PieChart className="w-4 h-4 text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Distribuzione per Categoria
              </h3>
            </div>
            <span className="text-xs text-slate-400">
              {chartMetric === 'hours' ? 'In ore' : 'Per n° interventi'}
            </span>
          </div>

          {donutSegments.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-xs text-slate-400">
              Nessun dato nel periodo selezionato
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-6 my-auto">
              <div className="relative w-48 h-48 shrink-0">
                <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
                  <circle
                    cx="90"
                    cy="90"
                    r="66"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="22"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  {donutSegments.map((seg) => {
                    const isHovered = hoveredCatId === seg.categoryId;
                    return (
                      <circle
                        key={seg.categoryId}
                        cx="90"
                        cy="90"
                        r="66"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isHovered ? 26 : 22}
                        strokeDasharray={`${seg.strokeLength} ${seg.circumference}`}
                        strokeDashoffset={seg.dashOffset}
                        className="transition-all duration-200 cursor-pointer"
                        opacity={hoveredCatId && !isHovered ? 0.35 : 1}
                        onMouseEnter={() => setHoveredCatId(seg.categoryId)}
                        onMouseLeave={() => setHoveredCatId(null)}
                      />
                    );
                  })}
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-5">
                  {hoveredSegment ? (
                    <>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[100px]">
                        {hoveredSegment.name}
                      </span>
                      <span className="text-lg font-bold text-slate-900 dark:text-white font-mono-num">
                        {chartMetric === 'hours'
                          ? formatDurationIT(hoveredSegment.hours)
                          : `${hoveredSegment.count}`}
                      </span>
                      <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 font-mono-num">
                        {(hoveredSegment.fraction * 100).toFixed(1)}%
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-[11px] font-medium text-slate-400">Totale</span>
                      <span className="text-xl font-bold text-slate-900 dark:text-white font-mono-num">
                        {chartMetric === 'hours' ? formatDurationIT(totalHours) : totalCount}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {chartMetric === 'hours' ? `${totalCount} interventi` : 'interventi'}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex-1 w-full space-y-2 max-h-56 overflow-y-auto pr-1">
                {donutSegments.map((seg) => (
                  <div
                    key={seg.categoryId}
                    onMouseEnter={() => setHoveredCatId(seg.categoryId)}
                    onMouseLeave={() => setHoveredCatId(null)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer ${
                      hoveredCatId === seg.categoryId
                        ? 'bg-slate-100 dark:bg-slate-800'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                        {seg.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono-num text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {chartMetric === 'hours' ? formatDurationIT(seg.hours) : seg.count}
                      </span>
                      <span className="text-slate-400 w-10 text-right">
                        {(seg.fraction * 100).toFixed(0)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Stacked Bar Chart: Andamento Temporale */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Andamento Temporale Interventi
              </h3>
            </div>
            {hoveredBar ? (
              <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 font-mono-num">
                {hoveredBar.fullLabel}: {formatDurationIT(hoveredBar.total)} ({hoveredBar.count} interv.)
              </span>
            ) : (
              <span className="text-xs text-slate-400">
                Passa il mouse sulle barre per i dettagli
              </span>
            )}
          </div>

          {barSeries.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-xs text-slate-400">
              Nessun dato temporale nel periodo selezionato
            </div>
          ) : (
            <div className="relative flex-1 flex flex-col justify-end pt-4">
              {/* Y-Axis grid lines + Bars */}
              <div className="relative h-56 flex items-end gap-1.5 sm:gap-2 pl-9 pb-6 border-b border-slate-200 dark:border-slate-800">
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const val = Math.round(maxBarHours * ratio * 10) / 10;
                  return (
                    <div
                      key={ratio}
                      className="absolute left-0 right-0 border-t border-dashed border-slate-100 dark:border-slate-800/80 pointer-events-none flex items-center"
                      style={{ bottom: `calc(${ratio * 100}% + 24px - ${ratio * 24}px)` }}
                    >
                      <span className="text-[10px] text-slate-400 font-mono-num -mt-4 w-7 text-right pr-1">
                        {val}h
                      </span>
                    </div>
                  );
                })}

                {barSeries.map((bar) => {
                  const heightPct = Math.min(100, (bar.total / maxBarHours) * 100);
                  const catSegments = Object.entries(bar.byCategory).sort((a, b) => b[1] - a[1]);
                  const isHovered = hoveredDayKey === bar.key;

                  return (
                    <div
                      key={bar.key}
                      onMouseEnter={() => setHoveredDayKey(bar.key)}
                      onMouseLeave={() => setHoveredDayKey(null)}
                      className="relative flex-1 h-full flex flex-col justify-end items-center group cursor-pointer min-w-[14px]"
                    >
                      {/* Tooltip */}
                      {isHovered && (
                        <div className="absolute bottom-full mb-2 z-20 w-48 rounded-xl bg-slate-900 dark:bg-slate-800 text-white p-2.5 shadow-lg text-[11px] pointer-events-none">
                          <div className="font-semibold border-b border-slate-700 pb-1 mb-1 flex justify-between">
                            <span>{bar.fullLabel}</span>
                            <span className="font-mono-num">{formatDurationIT(bar.total)}</span>
                          </div>
                          <div className="space-y-1">
                            {catSegments.map(([cid, hrs]) => {
                              const c = catMap.get(cid);
                              return (
                                <div key={cid} className="flex items-center justify-between gap-1">
                                  <span className="flex items-center gap-1.5 truncate">
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: c?.color || '#64748b' }}
                                    />
                                    <span className="truncate">{c?.name || 'Altro'}</span>
                                  </span>
                                  <span className="font-mono-num shrink-0">
                                    {formatDurationIT(hrs)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Stacked Bar */}
                      <div
                        className={`w-full max-w-[34px] rounded-t-lg overflow-hidden flex flex-col-reverse transition-all ${
                          isHovered ? 'ring-2 ring-indigo-400 brightness-105' : ''
                        }`}
                        style={{ height: `${Math.max(heightPct, 3)}%` }}
                      >
                        {catSegments.map(([cid, hrs]) => {
                          const c = catMap.get(cid);
                          const segPct = bar.total > 0 ? (hrs / bar.total) * 100 : 0;
                          return (
                            <div
                              key={cid}
                              style={{
                                height: `${segPct}%`,
                                backgroundColor: c?.color || '#64748b',
                              }}
                            />
                          );
                        })}
                      </div>

                      {/* X label */}
                      <span className="absolute -bottom-5 text-[10px] text-slate-400 font-mono-num truncate max-w-full">
                        {barSeries.length <= 14 || barSeries.indexOf(bar) % Math.ceil(barSeries.length / 10) === 0
                          ? bar.label
                          : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Category & Date Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Report Table */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <PieChart className="w-4 h-4 text-indigo-500" />
            Report per Categoria
          </h3>

          {categoryStats.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">Nessuna attività nel periodo.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 uppercase tracking-wider text-[11px]">
                    <th className="pb-2.5 font-semibold">Categoria</th>
                    <th className="pb-2.5 font-semibold text-right">Interv.</th>
                    <th className="pb-2.5 font-semibold text-right">Ore</th>
                    <th className="pb-2.5 font-semibold text-right">Media</th>
                    <th className="pb-2.5 font-semibold text-right w-24">Quota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {categoryStats.map((row) => (
                    <tr key={row.categoryId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: row.color }}
                          >
                            <CategoryIcon name={row.icon} className="w-3 h-3" />
                          </span>
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {row.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 text-right font-mono-num text-slate-600 dark:text-slate-300">
                        {row.count}
                      </td>
                      <td className="py-2.5 text-right font-mono-num font-semibold text-slate-900 dark:text-white">
                        {formatDurationIT(row.hours)}
                      </td>
                      <td className="py-2.5 text-right font-mono-num text-slate-500">
                        {formatDurationIT(row.avgHours)}
                      </td>
                      <td className="py-2.5 pl-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <div className="w-12 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${row.hoursShare}%`,
                                backgroundColor: row.color,
                              }}
                            />
                          </div>
                          <span className="font-mono-num text-slate-500 w-8 text-right">
                            {row.hoursShare.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Date Summary Table */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-500" />
            Report per Data
          </h3>

          {dailyBreakdown.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">Nessuna giornata registrata.</p>
          ) : (
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-white dark:bg-slate-900">
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 uppercase tracking-wider text-[11px]">
                    <th className="pb-2.5 font-semibold">Data</th>
                    <th className="pb-2.5 font-semibold">Categorie</th>
                    <th className="pb-2.5 font-semibold text-right">Interv.</th>
                    <th className="pb-2.5 font-semibold text-right">Totale Ore</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {[...dailyBreakdown].reverse().map((day) => (
                    <tr key={day.date} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-2 font-medium text-slate-800 dark:text-slate-100 font-mono-num whitespace-nowrap">
                        {formatDateIT(day.date)}
                      </td>
                      <td className="py-2.5 pr-2">
                        <div className="flex flex-wrap gap-1">
                          {Object.keys(day.byCategory).map((cid) => {
                            const c = catMap.get(cid);
                            return (
                              <span
                                key={cid}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium"
                                style={{
                                  backgroundColor: `${c?.color || '#64748b'}18`,
                                  color: c?.color || '#64748b',
                                }}
                              >
                                {c?.name || 'Altro'}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-2.5 text-right font-mono-num text-slate-600 dark:text-slate-300">
                        {day.count}
                      </td>
                      <td className="py-2.5 text-right font-mono-num font-semibold text-indigo-600 dark:text-indigo-400">
                        {formatDurationIT(day.totalHours)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
