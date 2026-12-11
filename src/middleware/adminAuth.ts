import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { config } from '../config/config.ts';
import { db } from '../database/db.ts';

export interface AdminTokenPayload {
  username: string;
  iat: number;
  exp: number;
}

export interface AdminRequest extends Request {
  adminUser?: AdminTokenPayload;
}

function sha256Equal(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const bufB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signAdminToken(username: string): string {
  const now = Date.now();
  const payload: AdminTokenPayload = {
    username,
    iat: now,
    exp: now + 12 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as AdminTokenPayload;
    if (!payload.username || !payload.exp || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function getAuthConfigurationStatus() {
  if (config.adminPassword) {
    return { configured: true, envManaged: true, username: config.adminUsername };
  }
  const stored = await db.getAdminCredential();
  if (stored) {
    return { configured: true, envManaged: false, username: stored.username };
  }
  return { configured: false, envManaged: false, username: config.adminUsername };
}

export async function verifyAdminCredentials(
  username: string,
  password: string,
): Promise<boolean> {
  if (config.adminPassword) {
    return (
      sha256Equal(username.trim(), config.adminUsername) &&
      sha256Equal(password, config.adminPassword)
    );
  }
  const stored = await db.getAdminCredential();
  if (!stored) return false;
  return (
    sha256Equal(username.trim(), stored.username) &&
    verifyPasswordHash(password, stored.passwordHash)
  );
}

export function requireAdminAuth(
  req: AdminRequest,
  res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Требуется авторизация администратора' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Сессия истекла или недействительна' });
    return;
  }
  req.adminUser = payload;
  next();
}
