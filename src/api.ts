import type { Activity, AppSettings, Category, DatabaseSchema } from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Errore richiesta (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getData: () => request<DatabaseSchema>('/api/data'),

  createActivity: (payload: Omit<Activity, 'id' | 'createdAt' | 'updatedAt'> | Omit<Activity, 'id' | 'createdAt' | 'updatedAt'>[]) =>
    request<Activity | Activity[]>('/api/activities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateActivity: (id: string, payload: Partial<Activity>) =>
    request<Activity>(`/api/activities/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteActivity: (id: string) =>
    request<{ deleted: string }>(`/api/activities/${id}`, {
      method: 'DELETE',
    }),

  bulkDeleteActivities: (ids: string[]) =>
    request<{ deletedCount: number }>('/api/activities/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),

  createCategory: (payload: Omit<Category, 'id'>) =>
    request<Category>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCategory: (id: string, payload: Partial<Category>) =>
    request<Category>(`/api/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteCategory: (id: string, reassignTo?: string) => {
    const qs = reassignTo ? `?reassignTo=${encodeURIComponent(reassignTo)}` : '';
    return request<{ deleted: string }>(`/api/categories/${id}${qs}`, {
      method: 'DELETE',
    });
  },

  updateSettings: (payload: Partial<AppSettings>) =>
    request<AppSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  clearDemo: () =>
    request<DatabaseSchema>('/api/clear-demo', {
      method: 'POST',
    }),

  resetDemo: () =>
    request<DatabaseSchema>('/api/reset-demo', {
      method: 'POST',
    }),

  importBackup: (data: DatabaseSchema) =>
    request<DatabaseSchema>('/api/import', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};
