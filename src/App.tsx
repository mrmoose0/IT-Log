import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Calendar as CalendarIcon,
  ChevronDown,
  ClipboardList,
  Layers,
  LogOut,
  MonitorCheck,
  Moon,
  Settings,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { api } from './api';
import type {
  Activity,
  AppSettings,
  AuthProvidersStatus,
  Category,
  DatabaseSchema,
  PublicUser,
} from './types';
import {
  formatDurationIT,
  getActivityHoursInRange,
  getPresetRange,
  getTodayISO,
} from './utils/dateUtils';
import { ActivityForm } from './components/ActivityForm';
import { ActivityList } from './components/ActivityList';
import { ReportsView } from './components/ReportsView';
import { CalendarView } from './components/CalendarView';
import { CategoryModal } from './components/CategoryModal';
import { SettingsModal } from './components/SettingsModal';
import { TimerWidget } from './components/TimerWidget';
import { AuthPage } from './components/AuthPage';
import { ProfileModal } from './components/ProfileModal';

type ActiveTab = 'registro' | 'report' | 'calendario';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'UT';
}

export function App() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [providers, setProviders] = useState<AuthProvidersStatus>({
    google: false,
    microsoft: false,
  });
  const [authChecked, setAuthChecked] = useState(false);
  const [authInitialError, setAuthInitialError] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('authError');
  });

  const [db, setDb] = useState<DatabaseSchema | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('registro');

  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [formPrefill, setFormPrefill] = useState<{
    date?: string;
    durationHours?: number;
  } | null>(null);

  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('itlog_theme') === 'dark';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('itlog_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('authError')) {
      params.delete('authError');
      const nextUrl =
        window.location.pathname + (params.toString() ? `?${params.toString()}` : '');
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      setLoadError(null);
      const data = await api.getData();
      setDb(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Impossibile caricare i dati.';
      if (msg.toLowerCase().includes('accesso richiesto')) {
        setUser(null);
        setDb(null);
      } else {
        setLoadError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getAuthMe()
      .then((res) => {
        if (!active) return;
        setProviders(res.providers);
        setUser(res.user);
        setAuthChecked(true);
        if (res.user) {
          fetchData();
        }
      })
      .catch(() => {
        if (!active) return;
        setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, [fetchData]);

  const handleAuthSuccess = (loggedUser: PublicUser) => {
    setAuthInitialError(null);
    setUser(loggedUser);
    setActiveTab('registro');
    setEditingActivity(null);
    setFormPrefill(null);
    fetchData();
  };

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await api.logout().catch(() => undefined);
    setUser(null);
    setDb(null);
    setEditingActivity(null);
    setFormPrefill(null);
    setShowCategoriesModal(false);
    setShowSettingsModal(false);
    setShowProfileModal(false);
  };

  const today = getTodayISO();
  const weekRange = useMemo(() => getPresetRange('this_week'), []);

  const todayHours = useMemo(() => {
    if (!db) return 0;
    return db.activities.reduce(
      (sum, act) => sum + getActivityHoursInRange(act, today, today),
      0
    );
  }, [db, today]);

  const weekHours = useMemo(() => {
    if (!db || !weekRange) return 0;
    return db.activities.reduce(
      (sum, act) => sum + getActivityHoursInRange(act, weekRange.start, weekRange.end),
      0
    );
  }, [db, weekRange]);

  const recentDescriptions = useMemo(() => {
    if (!db) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const act of db.activities) {
      if (!seen.has(act.description)) {
        seen.add(act.description);
        list.push(act.description);
      }
      if (list.length >= 6) break;
    }
    return list;
  }, [db]);

  const handleCreateActivity = async (
    payload:
      | Omit<Activity, 'id' | 'createdAt' | 'updatedAt'>
      | Omit<Activity, 'id' | 'createdAt' | 'updatedAt'>[]
  ) => {
    await api.createActivity(payload);
    setFormPrefill(null);
    await fetchData();
  };

  const handleUpdateActivity = async (
    payload:
      | Omit<Activity, 'id' | 'createdAt' | 'updatedAt'>
      | Omit<Activity, 'id' | 'createdAt' | 'updatedAt'>[]
  ) => {
    if (!editingActivity || Array.isArray(payload)) return;
    await api.updateActivity(editingActivity.id, payload);
    setEditingActivity(null);
    await fetchData();
  };

  const handleDeleteActivity = async (id: string) => {
    await api.deleteActivity(id);
    await fetchData();
  };

  const handleBulkDelete = async (ids: string[]) => {
    await api.bulkDeleteActivities(ids);
    await fetchData();
  };

  const handleDuplicateToday = async (activity: Activity) => {
    await api.createActivity({
      categoryId: activity.categoryId,
      description: activity.description,
      notes: activity.notes,
      startDate: today,
      endDate: today,
      durationHours: activity.durationHours,
      excludeWeekends: false,
    });
    await fetchData();
  };

  const handleCreateCategory = async (payload: Omit<Category, 'id'>) => {
    await api.createCategory(payload);
    await fetchData();
  };

  const handleUpdateCategory = async (id: string, payload: Partial<Category>) => {
    await api.updateCategory(id, payload);
    await fetchData();
  };

  const handleDeleteCategory = async (id: string, reassignTo?: string) => {
    await api.deleteCategory(id, reassignTo);
    await fetchData();
  };

  const handleSaveSettings = async (settings: AppSettings) => {
    await api.updateSettings(settings);
    await fetchData();
  };

  const handleClearDemo = async () => {
    const next = await api.clearDemo();
    setDb(next);
  };

  const handleResetDemo = async () => {
    const next = await api.resetDemo();
    setDb(next);
  };

  const handleImportBackup = async (data: DatabaseSchema) => {
    const next = await api.importBackup(data);
    setDb(next);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-sm">
        Verifica sessione...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthPage
        providers={providers}
        initialError={authInitialError}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  if (loading && !db) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-sm">
        Caricamento registro attività...
      </div>
    );
  }

  if (loadError || !db) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 text-center">
        <p className="text-sm font-semibold text-red-600 dark:text-red-400">
          {loadError || 'Errore di connessione al server'}
        </p>
        <button
          type="button"
          onClick={fetchData}
          className="mt-3 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
        >
          Riprova
        </button>
      </div>
    );
  }

  const dailyTarget = db.settings.dailyTargetHours || 8;
  const todayPct = Math.min(100, (todayHours / dailyTarget) * 100);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shadow-indigo-500/30 shrink-0">
              <MonitorCheck className="w-5 h-5" />
            </div>
            <div className="hidden sm:block min-w-0">
              <h1 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                IT Log
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                Registro attività e report interventi
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('registro')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'registro'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Registro</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('report')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'report'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Report & Grafici</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('calendario')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'calendario'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Calendario</span>
            </button>
          </nav>

          {/* Right Tools */}
          <div className="flex items-center gap-2">
            <div className="hidden lg:block">
              <TimerWidget
                userId={user.id}
                onApplyDuration={(hrs) => {
                  setFormPrefill({ durationHours: hrs, date: today });
                  setActiveTab('registro');
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => setShowCategoriesModal(true)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Gestisci categorie IT"
            >
              <Layers className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Impostazioni e Backup"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title={darkMode ? 'Passa a tema chiaro' : 'Passa a tema scuro'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* User Menu */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((o) => !o)}
                className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.displayName}
                    className="w-6 h-6 rounded-lg object-cover"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center">
                    {getInitials(user.displayName)}
                  </span>
                )}
                <span className="hidden sm:inline text-xs font-semibold text-slate-700 dark:text-slate-200 max-w-[110px] truncate">
                  {user.displayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-2 z-50">
                  <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {user.displayName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {user.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setShowProfileModal(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-indigo-500" />
                    Profilo e password
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Esci
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Demo Data Notice */}
        {db.isDemoData && (
          <div className="rounded-2xl bg-indigo-50/90 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-indigo-900 dark:text-indigo-200">
              Stai visualizzando alcuni <strong>dati di esempio IT</strong> precaricati per esplorare subito report e grafici.
            </p>
            <button
              type="button"
              onClick={handleClearDemo}
              className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
            >
              Svuota e inizia da zero
            </button>
          </div>
        )}

        {/* Daily Summary Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex flex-col justify-center">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Avanzamento giornata odierna
              </span>
              <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                {formatDurationIT(todayHours)} / {formatDurationIT(dailyTarget)}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${todayPct}%` }}
              />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Questa settimana
              </p>
              <p className="text-xl font-bold text-slate-900 dark:text-white font-mono-num mt-0.5">
                {formatDurationIT(weekHours)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Totale archivio
              </p>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 font-mono-num mt-0.5">
                {db.activities.length} attività
              </p>
            </div>
          </div>
        </div>

        {/* Main View Content */}
        {activeTab === 'registro' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Activity Registration Form */}
            <section className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs lg:sticky lg:top-22">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Nuova Attività IT
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Registra un intervento singolo o multi-giorno
                  </p>
                </div>
                <div className="lg:hidden">
                  <TimerWidget
                    userId={user.id}
                    onApplyDuration={(hrs) =>
                      setFormPrefill({ durationHours: hrs, date: today })
                    }
                  />
                </div>
              </div>

              <ActivityForm
                categories={db.categories}
                templates={db.settings.templates}
                recentDescriptions={recentDescriptions}
                excludeWeekendsDefault={db.settings.excludeWeekendsDefault}
                prefill={formPrefill}
                onSubmit={handleCreateActivity}
                onOpenCategories={() => setShowCategoriesModal(true)}
              />
            </section>

            {/* Right: Activity List & Management */}
            <section className="lg:col-span-7">
              <ActivityList
                activities={db.activities}
                categories={db.categories}
                onEdit={(act) => setEditingActivity(act)}
                onDelete={handleDeleteActivity}
                onBulkDelete={handleBulkDelete}
                onDuplicateToday={handleDuplicateToday}
              />
            </section>
          </div>
        )}

        {activeTab === 'report' && (
          <ReportsView activities={db.activities} categories={db.categories} />
        )}

        {activeTab === 'calendario' && (
          <CalendarView
            activities={db.activities}
            categories={db.categories}
            dailyTargetHours={dailyTarget}
            onLogForDate={(date) => {
              setFormPrefill({ date });
              setActiveTab('registro');
            }}
            onEditActivity={(act) => setEditingActivity(act)}
            onDeleteActivity={handleDeleteActivity}
          />
        )}
      </main>

      {/* Edit Activity Modal */}
      {editingActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Modifica Attività
              </h3>
              <button
                type="button"
                onClick={() => setEditingActivity(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto">
              <ActivityForm
                categories={db.categories}
                templates={db.settings.templates}
                recentDescriptions={recentDescriptions}
                excludeWeekendsDefault={db.settings.excludeWeekendsDefault}
                editingActivity={editingActivity}
                onSubmit={handleUpdateActivity}
                onCancelEdit={() => setEditingActivity(null)}
                onOpenCategories={() => setShowCategoriesModal(true)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Categories Modal */}
      {showCategoriesModal && (
        <CategoryModal
          categories={db.categories}
          activities={db.activities}
          onCreate={handleCreateCategory}
          onUpdate={handleUpdateCategory}
          onDelete={handleDeleteCategory}
          onClose={() => setShowCategoriesModal(false)}
        />
      )}

      {/* Settings Modal */}
      {showSettingsModal && (
        <SettingsModal
          db={db}
          onSaveSettings={handleSaveSettings}
          onImportBackup={handleImportBackup}
          onClearAll={handleClearDemo}
          onResetDemo={handleResetDemo}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {/* Profile Modal */}
      {showProfileModal && (
        <ProfileModal
          user={user}
          onUpdated={(updated) => setUser(updated)}
          onClose={() => setShowProfileModal(false)}
        />
      )}
    </div>
  );
}
export default App;
