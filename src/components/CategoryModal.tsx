import { useState } from 'react';
import { Check, Edit3, Plus, Trash2, X } from 'lucide-react';
import type { Activity, Category, CategoryIconName } from '../types';
import { CategoryIcon, COLOR_PALETTE, ICON_OPTIONS } from '../utils/icons';

interface CategoryModalProps {
  categories: Category[];
  activities: Activity[];
  onCreate: (payload: Omit<Category, 'id'>) => Promise<void>;
  onUpdate: (id: string, payload: Partial<Category>) => Promise<void>;
  onDelete: (id: string, reassignTo?: string) => Promise<void>;
  onClose: () => void;
}

export function CategoryModal({
  categories,
  activities,
  onCreate,
  onUpdate,
  onDelete,
  onClose,
}: CategoryModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLOR_PALETTE[0]);
  const [icon, setIcon] = useState<CategoryIconName>('wrench');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reassignTarget, setReassignTarget] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setColor(COLOR_PALETTE[0]);
    setIcon('wrench');
    setError(null);
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description || '');
    setColor(cat.color);
    setIcon(cat.icon);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Inserisci il nome della categoria.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (editingId) {
        await onUpdate(editingId, {
          name: name.trim(),
          description: description.trim() || undefined,
          color,
          icon,
        });
      } else {
        await onCreate({
          name: name.trim(),
          description: description.trim() || undefined,
          color,
          icon,
        });
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore salvataggio categoria.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async (catId: string) => {
    setBusy(true);
    setError(null);
    try {
      await onDelete(catId, reassignTarget || undefined);
      setDeletingId(null);
      setReassignTarget('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile eliminare la categoria.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Gestione Categorie IT
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aggiungi, personalizza o rimuovi le categorie delle tue attività giornaliere.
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
          {/* Form Create/Edit */}
          <form
            onSubmit={handleSave}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {editingId ? 'Modifica categoria' : 'Nuova categoria'}
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-slate-500 hover:text-slate-800 underline cursor-pointer"
                >
                  Annulla modifica
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Nome categoria *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Es: Virtualizzazione / Cloud"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Descrizione breve
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Es: Gestione VM, Azure, M365..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Colore
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                        color === c ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-110' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Icona
                </label>
                <div className="flex flex-wrap gap-1">
                  {ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.name}
                      type="button"
                      onClick={() => setIcon(opt.name)}
                      title={opt.label}
                      className={`p-1.5 rounded-lg border cursor-pointer ${
                        icon === opt.name
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500'
                      }`}
                    >
                      <CategoryIcon name={opt.name} className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {editingId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                {editingId ? 'Aggiorna categoria' : 'Aggiungi categoria'}
              </button>
            </div>
          </form>

          {/* Existing Categories List */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Categorie attive ({categories.length})
            </h4>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {categories.map((cat) => {
                const count = activities.filter((a) => a.categoryId === cat.id).length;
                const isDeleting = deletingId === cat.id;
                const otherCategories = categories.filter((c) => c.id !== cat.id);

                return (
                  <div key={cat.id} className="p-3 bg-white dark:bg-slate-900 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: cat.color }}
                        >
                          <CategoryIcon name={cat.icon} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {cat.name}
                            </p>
                            <span className="text-[11px] font-mono-num text-slate-400">
                              ({count} att.)
                            </span>
                          </div>
                          {cat.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {cat.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(cat)}
                          className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 cursor-pointer"
                          title="Modifica"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {categories.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingId(isDeleting ? null : cat.id);
                              setReassignTarget(otherCategories[0]?.id || '');
                            }}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60 cursor-pointer"
                            title="Elimina"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isDeleting && (
                      <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        {count > 0 ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-red-700 dark:text-red-300 font-medium">
                              Sposta le {count} attività in:
                            </span>
                            <select
                              value={reassignTarget}
                              onChange={(e) => setReassignTarget(e.target.value)}
                              className="rounded-md border border-red-200 dark:border-red-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                            >
                              {otherCategories.map((o) => (
                                <option key={o.id} value={o.id}>
                                  {o.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <span className="text-red-700 dark:text-red-300 font-medium">
                            Confermi l’eliminazione di questa categoria?
                          </span>
                        )}

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDeletingId(null)}
                            className="px-2 py-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            Annulla
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleConfirmDelete(cat.id)}
                            className="px-2.5 py-1 rounded-md bg-red-600 text-white font-semibold hover:bg-red-700 cursor-pointer"
                          >
                            Elimina
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
