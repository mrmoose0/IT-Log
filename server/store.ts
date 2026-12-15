import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Activity, Category, DatabaseSchema } from '../src/types.ts';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'activities.json');

function formatDateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(base: Date, offset: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() + offset);
  return formatDateLocal(d);
}

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat-support',
    name: 'Supporto Utente',
    color: '#4f46e5',
    icon: 'headphones',
    description: 'Assistenza L1/L2, ticket, risoluzione problemi postazioni',
  },
  {
    id: 'cat-software',
    name: 'Installazione Software',
    color: '#0ea5e9',
    icon: 'download',
    description: 'Deploy applicativi, Office, licenze e configurazioni',
  },
  {
    id: 'cat-server-maint',
    name: 'Manutenzione Server',
    color: '#10b981',
    icon: 'server',
    description: 'Controllo log, spazio disco, servizi, prestazioni server',
  },
  {
    id: 'cat-server-update',
    name: 'Aggiornamento Server',
    color: '#f59e0b',
    icon: 'refresh-cw',
    description: 'Patch di sicurezza, aggiornamenti OS e firmware',
  },
  {
    id: 'cat-network',
    name: 'Rete & Infrastruttura',
    color: '#8b5cf6',
    icon: 'network',
    description: 'Switch, firewall, VPN, Wi-Fi e connettività',
  },
  {
    id: 'cat-security',
    name: 'Sicurezza & Backup',
    color: '#ef4444',
    icon: 'shield',
    description: 'Verifica backup, antivirus, audit accessi e restore test',
  },
  {
    id: 'cat-hardware',
    name: 'Hardware & Postazioni',
    color: '#ec4899',
    icon: 'monitor',
    description: 'Allestimento PC, stampanti, periferiche e sostituzioni',
  },
  {
    id: 'cat-automation',
    name: 'Automazione & Script',
    color: '#14b8a6',
    icon: 'terminal',
    description: 'Script PowerShell/Bash, GPO, monitoraggio automatico',
  },
];

export function createSeedData(): DatabaseSchema {
  const today = new Date();
  const nowIso = today.toISOString();

  const sampleActivities: Activity[] = [
    {
      id: crypto.randomUUID(),
      categoryId: 'cat-support',
      description: 'Supporto utenti ufficio amministrazione e reset password Active Directory',
      notes: 'Ticket #412, #415',
      startDate: addDays(today, 0),
      endDate: addDays(today, 0),
      durationHours: 1.5,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      categoryId: 'cat-software',
      description: 'Installazione Microsoft Office 365 e configurazione Outlook su 3 nuovi portatili',
      notes: 'Reparto Commerciale',
      startDate: addDays(today, 0),
      endDate: addDays(today, 0),
      durationHours: 2.0,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      categoryId: 'cat-server-update',
      description: 'Aggiornamento sistema operativo Windows Server e riavvio pianificato nodo SRV-APP01',
      notes: 'Finestra manutenzione',
      startDate: addDays(today, -1),
      endDate: addDays(today, -1),
      durationHours: 2.5,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      categoryId: 'cat-security',
      description: 'Verifica esito backup Veeam notturni e test ripristino snapshot VM file server',
      notes: 'Esito positivo',
      startDate: addDays(today, -1),
      endDate: addDays(today, -1),
      durationHours: 1.0,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      categoryId: 'cat-network',
      description: 'Configurazione profili VPN WireGuard e verifica VLAN ospiti',
      notes: 'Sede centrale',
      startDate: addDays(today, -2),
      endDate: addDays(today, -2),
      durationHours: 3.0,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      categoryId: 'cat-hardware',
      description: 'Sostituzione SSD e migrazione postazione utente ufficio tecnico',
      notes: 'PC-TEC-09',
      startDate: addDays(today, -3),
      endDate: addDays(today, -3),
      durationHours: 2.5,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      categoryId: 'cat-server-maint',
      description: 'Manutenzione ordinaria cluster hypervisor e pulizia log IIS / database',
      notes: 'Controllo mensile',
      startDate: addDays(today, -6),
      endDate: addDays(today, -4),
      durationHours: 6.0,
      excludeWeekends: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: crypto.randomUUID(),
      categoryId: 'cat-automation',
      description: 'Sviluppo script PowerShell per inventario software automatico su dominio',
      notes: 'Repo interno IT',
      startDate: addDays(today, -7),
      endDate: addDays(today, -7),
      durationHours: 3.5,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  return {
    categories: DEFAULT_CATEGORIES,
    activities: sampleActivities,
    settings: {
      dailyTargetHours: 8,
      excludeWeekendsDefault: true,
      templates: [
        {
          id: 'tpl-1',
          label: 'Installazione Office',
          categoryId: 'cat-software',
          description: 'Installazione e attivazione suite Office 365 su postazione utente',
          durationHours: 1.0,
        },
        {
          id: 'tpl-2',
          label: 'Aggiornamento OS',
          categoryId: 'cat-server-update',
          description: 'Aggiornamento sistema operativo e patch di sicurezza',
          durationHours: 2.0,
        },
        {
          id: 'tpl-3',
          label: 'Supporto Helpdesk',
          categoryId: 'cat-support',
          description: 'Supporto utente e risoluzione ticket giornalieri',
          durationHours: 1.5,
        },
        {
          id: 'tpl-4',
          label: 'Controllo Backup',
          categoryId: 'cat-security',
          description: 'Verifica stato backup giornalieri e controllo log sicurezza',
          durationHours: 0.5,
        },
      ],
    },
    isDemoData: true,
  };
}

export function ensureDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const seed = createSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!Array.isArray(parsed.categories) || !Array.isArray(parsed.activities)) {
      throw new Error('Schema non valido');
    }
    return parsed;
  } catch {
    const seed = createSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
}

export function saveDb(data: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DATA_FILE);
}
