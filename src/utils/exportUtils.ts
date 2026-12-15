import type { Activity, Category, DatabaseSchema } from '../types';
import { formatDateIT } from './dateUtils';

function escapeCsvCell(value: string): string {
  const cleaned = value.replace(/\r?\n/g, ' ');
  if (cleaned.includes(';') || cleaned.includes('"')) {
    return `"${cleaned.replace(/"/g, '""')}"`;
  }
  return cleaned;
}

export function exportActivitiesToCSV(
  activities: Activity[],
  categories: Category[],
  filename = 'report-attivita-it.csv'
): void {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const headers = [
    'Data Inizio',
    'Data Fine',
    'Categoria',
    'Descrizione',
    'Note / Ticket',
    'Durata (Ore)',
    'Escludi Weekend',
  ];

  const rows = activities.map((act) => [
    formatDateIT(act.startDate),
    formatDateIT(act.endDate),
    catMap.get(act.categoryId) || 'Sconosciuta',
    act.description,
    act.notes || '',
    act.durationHours.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    act.startDate !== act.endDate ? (act.excludeWeekends ? 'Sì' : 'No') : '-',
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(';'))
      .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
}

export function exportBackupToJSON(db: DatabaseSchema): void {
  const payload = JSON.stringify(db, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8;' });
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `it-log-backup-${dateTag}.json`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
