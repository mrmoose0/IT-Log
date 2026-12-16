export type CategoryIconName =
  | 'headphones'
  | 'download'
  | 'server'
  | 'refresh-cw'
  | 'network'
  | 'shield'
  | 'monitor'
  | 'terminal'
  | 'wrench'
  | 'database'
  | 'cloud'
  | 'cpu'
  | 'mail'
  | 'hard-drive';

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: CategoryIconName;
  description?: string;
}

export interface Activity {
  id: string;
  categoryId: string;
  description: string;
  notes?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  durationHours: number; // Step 0.5
  excludeWeekends?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityTemplate {
  id: string;
  label: string;
  categoryId: string;
  description: string;
  durationHours: number;
}

export interface AppSettings {
  dailyTargetHours: number;
  excludeWeekendsDefault: boolean;
  templates: ActivityTemplate[];
}

export interface DatabaseSchema {
  categories: Category[];
  activities: Activity[];
  settings: AppSettings;
  isDemoData?: boolean;
}

export type AuthProvider = 'local' | 'google' | 'microsoft';

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  providers: AuthProvider[];
  hasPassword: boolean;
  createdAt: string;
  lastLoginAt: string;
}

export interface AuthProvidersStatus {
  google: boolean;
  microsoft: boolean;
}

export interface AuthMeResponse {
  user: PublicUser | null;
  providers: AuthProvidersStatus;
}
