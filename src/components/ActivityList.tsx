import { useMemo, useState } from 'react';
import {
  Calendar,
  Copy,
  Download,
  Edit3,
  Filter,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Activity, Category } from '../types';
import {
  activityOverlapsRange,
  type DatePresetKey,
  formatDateIT,
  formatDurationIT,
  getActivityHoursInRange,
  getDatesInRange,
  getPresetRange,
} from '../utils/dateUtils';
import { CategoryIcon } from '../utils/icons';
import { exportActivitiesToCSV } from '../utils/exportUtils';
import { DatePickerDropdown } from './DatePickerDropdown';

interface ActivityListProps {
  activities: Activity[];
  categories: Category[];
  onEdit: (activity: Activity) => void;
  onDelete: (id: string) => Promise<void>;
  onBulkDelete: (ids: string[]) => Promise<void>;
  onDuplicateToday: (activity: Activity) => Promise<void>;
}

type SortKey = 'date_desc' | 'date_asc' | 'duration_desc' | 'category';

export function ActivityList({
  activities,
  categories,
  onEdit,
  onDelete,
  onBulkDelete,
  onDuplicateToday,
}: ActivityListProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [datePreset, setDatePreset] = useState<DatePresetKey>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('date_desc');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const result = activities.filter((act) => {
      if (categoryFilter !== 'all' && act.categoryId !== categoryFilter) return false;
      if (
        (effectiveRange.start || effectiveRange.end) &&
        !activityOverlapsRange(act, effectiveRange.start, effectiveRange.end)
      ) {
        return false;
      }
      if (q) {
        const catName = catMap.get(act.categoryId)?.name.toLowerCase() || '';
        const match =
          act.description.toLowerCase().includes(q) ||
          (act.notes && act.notes.toLowerCase().includes(q)) ||
          catName.includes(q);
        if (!match) return false;
      }
      return true;
    });

    result.sort((a, b) => {
      if (sortBy === 'date_desc') {
        return b.startDate.localeCompare(a.startDate) || b.createdAt.localeCompare(a.createdAt);
      }
      if (sortBy === 'date_asc') {
        return a.startDate.localeCompare(b.startDate) || a.createdAt.localeCompare(b.createdAt);
      }
      if (sortBy === 'duration_desc') {
        return b.durationHours - a.durationHours;
      }
      const nameA = catMap.get(a.categoryId)?.name || '';
      const nameB = catMap.get(b.categoryId)?.name || '';
      return nameA.localeCompare(nameB);
    });

    return result;
  }, [activities, categoryFilter, effectiveRange, search, sortBy, catMap]);

  const totalFilteredHours = useMemo(() => {
    return filtered.reduce(
      (sum, act) => sum + getActivityHoursInRange(act, effectiveRange.start, effectiveRange.end),
      0
    );
  }, [filtered, effectiveRange]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((a) => a.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    await onBulkDelete(Array.from(selectedIds));
    setSelectedIds(new Set());
  };

  const hasActiveFilters =
    search.trim() !== '' || categoryFilter !== 'all' || datePreset !== 'all';

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setDatePreset('all');
    setCustomStart('');
    setCustomEnd('');
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca per descrizione, ticket o categoria..."
              className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="pl-8 pr-7 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-700 dark:text-slate-200 focus:border-indigo-500 focus:outline-none cursor-pointer"
              >
                <option value="all">Tutte le categorie</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-700 dark:text-slate-200 focus:border-indigo-500 focus:outline-none cursor-pointer"
            >
              <option value="date_desc">Più recenti</option>
              <option value="date_asc">Meno recenti</option>
              <option value="duration_desc">Durata maggiore</option>
              <option value="category">Per categoria</option>
            </select>
          </div>
        </div>

        {/* Date Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'Tutte le date'],
                ['today', 'Oggi'],
                ['this_week', 'Questa settimana'],
                ['this_month', 'Questo mese'],
                ['custom', 'Intervallo...'],
              ] as [DatePresetKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDatePreset(key)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  datePreset === key
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 underline cursor-pointer"
              >
                Azzera filtri
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
              <strong className="text-slate-800 dark:text-slate-100">{filtered.length}</strong>{' '}
              {filtered.length === 1 ? 'attività' : 'attività'} ·{' '}
              <strong className="text-indigo-600 dark:text-indigo-400">
                {formatDurationIT(totalFilteredHours)}
              </strong>
            </span>
            {filtered.length > 0 && (
              <button
                type="button"
                onClick={() => exportActivitiesToCSV(filtered, categories)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="Esporta elenco filtrato in CSV"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
            )}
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

      {/* Bulk Action Bar */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between px-2">
          <label className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={selectedIds.size === filtered.length && filtered.length > 0}
              onChange={toggleSelectAll}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Seleziona tutte ({filtered.length})
          </label>

          {selectedIds.size > 0 && (
            <button
              type="button"
              onClick={handleBulkDelete}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/60 dark:hover:bg-red-900/60 text-red-600 dark:text-red-300 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Elimina selezionate ({selectedIds.size})
            </button>
          )}
        </div>
      )}

      {/* Activities List */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Nessuna attività trovata
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {hasActiveFilters
              ? 'Prova a modificare i filtri di ricerca o l’intervallo di date.'
              : 'Usa il modulo a sinistra per registrare la tua prima attività IT della giornata.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((act) => {
            const cat = catMap.get(act.categoryId);
            const isMultiDay = act.startDate !== act.endDate;
            const daysCount = isMultiDay
              ? getDatesInRange(act.startDate, act.endDate, Boolean(act.excludeWeekends)).length
              : 1;
            const isSelected = selectedIds.has(act.id);

            return (
              <div
                key={act.id}
                className={`group relative bg-white dark:bg-slate-900 rounded-2xl border transition-all p-3.5 sm:p-4 shadow-xs hover:shadow-md ${
                  isSelected
                    ? 'border-indigo-400 ring-2 ring-indigo-500/15'
                    : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(act.id)}
                    className="mt-1.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />

                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white shadow-xs mt-0.5"
                    style={{ backgroundColor: cat?.color || '#64748b' }}
                  >
                    <CategoryIcon name={cat?.icon || 'wrench'} className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold"
                          style={{
                            backgroundColor: `${cat?.color || '#64748b'}18`,
                            color: cat?.color || '#64748b',
                          }}
                        >
                          {cat?.name || 'Categoria rimossa'}
                        </span>

                        <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                          <Calendar className="w-3 h-3" />
                          {isMultiDay ? (
                            <>
                              {formatDateIT(act.startDate)} → {formatDateIT(act.endDate)}
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-medium">
                                {daysCount} gg
                              </span>
                            </>
                          ) : (
                            formatDateIT(act.startDate)
                          )}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold font-mono-num">
                          {formatDurationIT(act.durationHours)}
                        </span>
                      </div>
                    </div>

                    <p className="mt-1.5 text-sm font-medium text-slate-800 dark:text-slate-100 leading-snug">
                      {act.description}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        {act.notes && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300">
                            {act.notes}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => onDuplicateToday(act)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          title="Duplica questa attività con la data di oggi"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span className="hidden md:inline">Duplica oggi</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(act)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 cursor-pointer"
                          title="Modifica attività"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Modifica</span>
                        </button>

                        {confirmDeleteId === act.id ? (
                          <div className="inline-flex items-center gap-1 bg-red-50 dark:bg-red-950/60 px-2 py-0.5 rounded-lg border border-red-200 dark:border-red-800">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDelete(act.id);
                                setConfirmDeleteId(null);
                              }}
                              className="text-xs font-semibold text-red-600 dark:text-red-300 hover:underline cursor-pointer"
                            >
                              Conferma
                            </button>
                            <span className="text-slate-300">|</span>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(act.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 cursor-pointer"
                            title="Elimina attività"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Elimina</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
