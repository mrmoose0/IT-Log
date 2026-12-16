import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import {
  findUserByEmail,
  findUserByOAuth,
  findUserByUsername,
  getUsers,
  getUserWorkspace,
  saveUsers,
  type StoredUser,
} from './store.ts';
import type { AuthProvidersStatus } from '../src/types.ts';

export const SESSION_COOKIE_NAME = 'itlog_session';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const forwarded = req.headers['x-forwarded-proto'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim().toLowerCase() === 'https';
  }
  return false;
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = 30 * 24 * 60 * 60;
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function getOAuthProvidersStatus(): AuthProvidersStatus {
  return {
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    microsoft: Boolean(process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET),
  };
}

export function getBaseUrl(req: Request): string {
  if (process.env.APP_BASE_URL) {
    return process.env.APP_BASE_URL.replace(/\/+$/, '');
  }
  const proto = isHttpsRequest(req) ? 'https' : 'http';
  const forwardedHost = req.headers['x-forwarded-host'];
  const host =
    (typeof forwardedHost === 'string' && forwardedHost.split(',')[0].trim()) ||
    req.get('host') ||
    `localhost:${process.env.PORT || 3001}`;
  return `${proto}://${host}`;
}

interface PendingOAuthState {
  provider: 'google' | 'microsoft';
  codeVerifier: string;
  createdAt: number;
}

const pendingOAuthStates = new Map<string, PendingOAuthState>();

export function createOAuthState(provider: 'google' | 'microsoft'): {
  state: string;
  codeVerifier: string;
  codeChallenge: string;
} {
  // Purge stale entries (> 10 minutes)
  const cutoff = Date.now() - 10 * 60 * 1000;
  for (const [k, v] of pendingOAuthStates.entries()) {
    if (v.createdAt < cutoff) pendingOAuthStates.delete(k);
  }

  const state = crypto.randomBytes(24).toString('hex');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

  pendingOAuthStates.set(state, {
    provider,
    codeVerifier,
    createdAt: Date.now(),
  });

  return { state, codeVerifier, codeChallenge };
}

export function consumeOAuthState(
  state: string,
  expectedProvider: 'google' | 'microsoft'
): PendingOAuthState | null {
  const entry = pendingOAuthStates.get(state);
  if (!entry) return null;
  pendingOAuthStates.delete(state);
  if (entry.provider !== expectedProvider) return null;
  if (Date.now() - entry.createdAt > 10 * 60 * 1000) return null;
  return entry;
}

function generateUniqueUsername(base: string): string {
  const sanitized =
    base
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '.')
      .replace(/\.+/g, '.')
      .replace(/^\.|\.$/g, '') || 'utente';

  let candidate = sanitized;
  let counter = 1;
  while (findUserByUsername(candidate)) {
    candidate = `${sanitized}${counter}`;
    counter++;
  }
  return candidate;
}

export function upsertOAuthUser(params: {
  provider: 'google' | 'microsoft';
  providerId: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
}): StoredUser {
  const { provider, providerId, email, displayName, avatarUrl } = params;
  const now = new Date().toISOString();
  const users = getUsers();

  let existing = findUserByOAuth(provider, providerId) || findUserByEmail(email);

  if (existing) {
    const idx = users.findIndex((u) => u.id === existing!.id);
    const providers = new Set(existing.providers);
    providers.add(provider);

    const updated: StoredUser = {
      ...existing,
      displayName: existing.displayName || displayName || email.split('@')[0],
      avatarUrl: avatarUrl || existing.avatarUrl,
      providers: Array.from(providers),
      googleId: provider === 'google' ? providerId : existing.googleId,
      microsoftId: provider === 'microsoft' ? providerId : existing.microsoftId,
      lastLoginAt: now,
    };
    users[idx] = updated;
    saveUsers(users);
    getUserWorkspace(updated.id);
    return updated;
  }

  const emailLocalPart = email.split('@')[0] || displayName || 'utente';
  const newUser: StoredUser = {
    id: `usr-${crypto.randomUUID()}`,
    username: generateUniqueUsername(emailLocalPart),
    email: email.trim().toLowerCase(),
    displayName: displayName?.trim() || emailLocalPart,
    avatarUrl,
    providers: [provider],
    googleId: provider === 'google' ? providerId : undefined,
    microsoftId: provider === 'microsoft' ? providerId : undefined,
    createdAt: now,
    lastLoginAt: now,
  };

  users.push(newUser);
  saveUsers(users);
  getUserWorkspace(newUser.id);
  return newUser;
}
