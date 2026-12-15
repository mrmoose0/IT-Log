import type { Activity } from '../types';

export function getTodayISO(): string {
  const now = new Date();
  return formatLocalISO(now);
}

export function formatLocalISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysISO(iso: string, offset: number): string {
  const d = parseLocalDate(iso);
  d.setDate(d.getDate() + offset);
  return formatLocalISO(d);
}

export function formatDateIT(iso: string): string {
  const d = parseLocalDate(iso);
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateShortIT(iso: string): string {
  const d = parseLocalDate(iso);
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: 'short',
  }).format(d);
}

export function formatDateLongIT(iso: string): string {
  const d = parseLocalDate(iso);
  const formatted = new Intl.DateTimeFormat('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatDurationIT(hours: number): string {
  const rounded = Math.round(hours * 10) / 10;
  return `${rounded.toLocaleString('it-IT', { minimumFractionDigits: rounded % 1 === 0 ? 0 : 1, maximumFractionDigits: 1 })} h`;
}

export function formatHoursMinutes(hours: number): string {
  const whole = Math.floor(hours);
  const mins = Math.round((hours - whole) * 60);
  if (mins === 0) return `${whole}h`;
  if (whole === 0) return `${mins}m`;
  return `${whole}h ${mins}m`;
}

export function isWeekendISO(iso: string): boolean {
  const day = parseLocalDate(iso).getDay();
  return day === 0 || day === 6;
}

export function getDatesInRange(
  startDate: string,
  endDate: string,
  excludeWeekends = false
): string[] {
  const start = startDate <= endDate ? startDate : endDate;
  const end = startDate <= endDate ? endDate : startDate;
  const result: string[] = [];
  let cursor = start;
  let guard = 0;
  while (cursor <= end && guard < 366) {
    if (!excludeWeekends || !isWeekendISO(cursor)) {
      result.push(cursor);
    }
    cursor = addDaysISO(cursor, 1);
    guard++;
  }
  // Fallback: if all days were weekend and excludeWeekends was true, return raw range
  if (result.length === 0) {
    cursor = start;
    guard = 0;
    while (cursor <= end && guard < 366) {
      result.push(cursor);
      cursor = addDaysISO(cursor, 1);
      guard++;
    }
  }
  return result;
}

/**
 * Distributes an activity's durationHours across its active days,
 * optionally filtered to [filterStart, filterEnd].
 */
export function getActivityDailyBreakdown(
  activity: Activity,
  filterStart?: string,
  filterEnd?: string
): { date: string; hours: number }[] {
  const activeDates = getDatesInRange(
    activity.startDate,
    activity.endDate,
    Boolean(activity.excludeWeekends)
  );
  if (activeDates.length === 0) return [];
  const perDay = activity.durationHours / activeDates.length;

  return activeDates
    .filter((d) => {
      if (filterStart && d < filterStart) return false;
      if (filterEnd && d > filterEnd) return false;
      return true;
    })
    .map((date) => ({ date, hours: perDay }));
}

export function activityOverlapsRange(
  activity: Activity,
  rangeStart?: string,
  rangeEnd?: string
): boolean {
  if (rangeStart && activity.endDate < rangeStart) return false;
  if (rangeEnd && activity.startDate > rangeEnd) return false;
  return true;
}

export function getActivityHoursInRange(
  activity: Activity,
  rangeStart?: string,
  rangeEnd?: string
): number {
  if (!rangeStart && !rangeEnd) return activity.durationHours;
  const breakdown = getActivityDailyBreakdown(activity, rangeStart, rangeEnd);
  return breakdown.reduce((sum, item) => sum + item.hours, 0);
}

export type DatePresetKey =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'last_7'
  | 'this_month'
  | 'last_30'
  | 'all'
  | 'custom';

export function getPresetRange(preset: DatePresetKey): { start: string; end: string } | null {
  const today = getTodayISO();
  const todayDate = parseLocalDate(today);

  switch (preset) {
    case 'today':
      return { start: today, end: today };
    case 'yesterday': {
      const y = addDaysISO(today, -1);
      return { start: y, end: y };
    }
    case 'this_week': {
      const dayOfWeek = todayDate.getDay(); // 0=Sun..6=Sat
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = addDaysISO(today, diffToMonday);
      return { start: monday, end: today };
    }
    case 'last_7':
      return { start: addDaysISO(today, -6), end: today };
    case 'this_month': {
      const firstOfMonth = `${today.slice(0, 7)}-01`;
      return { start: firstOfMonth, end: today };
    }
    case 'last_30':
      return { start: addDaysISO(today, -29), end: today };
    case 'all':
    case 'custom':
      return null;
  }
}
