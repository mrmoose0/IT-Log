import { useRef, useState } from 'react';
import {
  Database,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ActivityTemplate, AppSettings, Category, DatabaseSchema } from '../types';
import { formatDurationIT } from '../utils/dateUtils';
import { exportBackupToJSON } from '../utils/exportUtils';

interface SettingsModalProps {
  db: DatabaseSchema;
  onSaveSettings: (settings: AppSettings) => Promise<void>;
  onImportBackup: (data: DatabaseSchema) => Promise<void>;
  onClearAll: () => Promise<void>;
  onResetDemo: () => Promise<void>;
  onClose: () => void;
}

export function SettingsModal({
  db,
  onSaveSettings,
  onImportBackup,
  onClearAll,
  onResetDemo,
  onClose,
}: SettingsModalProps) {
  const [dailyTarget, setDailyTarget] = useState(db.settings.dailyTargetHours);
  const [excludeWeekendsDefault, setExcludeWeekendsDefault] = useState(
    db.settings.excludeWeekendsDefault
  );
  const [templates, setTemplates] = useState<ActivityTemplate[]>(db.settings.templates);

  const [newTplLabel, setNewTplLabel] = useState('');
  const [newTplCat, setNewTplCat] = useState<string>(db.categories[0]?.id || '');
  const [newTplDesc, setNewTplDesc] = useState('');
  const [newTplHours, setNewTplHours] = useState(1);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = async () => {
    await onSaveSettings({
      dailyTargetHours: dailyTarget,
      excludeWeekendsDefault,
      templates,
    });
    setStatusMsg('Impostazioni salvate.');
    setTimeout(() => setStatusMsg(null), 2000);
  };

  const addTemplate = () => {
    if (!newTplLabel.trim() || !newTplDesc.trim()) return;
    const tpl: ActivityTemplate = {
      id: `tpl-${Date.now()}`,
      label: newTplLabel.trim(),
      categoryId: newTplCat || db.categories[0]?.id,
      description: newTplDesc.trim(),
      durationHours: newTplHours,
    };
    setTemplates((prev) => [...prev, tpl]);
    setNewTplLabel('');
    setNewTplDesc('');
    setNewTplHours(1);
  };

  const removeTemplate = (id: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as DatabaseSchema;
      await onImportBackup(parsed);
      setStatusMsg('Backup JSON importato con successo!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'File JSON non valido.');
    }
    e.target.value = '';
  };

  const getCategoryName = (cats: Category[], id: string) =>
    cats.find((c) => c.id === id)?.name || 'Categoria';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Impostazioni e Backup
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configura obiettivi giornalieri, modelli rapidi e gestione archivio dati.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6">
          {/* General Preferences */}
          <div className="space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Preferenze Giornaliere
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    Obiettivo ore giornaliere
                  </span>
                  <span className="text-xs font-bold font-mono-num text-indigo-600 dark:text-indigo-400">
                    {formatDurationIT(dailyTarget)}
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={12}
                  step={0.5}
                  value={dailyTarget}
                  onChange={(e) => setDailyTarget(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    Escludi weekend di default
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Negli intervalli multi-giorno
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={excludeWeekendsDefault}
                  onChange={(e) => setExcludeWeekendsDefault(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Quick Templates */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Modelli Rapidi ({templates.length})
            </h4>

            <div className="space-y-1.5">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {tpl.label}
                    </span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="text-indigo-600 dark:text-indigo-400">
                      {getCategoryName(db.categories, tpl.categoryId)}
                    </span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="font-mono-num text-slate-600 dark:text-slate-300">
                      {formatDurationIT(tpl.durationHours)}
                    </span>
                    <p className="text-[11px] text-slate-500 truncate">{tpl.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeTemplate(tpl.id)}
                    className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/60 rounded cursor-pointer"
                    title="Rimuovi modello"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3 space-y-2.5">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Nuovo modello rapido
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newTplLabel}
                  onChange={(e) => setNewTplLabel(e.target.value)}
                  placeholder="Nome breve (es: Patch Linux)"
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                />
                <select
                  value={newTplCat}
                  onChange={(e) => setNewTplCat(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                >
                  {db.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newTplHours}
                  onChange={(e) => setNewTplHours(parseFloat(e.target.value))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono-num"
                >
                  {[0.5, 1, 1.5, 2, 2.5, 3, 4, 6, 8].map((h) => (
                    <option key={h} value={h}>
                      {formatDurationIT(h)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTplDesc}
                  onChange={(e) => setNewTplDesc(e.target.value)}
                  placeholder="Descrizione precompilata..."
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={addTemplate}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 dark:bg-slate-700 text-white text-xs font-medium hover:bg-slate-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Aggiungi
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
              >
                Salva preferenze e modelli
              </button>
            </div>
          </div>

          {/* Backup & Data */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" />
              Backup e Gestione Dati
            </h4>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => exportBackupToJSON(db)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Esporta Backup JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Importa Backup JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileImport}
                className="hidden"
              />

              <button
                type="button"
                onClick={async () => {
                  await onResetDemo();
                  setStatusMsg('Dati di esempio ripristinati.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Ripristina dati demo
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 dark:border-red-900 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Svuota tutte le attività
                </button>
              ) : (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs">
                  <span className="text-red-700 dark:text-red-300 font-medium">Sicuro?</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await onClearAll();
                      setConfirmClear(false);
                      setStatusMsg('Archivio attività svuotato.');
                    }}
                    className="font-bold text-red-600 hover:underline cursor-pointer"
                  >
                    Sì, elimina tutto
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="text-slate-500 cursor-pointer"
                  >
                    Annulla
                  </button>
                </div>
              )}
            </div>
          </div>

          {statusMsg && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
