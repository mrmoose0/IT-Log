import { useEffect, useState } from 'react';
import { Check, Pause, Play, RotateCcw, Timer } from 'lucide-react';

interface TimerWidgetProps {
  userId: string;
  onApplyDuration: (hours: number) => void;
}

interface StoredTimer {
  running: boolean;
  accumulatedMs: number;
  startedAt: number | null;
}

function getStorageKey(userId: string) {
  return `itlog_timer_state_${userId}`;
}

function loadStoredTimer(userId: string): StoredTimer {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return { running: false, accumulatedMs: 0, startedAt: null };
    return JSON.parse(raw) as StoredTimer;
  } catch {
    return { running: false, accumulatedMs: 0, startedAt: null };
  }
}

export function TimerWidget({ userId, onApplyDuration }: TimerWidgetProps) {
  const [timer, setTimer] = useState<StoredTimer>(() => loadStoredTimer(userId));
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setTimer(loadStoredTimer(userId));
  }, [userId]);

  useEffect(() => {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(timer));
  }, [timer, userId]);

  useEffect(() => {
    if (!timer.running) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timer.running]);

  const elapsedMs =
    timer.accumulatedMs + (timer.running && timer.startedAt ? Math.max(0, now - timer.startedAt) : 0);
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  const formatted = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const toggle = () => {
    if (timer.running) {
      const added = timer.startedAt ? Math.max(0, Date.now() - timer.startedAt) : 0;
      setTimer({
        running: false,
        accumulatedMs: timer.accumulatedMs + added,
        startedAt: null,
      });
    } else {
      setNow(Date.now());
      setTimer({
        running: true,
        accumulatedMs: timer.accumulatedMs,
        startedAt: Date.now(),
      });
    }
  };

  const reset = () => {
    setTimer({ running: false, accumulatedMs: 0, startedAt: null });
  };

  const handleLog = () => {
    const hoursRaw = elapsedMs / 3600000;
    // Round up to nearest 0.5h (minimum 0.5h)
    const rounded = Math.max(0.5, Math.ceil(hoursRaw * 2) / 2);
    onApplyDuration(rounded);
    reset();
  };

  return (
    <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-1.5">
      <Timer
        className={`w-4 h-4 ${
          timer.running ? 'text-emerald-500 animate-pulse' : 'text-slate-400'
        }`}
      />
      <span className="text-xs font-mono-num font-semibold text-slate-700 dark:text-slate-200 min-w-[62px]">
        {formatted}
      </span>

      <button
        type="button"
        onClick={toggle}
        title={timer.running ? 'Pausa timer' : 'Avvia cronometro attività'}
        className={`p-1 rounded-lg transition-colors cursor-pointer ${
          timer.running
            ? 'bg-amber-100 text-amber-700 hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-300'
            : 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300'
        }`}
      >
        {timer.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
      </button>

      {totalSeconds > 0 && (
        <>
          <button
            type="button"
            onClick={handleLog}
            title="Usa tempo nello slider (arrotondato a 0,5h)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
          >
            <Check className="w-3 h-3" />
            <span className="hidden sm:inline">Usa</span>
          </button>
          <button
            type="button"
            onClick={reset}
            title="Azzera timer"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </>
      )}
    </div>
  );
}
