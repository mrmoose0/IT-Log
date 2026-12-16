import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Activity, AuthProvider, Category, DatabaseSchema, PublicUser } from '../src/types.ts';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
const LEGACY_DATA_FILE = path.join(DATA_DIR, 'activities.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const WORKSPACES_DIR = path.join(DATA_DIR, 'workspaces');

export interface StoredUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  providers: AuthProvider[];
  passwordHash?: string;
  googleId?: string;
  microsoftId?: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface SessionRecord {
  token: string;
  userId: string;
  createdAt: number;
  expiresAt: number;
}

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

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDir(path.dirname(filePath));
  const tmpFile = `${filePath}.${crypto.randomUUID().slice(0, 8)}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, filePath);
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
  } catch {
    return fallback;
  }
}

export function ensureStorage(): void {
  ensureDir(DATA_DIR);
  ensureDir(WORKSPACES_DIR);
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    providers: user.providers,
    hasPassword: Boolean(user.passwordHash),
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}

export function getUsers(): StoredUser[] {
  ensureStorage();
  const list = readJsonSafe<StoredUser[]>(USERS_FILE, []);
  return Array.isArray(list) ? list : [];
}

export function saveUsers(users: StoredUser[]): void {
  ensureStorage();
  writeJsonAtomic(USERS_FILE, users);
}

export function findUserById(id: string): StoredUser | undefined {
  return getUsers().find((u) => u.id === id);
}

export function findUserByEmail(email: string): StoredUser | undefined {
  const normalized = email.trim().toLowerCase();
  return getUsers().find((u) => u.email.toLowerCase() === normalized);
}

export function findUserByUsername(username: string): StoredUser | undefined {
  const normalized = username.trim().toLowerCase();
  return getUsers().find((u) => u.username.toLowerCase() === normalized);
}

export function findUserByOAuth(
  provider: 'google' | 'microsoft',
  providerId: string
): StoredUser | undefined {
  return getUsers().find((u) =>
    provider === 'google' ? u.googleId === providerId : u.microsoftId === providerId
  );
}

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function getSessions(): SessionRecord[] {
  ensureStorage();
  const now = Date.now();
  const list = readJsonSafe<SessionRecord[]>(SESSIONS_FILE, []);
  if (!Array.isArray(list)) return [];
  return list.filter((s) => s.expiresAt > now);
}

export function createSession(userId: string): SessionRecord {
  const sessions = getSessions();
  const now = Date.now();
  const session: SessionRecord = {
    token: crypto.randomBytes(32).toString('hex'),
    userId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  sessions.push(session);
  writeJsonAtomic(SESSIONS_FILE, sessions);
  return session;
}

export function getSessionByToken(token: string): SessionRecord | undefined {
  if (!token) return undefined;
  return getSessions().find((s) => s.token === token);
}

export function deleteSession(token: string): void {
  if (!token) return;
  const sessions = getSessions().filter((s) => s.token !== token);
  writeJsonAtomic(SESSIONS_FILE, sessions);
}

function getWorkspacePath(userId: string): string {
  // Sanitize userId for safe filesystem filename
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(WORKSPACES_DIR, `${safeId}.json`);
}

export function getUserWorkspace(userId: string): DatabaseSchema {
  ensureStorage();
  const filePath = getWorkspacePath(userId);
  if (!fs.existsSync(filePath)) {
    // If legacy single-user file exists with real user data and this is the first workspace, migrate it once
    const existingWorkspaces = fs.readdirSync(WORKSPACES_DIR).filter((f) => f.endsWith('.json'));
    if (existingWorkspaces.length === 0 && fs.existsSync(LEGACY_DATA_FILE)) {
      const legacy = readJsonSafe<DatabaseSchema | null>(LEGACY_DATA_FILE, null);
      if (legacy && Array.isArray(legacy.categories) && Array.isArray(legacy.activities) && !legacy.isDemoData) {
        writeJsonAtomic(filePath, legacy);
        try {
          fs.renameSync(LEGACY_DATA_FILE, path.join(DATA_DIR, 'activities.legacy-migrated.json'));
        } catch {
          // ignore rename failure
        }
        return legacy;
      }
    }
    const seed = createSeedData();
    writeJsonAtomic(filePath, seed);
    return seed;
  }

  const parsed = readJsonSafe<DatabaseSchema | null>(filePath, null);
  if (!parsed || !Array.isArray(parsed.categories) || !Array.isArray(parsed.activities)) {
    const seed = createSeedData();
    writeJsonAtomic(filePath, seed);
    return seed;
  }
  return parsed;
}

export function saveUserWorkspace(userId: string, data: DatabaseSchema): void {
  ensureStorage();
  writeJsonAtomic(getWorkspacePath(userId), data);
}
