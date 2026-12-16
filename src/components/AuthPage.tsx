import { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  LogIn,
  MonitorCheck,
  Moon,
  Sun,
  UserPlus,
} from 'lucide-react';
import { api } from '../api';
import type { AuthProvidersStatus, PublicUser } from '../types';

interface AuthPageProps {
  providers: AuthProvidersStatus;
  initialError?: string | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSuccess: (user: PublicUser) => void;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5.04c1.64 0 3.12.57 4.28 1.68l3.21-3.21C17.55 1.7 14.99.6 12 .6 7.36.6 3.36 3.26 1.43 7.14l3.73 2.9C6.05 7.33 8.78 5.04 12 5.04z"
      />
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.44c-.28 1.49-1.12 2.75-2.38 3.6l3.69 2.86c2.16-1.99 3.74-4.92 3.74-8.65z"
      />
      <path
        fill="#FBBC05"
        d="M5.16 14.96A7.13 7.13 0 0 1 4.78 12c0-1.03.18-2.02.38-2.96l-3.73-2.9A11.39 11.39 0 0 0 .6 12c0 1.84.44 3.58 1.23 5.14l3.33-2.18z"
      />
      <path
        fill="#34A853"
        d="M12 23.4c3.24 0 5.96-1.07 7.95-2.9l-3.69-2.86c-1.07.72-2.44 1.15-4.26 1.15-3.22 0-5.95-2.17-6.93-5.09l-3.73 2.9C3.36 20.74 7.36 23.4 12 23.4z"
      />
    </svg>
  );
}

function MicrosoftIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <rect x="2" y="2" width="9.5" height="9.5" fill="#F25022" />
      <rect x="12.5" y="2" width="9.5" height="9.5" fill="#7FBA00" />
      <rect x="2" y="12.5" width="9.5" height="9.5" fill="#00A4EF" />
      <rect x="12.5" y="12.5" width="9.5" height="9.5" fill="#FFB900" />
    </svg>
  );
}

export function AuthPage({
  providers,
  initialError,
  darkMode,
  onToggleDarkMode,
  onSuccess,
}: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError || null);
  const [oauthSetupHint, setOauthSetupHint] = useState<'google' | 'microsoft' | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'login') {
      if (!identifier.trim() || !password) {
        setError('Inserisci nome utente o email e password.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await api.login({ identifier: identifier.trim(), password });
        onSuccess(res.user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Errore durante l’accesso.');
      } finally {
        setSubmitting(false);
      }
    } else {
      if (!username.trim() || !email.trim() || !password) {
        setError('Compila tutti i campi obbligatori.');
        return;
      }
      if (password.length < 6) {
        setError('La password deve contenere almeno 6 caratteri.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Le password non coincidono.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await api.register({
          username: username.trim(),
          email: email.trim(),
          displayName: displayName.trim() || username.trim(),
          password,
        });
        onSuccess(res.user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Errore durante la registrazione.');
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleOAuthClick = (provider: 'google' | 'microsoft') => {
    const enabled = provider === 'google' ? providers.google : providers.microsoft;
    if (!enabled) {
      setOauthSetupHint((prev) => (prev === provider ? null : provider));
      return;
    }
    window.location.href = `/api/auth/${provider}`;
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-center items-center px-4 py-10 relative">
      <button
        type="button"
        onClick={onToggleDarkMode}
        className="absolute top-5 right-5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shadow-xs"
        title={darkMode ? 'Passa a tema chiaro' : 'Passa a tema scuro'}
      >
        {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>

      <div className="w-full max-w-md space-y-6">
        {/* Brand */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/30 mx-auto">
            <MonitorCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            IT Log
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Accedi al tuo spazio personale per gestire attività IT, categorie e consuntivi
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xl shadow-slate-200/40 dark:shadow-none space-y-5">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              Accedi
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Crea account
            </button>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Local Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'login' ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Nome utente o Email
                </label>
                <input
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="mario.rossi oppure mario@azienda.it"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Nome completo
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Mario Rossi"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-sm focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Nome utente *
                    </label>
                    <input
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="mario.rossi"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-sm focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="mario.rossi@azienda.it"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2 text-sm focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Password *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? '••••••••' : 'Almeno 6 caratteri'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 pr-10 text-sm focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Conferma password *
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ripeti la password"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2 text-sm focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm py-2.5 shadow-sm shadow-indigo-500/20 transition-all disabled:opacity-60 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {submitting
                ? 'Attendere...'
                : mode === 'login'
                ? 'Accedi al workspace'
                : 'Registrati e inizia'}
            </button>
          </form>

          {/* OAuth Divider */}
          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            <span className="shrink mx-3 text-[11px] font-medium text-slate-400 uppercase tracking-wider">
              oppure accedi con
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          </div>

          {/* Google & Microsoft Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleOAuthClick('google')}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                providers.google
                  ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
                  : 'border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 hover:border-slate-300'
              }`}
            >
              <GoogleIcon />
              <span>Google</span>
              {!providers.google && (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-500 dark:text-slate-300">
                  Setup
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleOAuthClick('microsoft')}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                providers.microsoft
                  ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
                  : 'border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 hover:border-slate-300'
              }`}
            >
              <MicrosoftIcon />
              <span>Microsoft</span>
              {!providers.microsoft && (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-500 dark:text-slate-300">
                  Setup
                </span>
              )}
            </button>
          </div>

          {oauthSetupHint && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 text-[11px] text-slate-600 dark:text-slate-300 space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <Info className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <span>
                  Configurazione OAuth {oauthSetupHint === 'google' ? 'Google' : 'Microsoft'}
                </span>
              </div>
              {oauthSetupHint === 'google' ? (
                <p>
                  Imposta <code className="font-mono-num">GOOGLE_CLIENT_ID</code>,{' '}
                  <code className="font-mono-num">GOOGLE_CLIENT_SECRET</code> e{' '}
                  <code className="font-mono-num">APP_BASE_URL</code> nelle variabili d’ambiente del server/Docker. Redirect URI:{' '}
                  <code className="font-mono-num break-all">
                    {window.location.origin}/api/auth/google/callback
                  </code>
                </p>
              ) : (
                <p>
                  Imposta <code className="font-mono-num">MICROSOFT_CLIENT_ID</code>,{' '}
                  <code className="font-mono-num">MICROSOFT_CLIENT_SECRET</code> (opzionale{' '}
                  <code className="font-mono-num">MICROSOFT_TENANT_ID</code>) e{' '}
                  <code className="font-mono-num">APP_BASE_URL</code> nel server/Docker. Redirect URI:{' '}
                  <code className="font-mono-num break-all">
                    {window.location.origin}/api/auth/microsoft/callback
                  </code>
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
