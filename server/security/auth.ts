import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { appSettings, masters, objects } from '../db/schema.ts';
import { ADMIN_SUPPORT_HINT } from '../../shared/constants.ts';

const JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export const MASTER_COOKIE_NAME = 'vm_master_session';
export const ADMIN_COOKIE_NAME = 'vm_admin_session';

export interface MasterJwtPayload {
  role: 'master';
  masterId: number;
}

export interface AdminJwtPayload {
  role: 'admin';
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('8')) {
    return `+7${digits.slice(1)}`;
  }
  if (digits.length === 10 && digits.startsWith('9')) {
    return `+7${digits}`;
  }
  if (digits.length >= 10) {
    return `+${digits}`;
  }
  return raw.trim();
}

export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(secret: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(secret, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function generateRandomSlug(length = 8): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function generateAccessCode(): string {
  const words = ['volt', 'amper', 'ohm', 'spark', 'cable', 'phase', 'shield', 'relay'];
  const word = words[crypto.randomInt(words.length)];
  const num = crypto.randomInt(1000, 9999);
  return `${word}-${num}`;
}

export function signMasterToken(masterId: number): string {
  const payload: MasterJwtPayload = { role: 'master', masterId };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '60d' });
}

export function signAdminToken(): string {
  const payload: AdminJwtPayload = { role: 'admin' };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '12h' });
}

export function setSessionCookie(res: Response, req: Request, name: string, token: string, maxAgeMs: number): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  if (isHttps) {
    res.cookie(name, token, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      maxAge: maxAgeMs,
      path: '/',
    });
  } else {
    res.cookie(name, token, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      maxAge: maxAgeMs,
      path: '/',
    });
  }
}

export function clearSessionCookie(res: Response, req: Request, name: string): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  res.clearCookie(name, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  });
}

// Simple sliding-window rate limiter to protect login / admin routes against brute-force
const attemptBuckets = new Map<string, number[]>();

export function rateLimit(maxAttempts: number, windowMs: number, keyPrefix: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const history = (attemptBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxAttempts) {
      res.status(429).json({
        error: 'Слишком много попыток входа. Подождите пару минут и попробуйте снова.',
      });
      return;
    }
    history.push(now);
    attemptBuckets.set(key, history);
    next();
  };
}

/**
 * CSRF safeguard for cookie-authenticated mutations: requires custom X-Requested-With header.
 */
export function requireCsrfHeader(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }
  const xrw = req.headers['x-requested-with'];
  if (xrw !== 'VoltMaster') {
    res.status(403).json({ error: 'Отсутствует заголовок безопасности запроса' });
    return;
  }
  next();
}

export interface AuthedMasterRequest extends Request {
  masterId?: number;
}

export function requireMasterAuth(req: AuthedMasterRequest, res: Response, next: NextFunction): void {
  const token = req.cookies?.[MASTER_COOKIE_NAME];
  if (!token || typeof token !== 'string') {
    res.status(401).json({ error: 'Требуется вход в кабинет мастера' });
    return;
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as MasterJwtPayload;
    if (decoded.role !== 'master' || !decoded.masterId) {
      res.status(401).json({ error: 'Недействительная сессия мастера' });
      return;
    }
    req.masterId = decoded.masterId;
    next();
  } catch {
    res.status(401).json({ error: 'Сессия истекла, войдите заново' });
  }
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.[ADMIN_COOKIE_NAME];
  if (!token || typeof token !== 'string') {
    res.status(401).json({ error: 'Требуется вход администратора' });
    return;
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AdminJwtPayload;
    if (decoded.role !== 'admin') {
      res.status(401).json({ error: 'Нет прав администратора' });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: 'Сессия администратора истекла' });
  }
}

/**
 * Subscription & Eternal QR Code rule:
 * - Never blocks existing public QR passport pages (/o/[short_slug]).
 * - Only blocks creating new objects or uploading new media/materials when blocked or expired beyond free limit.
 */
export async function evaluateMasterWriteAccess(masterId: number, isCreatingNewObject = false): Promise<{
  canWrite: boolean;
  reason: string | null;
}> {
  const master = await db.query.masters.findFirst({
    where: eq(masters.id, masterId),
  });
  if (!master) {
    return { canWrite: false, reason: 'Профиль мастера не найден.' };
  }
  if (master.isBlocked) {
    return {
      canWrite: false,
      reason: `Аккаунт временно ограничен. ${ADMIN_SUPPORT_HINT}`,
    };
  }

  const now = new Date();
  const hasActiveSub = Boolean(master.subscriptionUntil && new Date(master.subscriptionUntil) > now);
  if (hasActiveSub) {
    return { canWrite: true, reason: null };
  }

  const masterObjects = await db
    .select({ id: objects.id })
    .from(objects)
    .where(eq(objects.masterId, masterId));

  if (isCreatingNewObject && masterObjects.length >= master.freeObjectsLimit) {
    return {
      canWrite: false,
      reason: `Достигнут бесплатный лимит (${master.freeObjectsLimit} объекта) и подписка не активна. Уже созданные QR-паспорта работают вечно! ${ADMIN_SUPPORT_HINT}`,
    };
  }

  if (!isCreatingNewObject && masterObjects.length > master.freeObjectsLimit) {
    return {
      canWrite: false,
      reason: `Подписка закончилась. Уже созданные QR-страницы клиентов продолжают работать без ограничений, но загрузка новых фото и материалов временно приостановлена. ${ADMIN_SUPPORT_HINT}`,
    };
  }

  return { canWrite: true, reason: null };
}

export async function isAdminConfigured(): Promise<{
  mode: 'env' | 'claimed' | 'unclaimed';
}> {
  if (process.env.ADMIN_MASTER_KEY && process.env.ADMIN_MASTER_KEY.trim().length > 0) {
    return { mode: 'env' };
  }
  const saved = await db.query.appSettings.findFirst({
    where: eq(appSettings.key, 'admin_key_hash'),
  });
  return { mode: saved ? 'claimed' : 'unclaimed' };
}

export async function verifyAdminKey(candidate: string): Promise<boolean> {
  const envKey = process.env.ADMIN_MASTER_KEY?.trim();
  if (envKey && envKey.length > 0) {
    const a = Buffer.from(candidate);
    const b = Buffer.from(envKey);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  const saved = await db.query.appSettings.findFirst({
    where: eq(appSettings.key, 'admin_key_hash'),
  });
  if (!saved) return false;
  return verifySecret(candidate, saved.value);
}
