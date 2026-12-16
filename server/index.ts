import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  createSeedData,
  createSession,
  deleteSession,
  ensureStorage,
  findUserByEmail,
  findUserById,
  findUserByUsername,
  getSessionByToken,
  getUsers,
  getUserWorkspace,
  saveUsers,
  saveUserWorkspace,
  toPublicUser,
  type StoredUser,
} from './store.ts';
import {
  clearSessionCookie,
  consumeOAuthState,
  createOAuthState,
  getBaseUrl,
  getOAuthProvidersStatus,
  hashPassword,
  parseCookies,
  SESSION_COOKIE_NAME,
  setSessionCookie,
  upsertOAuthUser,
  verifyPassword,
} from './auth.ts';
import type { Activity, Category, DatabaseSchema } from '../src/types.ts';

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
  authToken?: string;
}

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));

function resolveRequestAuth(req: AuthenticatedRequest): void {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return;
  const session = getSessionByToken(token);
  if (!session) return;
  const user = findUserById(session.userId);
  if (!user) return;
  req.authUser = user;
  req.authToken = token;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  resolveRequestAuth(req);
  if (!req.authUser) {
    res.status(401).json({ error: 'Accesso richiesto. Effettua il login.' });
    return;
  }
  next();
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

/* ---------------- AUTH ENDPOINTS ---------------- */

app.get('/api/auth/me', (req: AuthenticatedRequest, res) => {
  resolveRequestAuth(req);
  res.json({
    user: req.authUser ? toPublicUser(req.authUser) : null,
    providers: getOAuthProvidersStatus(),
  });
});

app.post('/api/auth/register', (req, res) => {
  const { username, email, displayName, password } = req.body as {
    username?: string;
    email?: string;
    displayName?: string;
    password?: string;
  };

  const cleanUsername = (username || '').trim().toLowerCase();
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanName = (displayName || '').trim();

  if (!cleanUsername || !/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
    res.status(400).json({
      error: 'Nome utente non valido (3-32 caratteri: lettere, numeri, punto, trattino o underscore).',
    });
    return;
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Inserisci un indirizzo email valido.' });
    return;
  }
  if (!password || password.length < 6) {
    res.status(400).json({ error: 'La password deve contenere almeno 6 caratteri.' });
    return;
  }
  if (findUserByUsername(cleanUsername)) {
    res.status(409).json({ error: 'Questo nome utente è già registrato.' });
    return;
  }
  if (findUserByEmail(cleanEmail)) {
    res.status(409).json({ error: 'Questa email è già associata a un account.' });
    return;
  }

  const now = new Date().toISOString();
  const newUser: StoredUser = {
    id: `usr-${crypto.randomUUID()}`,
    username: cleanUsername,
    email: cleanEmail,
    displayName: cleanName || cleanUsername,
    providers: ['local'],
    passwordHash: hashPassword(password),
    createdAt: now,
    lastLoginAt: now,
  };

  const users = getUsers();
  users.push(newUser);
  saveUsers(users);
  getUserWorkspace(newUser.id);

  const session = createSession(newUser.id);
  setSessionCookie(req, res, session.token);
  res.status(201).json({ user: toPublicUser(newUser) });
});

app.post('/api/auth/login', (req, res) => {
  const { identifier, password } = req.body as {
    identifier?: string;
    password?: string;
  };

  const cleanId = (identifier || '').trim().toLowerCase();
  if (!cleanId || !password) {
    res.status(400).json({ error: 'Inserisci nome utente/email e password.' });
    return;
  }

  const user = cleanId.includes('@') ? findUserByEmail(cleanId) : findUserByUsername(cleanId);
  if (!user) {
    res.status(401).json({ error: 'Credenziali non valide.' });
    return;
  }
  if (!user.passwordHash) {
    res.status(401).json({
      error: `Questo account usa l’accesso esterno (${user.providers.join(' / ')}). Accedi tramite il relativo pulsante oppure imposta una password dal profilo.`,
    });
    return;
  }
  if (!verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Credenziali non valide.' });
    return;
  }

  const users = getUsers();
  const idx = users.findIndex((u) => u.id === user.id);
  const now = new Date().toISOString();
  if (idx !== -1) {
    users[idx] = { ...users[idx], lastLoginAt: now };
    saveUsers(users);
    user.lastLoginAt = now;
  }

  const session = createSession(user.id);
  setSessionCookie(req, res, session.token);
  res.json({ user: toPublicUser(user) });
});

app.post('/api/auth/logout', (req: AuthenticatedRequest, res) => {
  resolveRequestAuth(req);
  if (req.authToken) {
    deleteSession(req.authToken);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.put('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const { displayName, currentPassword, newPassword } = req.body as {
    displayName?: string;
    currentPassword?: string;
    newPassword?: string;
  };

  const users = getUsers();
  const idx = users.findIndex((u) => u.id === user.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Utente non trovato.' });
    return;
  }

  const updated = { ...users[idx] };

  if (displayName !== undefined) {
    const clean = displayName.trim();
    if (!clean) {
      res.status(400).json({ error: 'Il nome visualizzato non può essere vuoto.' });
      return;
    }
    updated.displayName = clean;
  }

  if (newPassword !== undefined && newPassword !== '') {
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'La nuova password deve avere almeno 6 caratteri.' });
      return;
    }
    if (updated.passwordHash && !verifyPassword(currentPassword || '', updated.passwordHash)) {
      res.status(400).json({ error: 'La password attuale non è corretta.' });
      return;
    }
    updated.passwordHash = hashPassword(newPassword);
    if (!updated.providers.includes('local')) {
      updated.providers = [...updated.providers, 'local'];
    }
  }

  users[idx] = updated;
  saveUsers(users);
  res.json({ user: toPublicUser(updated) });
});

/* ---------------- GOOGLE OAUTH 2.0 ---------------- */

app.get('/api/auth/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    res.redirect('/?authError=' + encodeURIComponent('Accesso Google non configurato sul server.'));
    return;
  }

  const { state, codeChallenge } = createOAuthState('google');
  const redirectUri = `${getBaseUrl(req)}/api/auth/google/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });

  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

app.get('/api/auth/google/callback', async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const oauthError = typeof req.query.error === 'string' ? req.query.error : '';

  if (oauthError || !code || !state || !clientId || !clientSecret) {
    res.redirect('/?authError=' + encodeURIComponent('Accesso con Google annullato o non valido.'));
    return;
  }

  const pending = consumeOAuthState(state, 'google');
  if (!pending) {
    res.redirect('/?authError=' + encodeURIComponent('Sessione OAuth Google scaduta. Riprova.'));
    return;
  }

  try {
    const redirectUri = `${getBaseUrl(req)}/api/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        code_verifier: pending.codeVerifier,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      throw new Error('Scambio token Google fallito');
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw new Error('Access token Google mancante');
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!profileRes.ok) {
      throw new Error('Impossibile leggere profilo Google');
    }
    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      name?: string;
      picture?: string;
    };

    if (!profile.sub || !profile.email) {
      throw new Error('Dati email Google mancanti');
    }

    const user = upsertOAuthUser({
      provider: 'google',
      providerId: profile.sub,
      email: profile.email,
      displayName: profile.name || profile.email.split('@')[0],
      avatarUrl: profile.picture,
    });

    const session = createSession(user.id);
    setSessionCookie(req, res, session.token);
    res.redirect('/');
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Errore autenticazione Google';
    res.redirect('/?authError=' + encodeURIComponent(msg));
  }
});

/* ---------------- MICROSOFT ENTRA ID OAUTH 2.0 ---------------- */

app.get('/api/auth/microsoft', (req, res) => {
  const clientId = process.env.MICROSOFT_CLIENT_ID;
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    res.redirect('/?authError=' + encodeURIComponent('Accesso Microsoft non configurato sul server.'));
    return;
  }

  const tenant = process.env.MICROSOFT_TENANT_ID || 'common';
  const { state, codeChallenge } = createOAuthState('microsoft');
  const redirectUri = `${getBaseUrl(req)}/api/auth/microsoft/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    response_mode: 'query',
    scope: 'openid profile email User.Read',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });

  res.redirect(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize?${params.toString()}`);
});

app.get('/api/auth/microsoft/callback', async (req, res) => {
  const clientId = process.env.MICROSOFT_CLIENT_ID;
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET;
  const tenant = process.env.MICROSOFT_TENANT_ID || 'common';
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const oauthError = typeof req.query.error === 'string' ? req.query.error : '';

  if (oauthError || !code || !state || !clientId || !clientSecret) {
    res.redirect('/?authError=' + encodeURIComponent('Accesso con Microsoft annullato o non valido.'));
    return;
  }

  const pending = consumeOAuthState(state, 'microsoft');
  if (!pending) {
    res.redirect('/?authError=' + encodeURIComponent('Sessione OAuth Microsoft scaduta. Riprova.'));
    return;
  }

  try {
    const redirectUri = `${getBaseUrl(req)}/api/auth/microsoft/callback`;
    const tokenRes = await fetch(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        code_verifier: pending.codeVerifier,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        scope: 'openid profile email User.Read',
      }),
    });

    if (!tokenRes.ok) {
      throw new Error('Scambio token Microsoft fallito');
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw new Error('Access token Microsoft mancante');
    }

    const meRes = await fetch('https://graph.microsoft.com/v1.0/me', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!meRes.ok) {
      throw new Error('Impossibile leggere profilo Microsoft');
    }
    const profile = (await meRes.json()) as {
      id?: string;
      mail?: string;
      userPrincipalName?: string;
      displayName?: string;
    };

    const email = profile.mail || profile.userPrincipalName;
    if (!profile.id || !email) {
      throw new Error('Dati email Microsoft mancanti');
    }

    const user = upsertOAuthUser({
      provider: 'microsoft',
      providerId: profile.id,
      email,
      displayName: profile.displayName || email.split('@')[0],
    });

    const session = createSession(user.id);
    setSessionCookie(req, res, session.token);
    res.redirect('/');
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Errore autenticazione Microsoft';
    res.redirect('/?authError=' + encodeURIComponent(msg));
  }
});

/* ---------------- USER-SCOPED WORKSPACE ENDPOINTS ---------------- */

app.get('/api/data', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getUserWorkspace(req.authUser!.id);
  res.json(db);
});

app.post('/api/activities', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const db = getUserWorkspace(userId);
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
  saveUserWorkspace(userId, db);
  res.status(201).json(Array.isArray(payload) ? created : created[0]);
});

app.put('/api/activities/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const db = getUserWorkspace(userId);
  const id = String(req.params.id);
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
  saveUserWorkspace(userId, db);
  res.json(updated);
});

app.delete('/api/activities/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const db = getUserWorkspace(userId);
  const id = String(req.params.id);
  const before = db.activities.length;
  db.activities = db.activities.filter((a) => a.id !== id);
  if (db.activities.length === before) {
    res.status(404).json({ error: 'Attività non trovata.' });
    return;
  }
  db.isDemoData = false;
  saveUserWorkspace(userId, db);
  res.json({ deleted: id });
});

app.post('/api/activities/bulk-delete', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const db = getUserWorkspace(userId);
  const ids = Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : [];
  const idSet = new Set(ids);
  db.activities = db.activities.filter((a) => !idSet.has(a.id));
  db.isDemoData = false;
  saveUserWorkspace(userId, db);
  res.json({ deletedCount: ids.length });
});

app.post('/api/categories', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const db = getUserWorkspace(userId);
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
  saveUserWorkspace(userId, db);
  res.status(201).json(newCat);
});

app.put('/api/categories/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const db = getUserWorkspace(userId);
  const id = String(req.params.id);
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
  saveUserWorkspace(userId, db);
  res.json(updated);
});

app.delete('/api/categories/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const db = getUserWorkspace(userId);
  const id = String(req.params.id);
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
  saveUserWorkspace(userId, db);
  res.json({ deleted: id, reassignedTo: reassignTo ?? null });
});

app.put('/api/settings', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const db = getUserWorkspace(userId);
  db.settings = {
    ...db.settings,
    ...req.body,
  };
  saveUserWorkspace(userId, db);
  res.json(db.settings);
});

app.post('/api/clear-demo', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const db = getUserWorkspace(userId);
  db.activities = [];
  db.isDemoData = false;
  saveUserWorkspace(userId, db);
  res.json(db);
});

app.post('/api/reset-demo', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const seed = createSeedData();
  saveUserWorkspace(userId, seed);
  res.json(seed);
});

app.post('/api/import', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const incoming = req.body as Partial<DatabaseSchema>;
  if (!Array.isArray(incoming.categories) || !Array.isArray(incoming.activities)) {
    res.status(400).json({ error: 'File di backup non valido.' });
    return;
  }
  const current = getUserWorkspace(userId);
  const nextDb: DatabaseSchema = {
    categories: incoming.categories,
    activities: incoming.activities,
    settings: incoming.settings ?? current.settings,
    isDemoData: false,
  };
  saveUserWorkspace(userId, nextDb);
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
  ensureStorage();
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
