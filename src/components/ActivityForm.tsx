import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarRange,
  Check,
  Clock,
  Minus,
  Plus,
  Settings2,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { Activity, ActivityTemplate, Category } from '../types';
import {
  addDaysISO,
  formatDateIT,
  formatDurationIT,
  formatHoursMinutes,
  getDatesInRange,
  getTodayISO,
} from '../utils/dateUtils';
import { CategoryIcon } from '../utils/icons';

interface ActivityFormProps {
  categories: Category[];
  templates: ActivityTemplate[];
  recentDescriptions: string[];
  excludeWeekendsDefault: boolean;
  editingActivity?: Activity | null;
  prefill?: {
    date?: string;
    durationHours?: number;
    categoryId?: string;
    description?: string;
  } | null;
  onSubmit: (
    payload:
      | Omit<Activity, 'id' | 'createdAt' | 'updatedAt'>
      | Omit<Activity, 'id' | 'createdAt' | 'updatedAt'>[]
  ) => Promise<void>;
  onCancelEdit?: () => void;
  onOpenCategories: () => void;
}

const DURATION_PRESETS = [0.5, 1, 1.5, 2, 3, 4, 6, 8];

export function ActivityForm({
  categories,
  templates,
  recentDescriptions,
  excludeWeekendsDefault,
  editingActivity,
  prefill,
  onSubmit,
  onCancelEdit,
  onOpenCategories,
}: ActivityFormProps) {
  const today = getTodayISO();

  const [categoryId, setCategoryId] = useState<string>(categories[0]?.id || '');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [isRange, setIsRange] = useState(false);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [excludeWeekends, setExcludeWeekends] = useState(excludeWeekendsDefault);
  const [rangeMode, setRangeMode] = useState<'single_entry' | 'split_days'>('single_entry');
  const [durationMode, setDurationMode] = useState<'per_day' | 'total'>('per_day');
  const [durationHours, setDurationHours] = useState<number>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (editingActivity) {
      setCategoryId(editingActivity.categoryId);
      setDescription(editingActivity.description);
      setNotes(editingActivity.notes || '');
      const multi = editingActivity.startDate !== editingActivity.endDate;
      setIsRange(multi);
      setStartDate(editingActivity.startDate);
      setEndDate(editingActivity.endDate);
      setExcludeWeekends(Boolean(editingActivity.excludeWeekends));
      setRangeMode('single_entry');
      setDurationMode('total');
      setDurationHours(editingActivity.durationHours);
      setError(null);
    }
  }, [editingActivity]);

  useEffect(() => {
    if (!editingActivity && prefill) {
      if (prefill.date) {
        setStartDate(prefill.date);
        setEndDate(prefill.date);
        setIsRange(false);
      }
      if (prefill.durationHours) {
        setDurationHours(Math.max(0.5, Math.round(prefill.durationHours * 2) / 2));
      }
      if (prefill.categoryId) setCategoryId(prefill.categoryId);
      if (prefill.description) setDescription(prefill.description);
    }
  }, [prefill, editingActivity]);

  useEffect(() => {
    if (!categories.some((c) => c.id === categoryId) && categories.length > 0) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  const activeDays = useMemo(() => {
    if (!isRange) return [startDate];
    return getDatesInRange(startDate, endDate, excludeWeekends);
  }, [isRange, startDate, endDate, excludeWeekends]);

  const sliderMax = isRange && rangeMode === 'single_entry' && durationMode === 'total' ? 40 : 12;

  const computedTotalHours = useMemo(() => {
    if (!isRange) return durationHours;
    if (durationMode === 'per_day') {
      return Math.round(durationHours * activeDays.length * 2) / 2;
    }
    return durationHours;
  }, [isRange, durationMode, durationHours, activeDays.length]);

  const handleApplyTemplate = (tpl: ActivityTemplate) => {
    if (categories.some((c) => c.id === tpl.categoryId)) {
      setCategoryId(tpl.categoryId);
    }
    setDescription(tpl.description);
    setDurationHours(tpl.durationHours);
    setError(null);
  };

  const adjustDuration = (delta: number) => {
    setDurationHours((prev) => {
      const next = Math.round((prev + delta) * 2) / 2;
      return Math.min(sliderMax, Math.max(0.5, next));
    });
  };

  const handleRangeToggle = (rangeEnabled: boolean) => {
    setIsRange(rangeEnabled);
    if (rangeEnabled && endDate < startDate) {
      setEndDate(startDate);
    }
    if (!rangeEnabled) {
      setEndDate(startDate);
      if (durationHours > 12) setDurationHours(8);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!categoryId) {
      setError('Seleziona una categoria di attività.');
      return;
    }
    if (!description.trim()) {
      setError('Inserisci una descrizione dell’attività.');
      return;
    }
    if (!startDate) {
      setError('Seleziona una data valida.');
      return;
    }

    setSaving(true);
    try {
      const effectiveEnd = isRange ? (endDate >= startDate ? endDate : startDate) : startDate;

      if (!editingActivity && isRange && rangeMode === 'split_days') {
        const days = getDatesInRange(startDate, effectiveEnd, excludeWeekends);
        const perDayHours =
          durationMode === 'per_day'
            ? durationHours
            : Math.max(0.5, Math.round((durationHours / days.length) * 2) / 2);

        const entries = days.map((day) => ({
          categoryId,
          description: description.trim(),
          notes: notes.trim() || undefined,
          startDate: day,
          endDate: day,
          durationHours: perDayHours,
          excludeWeekends: false,
        }));
        await onSubmit(entries);
      } else {
        await onSubmit({
          categoryId,
          description: description.trim(),
          notes: notes.trim() || undefined,
          startDate,
          endDate: effectiveEnd,
          durationHours: computedTotalHours,
          excludeWeekends: isRange ? excludeWeekends : false,
        });
      }

      if (!editingActivity) {
        setDescription('');
        setNotes('');
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 2200);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante il salvataggio.');
    } finally {
      setSaving(false);
    }
  };

  const sliderPercent = ((Math.min(durationHours, sliderMax) - 0.5) / (sliderMax - 0.5)) * 100;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Quick Templates */}
      {!editingActivity && templates.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span>Compilazione rapida</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {templates.map((tpl) => {
              const cat = categories.find((c) => c.id === tpl.categoryId);
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 dark:bg-slate-800 dark:hover:bg-indigo-950/60 dark:text-slate-300 dark:hover:text-indigo-300 border border-slate-200/80 dark:border-slate-700 transition-colors cursor-pointer"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: cat?.color || '#6366f1' }}
                  />
                  {tpl.label}
                  <span className="text-slate-400 dark:text-slate-500 font-mono-num">
                    {formatDurationIT(tpl.durationHours)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Category Selection */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5" />
            Categoria IT
          </label>
          <button
            type="button"
            onClick={onOpenCategories}
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            Gestisci categorie
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-2 gap-2">
          {categories.map((cat) => {
            const selected = cat.id === categoryId;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryId(cat.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                  selected
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/20 shadow-xs'
                    : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-white shadow-xs"
                  style={{ backgroundColor: cat.color }}
                >
                  <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                  {cat.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Description & Notes */}
      <div className="space-y-3">
        <div>
          <label
            htmlFor="activity-description"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
          >
            Descrizione attività *
          </label>
          <textarea
            id="activity-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Es: Installazione Office 365, aggiornamento sistema operativo, manutenzione server..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
          />
          {recentDescriptions.length > 0 && !description && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {recentDescriptions.slice(0, 3).map((desc) => (
                <button
                  key={desc}
                  type="button"
                  onClick={() => setDescription(desc)}
                  className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 truncate max-w-[220px] cursor-pointer"
                  title={desc}
                >
                  ↺ {desc}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="activity-notes"
            className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
          >
            Riferimento Ticket / Note (opzionale)
          </label>
          <input
            id="activity-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Es: Ticket #428 · Reparto Amministrazione"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      {/* Date / Date Range Picker */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            {isRange ? <CalendarRange className="w-3.5 h-3.5 text-indigo-500" /> : <Calendar className="w-3.5 h-3.5 text-indigo-500" />}
            Data intervento
          </span>

          <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => handleRangeToggle(false)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                !isRange
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Giorno singolo
            </button>
            <button
              type="button"
              onClick={() => handleRangeToggle(true)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                isRange
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Intervallo giorni
            </button>
          </div>
        </div>

        {!isRange ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setEndDate(e.target.value);
              }}
              className="flex-1 min-w-[155px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setStartDate(today);
                  setEndDate(today);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                  startDate === today
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/60 dark:border-indigo-800 dark:text-indigo-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                Oggi
              </button>
              <button
                type="button"
                onClick={() => {
                  const y = addDaysISO(today, -1);
                  setStartDate(y);
                  setEndDate(y);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                  startDate === addDaysISO(today, -1)
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/60 dark:border-indigo-800 dark:text-indigo-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                Ieri
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Dal
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStartDate(val);
                    if (endDate < val) setEndDate(val);
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Al
                </label>
                <input
                  type="date"
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={excludeWeekends}
                  onChange={(e) => setExcludeWeekends(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Escludi sabato e domenica
              </label>
              <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 font-mono-num">
                {activeDays.length} {activeDays.length === 1 ? 'giorno attivo' : 'giorni attivi'}
              </span>
            </div>

            {!editingActivity && activeDays.length > 1 && (
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setRangeMode('single_entry')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border text-center cursor-pointer ${
                    rangeMode === 'single_entry'
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-700 dark:bg-indigo-950/60 dark:border-indigo-700 dark:text-indigo-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Voce unica ({formatDateIT(startDate)} → {formatDateIT(endDate)})
                </button>
                <button
                  type="button"
                  onClick={() => setRangeMode('split_days')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border text-center cursor-pointer ${
                    rangeMode === 'split_days'
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-700 dark:bg-indigo-950/60 dark:border-indigo-700 dark:text-indigo-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Crea {activeDays.length} voci separate
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Duration Slider (0.5h step) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/50 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-indigo-500" />
            Durata {isRange && activeDays.length > 1 ? (durationMode === 'per_day' ? '(ore / giorno)' : '(ore totali)') : '(in ore)'}
          </span>

          <div className="flex items-center gap-2">
            {isRange && activeDays.length > 1 && (
              <div className="inline-flex rounded-md bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setDurationMode('per_day');
                    if (durationHours > 12) setDurationHours(8);
                  }}
                  className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                    durationMode === 'per_day'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500'
                  }`}
                >
                  Al giorno
                </button>
                <button
                  type="button"
                  onClick={() => setDurationMode('total')}
                  className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                    durationMode === 'total'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500'
                  }`}
                >
                  Totale
                </button>
              </div>
            )}

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => adjustDuration(-0.5)}
                disabled={durationHours <= 0.5}
                className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                title="Riduci 0,5 ore"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <div className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-bold text-sm font-mono-num min-w-[76px] text-center">
                {formatDurationIT(durationHours)}
              </div>
              <button
                type="button"
                onClick={() => adjustDuration(0.5)}
                disabled={durationHours >= sliderMax}
                className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                title="Aumenta 0,5 ore"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="pt-1">
          <input
            type="range"
            min={0.5}
            max={sliderMax}
            step={0.5}
            value={Math.min(durationHours, sliderMax)}
            onChange={(e) => setDurationHours(parseFloat(e.target.value))}
            style={{
              background: `linear-gradient(to right, #4f46e5 0%, #4f46e5 ${sliderPercent}%, #e2e8f0 ${sliderPercent}%, #e2e8f0 100%)`,
            }}
            className="w-full duration-slider"
          />
          <div className="flex justify-between text-[11px] text-slate-400 font-mono-num mt-1.5">
            <span>0,5h</span>
            <span>{sliderMax === 12 ? '3h' : '10h'}</span>
            <span>{sliderMax === 12 ? '6h' : '20h'}</span>
            <span>{sliderMax === 12 ? '9h' : '30h'}</span>
            <span>{sliderMax}h</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-1">
            {DURATION_PRESETS.filter((p) => p <= sliderMax).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDurationHours(preset)}
                className={`px-2 py-0.5 rounded-md text-xs font-mono-num font-medium transition-colors cursor-pointer ${
                  durationHours === preset
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {formatDurationIT(preset)}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            {isRange && activeDays.length > 1
              ? `Totale periodo: ${formatDurationIT(computedTotalHours)} (${formatHoursMinutes(computedTotalHours)})`
              : formatHoursMinutes(durationHours)}
          </span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Submit Actions */}
      <div className="flex items-center gap-2.5 pt-1">
        {editingActivity && onCancelEdit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Annulla
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-sm px-5 py-2.5 shadow-sm shadow-indigo-500/20 transition-all disabled:opacity-60 cursor-pointer"
        >
          {savedToast ? (
            <>
              <Check className="w-4 h-4" />
              Attività registrata!
            </>
          ) : editingActivity ? (
            <>
              <Check className="w-4 h-4" />
              {saving ? 'Salvataggio...' : 'Salva modifiche'}
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" />
              {saving ? 'Registrazione...' : 'Registra attività'}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
