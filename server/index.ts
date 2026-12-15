import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createSeedData, ensureDb, saveDb } from './store.ts';
import type { Activity, Category, DatabaseSchema } from '../src/types.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/data', (_req, res) => {
  const db = ensureDb();
  res.json(db);
});

app.post('/api/activities', (req, res) => {
  const db = ensureDb();
  const payload = req.body;
  const items: Partial<Activity>[] = Array.isArray(payload) ? payload : [payload];
  const now = new Date().toISOString();

  const created: Activity[] = [];
  for (const item of items) {
    if (!item.categoryId || !item.description || !item.startDate) {
      res.status(400).json({ error: 'Campi obbligatori mancanti (categoria, descrizione, data).' });
      return;
    }
    const duration = Number(item.durationHours);
    if (!Number.isFinite(duration) || duration <= 0) {
      res.status(400).json({ error: 'La durata deve essere maggiore di 0.' });
      return;
    }
    const startDate = String(item.startDate);
    const endDate = item.endDate ? String(item.endDate) : startDate;

    const activity: Activity = {
      id: crypto.randomUUID(),
      categoryId: String(item.categoryId),
      description: String(item.description).trim(),
      notes: item.notes ? String(item.notes).trim() : undefined,
      startDate: startDate <= endDate ? startDate : endDate,
      endDate: startDate <= endDate ? endDate : startDate,
      durationHours: Math.round(duration * 2) / 2,
      excludeWeekends: Boolean(item.excludeWeekends),
      createdAt: now,
      updatedAt: now,
    };
    created.push(activity);
    db.activities.unshift(activity);
  }

  db.isDemoData = false;
  saveDb(db);
  res.status(201).json(Array.isArray(payload) ? created : created[0]);
});

app.put('/api/activities/:id', (req, res) => {
  const db = ensureDb();
  const { id } = req.params;
  const idx = db.activities.findIndex((a) => a.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Attività non trovata.' });
    return;
  }

  const current = db.activities[idx];
  const body = req.body as Partial<Activity>;
  const startDate = body.startDate ?? current.startDate;
  const endDate = body.endDate ?? current.endDate;
  const duration = body.durationHours !== undefined ? Number(body.durationHours) : current.durationHours;

  if (!Number.isFinite(duration) || duration <= 0) {
    res.status(400).json({ error: 'Durata non valida.' });
    return;
  }

  const updated: Activity = {
    ...current,
    categoryId: body.categoryId ?? current.categoryId,
    description: body.description !== undefined ? body.description.trim() : current.description,
    notes: body.notes !== undefined ? (body.notes.trim() || undefined) : current.notes,
    startDate: startDate <= endDate ? startDate : endDate,
    endDate: startDate <= endDate ? endDate : startDate,
    durationHours: Math.round(duration * 2) / 2,
    excludeWeekends: body.excludeWeekends !== undefined ? Boolean(body.excludeWeekends) : current.excludeWeekends,
    updatedAt: new Date().toISOString(),
  };

  db.activities[idx] = updated;
  db.isDemoData = false;
  saveDb(db);
  res.json(updated);
});

app.delete('/api/activities/:id', (req, res) => {
  const db = ensureDb();
  const { id } = req.params;
  const before = db.activities.length;
  db.activities = db.activities.filter((a) => a.id !== id);
  if (db.activities.length === before) {
    res.status(404).json({ error: 'Attività non trovata.' });
    return;
  }
  db.isDemoData = false;
  saveDb(db);
  res.json({ deleted: id });
});

app.post('/api/activities/bulk-delete', (req, res) => {
  const db = ensureDb();
  const ids = Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : [];
  const idSet = new Set(ids);
  db.activities = db.activities.filter((a) => !idSet.has(a.id));
  db.isDemoData = false;
  saveDb(db);
  res.json({ deletedCount: ids.length });
});

app.post('/api/categories', (req, res) => {
  const db = ensureDb();
  const body = req.body as Partial<Category>;
  if (!body.name || !body.name.trim()) {
    res.status(400).json({ error: 'Il nome della categoria è obbligatorio.' });
    return;
  }
  const newCat: Category = {
    id: `cat-${crypto.randomUUID().slice(0, 8)}`,
    name: body.name.trim(),
    color: body.color || '#6366f1',
    icon: body.icon || 'wrench',
    description: body.description?.trim() || undefined,
  };
  db.categories.push(newCat);
  saveDb(db);
  res.status(201).json(newCat);
});

app.put('/api/categories/:id', (req, res) => {
  const db = ensureDb();
  const { id } = req.params;
  const idx = db.categories.findIndex((c) => c.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Categoria non trovata.' });
    return;
  }
  const current = db.categories[idx];
  const body = req.body as Partial<Category>;
  const updated: Category = {
    ...current,
    name: body.name !== undefined ? body.name.trim() : current.name,
    color: body.color ?? current.color,
    icon: body.icon ?? current.icon,
    description: body.description !== undefined ? (body.description.trim() || undefined) : current.description,
  };
  db.categories[idx] = updated;
  saveDb(db);
  res.json(updated);
});

app.delete('/api/categories/:id', (req, res) => {
  const db = ensureDb();
  const { id } = req.params;
  const reassignTo = req.query.reassignTo ? String(req.query.reassignTo) : undefined;

  if (db.categories.length <= 1) {
    res.status(400).json({ error: 'Deve rimanere almeno una categoria.' });
    return;
  }

  const usedCount = db.activities.filter((a) => a.categoryId === id).length;
  if (usedCount > 0) {
    if (!reassignTo || reassignTo === id) {
      res.status(400).json({
        error: `Questa categoria è usata da ${usedCount} attività. Seleziona una categoria di destinazione prima di eliminarla.`,
      });
      return;
    }
    db.activities = db.activities.map((a) =>
      a.categoryId === id ? { ...a, categoryId: reassignTo, updatedAt: new Date().toISOString() } : a
    );
  }

  db.categories = db.categories.filter((c) => c.id !== id);
  db.settings.templates = db.settings.templates.filter((t) => t.categoryId !== id);
  saveDb(db);
  res.json({ deleted: id, reassignedTo: reassignTo ?? null });
});

app.put('/api/settings', (req, res) => {
  const db = ensureDb();
  db.settings = {
    ...db.settings,
    ...req.body,
  };
  saveDb(db);
  res.json(db.settings);
});

app.post('/api/clear-demo', (_req, res) => {
  const db = ensureDb();
  db.activities = [];
  db.isDemoData = false;
  saveDb(db);
  res.json(db);
});

app.post('/api/reset-demo', (_req, res) => {
  const seed = createSeedData();
  saveDb(seed);
  res.json(seed);
});

app.post('/api/import', (req, res) => {
  const incoming = req.body as Partial<DatabaseSchema>;
  if (!Array.isArray(incoming.categories) || !Array.isArray(incoming.activities)) {
    res.status(400).json({ error: 'File di backup non valido.' });
    return;
  }
  const current = ensureDb();
  const nextDb: DatabaseSchema = {
    categories: incoming.categories,
    activities: incoming.activities,
    settings: incoming.settings ?? current.settings,
    isDemoData: false,
  };
  saveDb(nextDb);
  res.json(nextDb);
});

const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const HOST = process.env.HOST || '0.0.0.0';
const server = app.listen(PORT, HOST, () => {
  ensureDb();
  console.log(`IT Log API server in ascolto su http://${HOST}:${PORT}`);
});

function shutdown(signal: string) {
  console.log(`Ricevuto ${signal}, chiusura server...`);
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
