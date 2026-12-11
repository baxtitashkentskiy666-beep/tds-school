import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { getLastWebhookRegistration, registerWebhookOnStartup } from '../bot/webhook.ts';
import { config, isHttpsUrl } from '../config/config.ts';
import { firestoreBotStore } from '../database/firestoreRest.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

interface AuthenticatedRequest extends Request {
  firebaseUser?: {
    uid: string;
    email?: string;
    emailVerified: boolean;
  };
}

interface StoredPasscode {
  salt: string;
  hash: string;
  claimedByUid: string;
  claimedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const PASSCODE_FILE = path.join(DATA_DIR, 'school-passcode.json');

function hashPasscode(code: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(code, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function readStoredPasscode(): Promise<StoredPasscode | null> {
  try {
    const raw = await fs.readFile(PASSCODE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoredPasscode;
    if (parsed && parsed.salt && parsed.hash) return parsed;
    return null;
  } catch {
    return null;
  }
}

async function writeStoredPasscode(record: StoredPasscode): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(PASSCODE_FILE, JSON.stringify(record, null, 2), 'utf8');
}

function createAdminUnlockToken(uid: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid,
      exp: Date.now() + 8 * 60 * 60 * 1000,
    }),
    'utf8',
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Требуется авторизация Firebase' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Токен авторизации отсутствует' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.firebaseUser = {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: Boolean(decoded.email_verified),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Недействительный или истёкший токен Firebase' });
  }
}

export function createServerRouter(): Router {
  const router = Router();

  router.get('/api/admin-code/status', async (_req: Request, res: Response) => {
    const envManaged = Boolean(config.adminAccessCode);
    const stored = envManaged ? null : await readStoredPasscode();
    res.json({
      configured: envManaged || Boolean(stored),
      envManaged,
    });
  });

  router.post(
    '/api/admin-code/claim',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!req.firebaseUser?.emailVerified) {
        res.status(403).json({ error: 'Подтвердите email аккаунта перед настройкой кода школы' });
        return;
      }

      if (config.adminAccessCode) {
        res.status(409).json({ error: 'Секретный код школы уже задан в переменных окружения сервера' });
        return;
      }

      const existing = await readStoredPasscode();
      if (existing) {
        res.status(409).json({ error: 'Секретный код школы уже настроен' });
        return;
      }

      const accessCode = typeof req.body?.accessCode === 'string' ? req.body.accessCode.trim() : '';
      if (accessCode.length < 6 || accessCode.length > 64) {
        res.status(400).json({ error: 'Секретный код должен содержать от 6 до 64 символов' });
        return;
      }

      const { salt, hash } = hashPasscode(accessCode);
      await writeStoredPasscode({
        salt,
        hash,
        claimedByUid: req.firebaseUser.uid,
        claimedAt: new Date().toISOString(),
      });

      res.json({
        unlocked: true,
        adminUnlockToken: createAdminUnlockToken(req.firebaseUser.uid),
      });
    },
  );

  router.post(
    '/api/admin-code/verify',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!req.firebaseUser?.emailVerified) {
        res.status(403).json({ error: 'Подтвердите email аккаунта для входа в панель администратора' });
        return;
      }

      const accessCode = typeof req.body?.accessCode === 'string' ? req.body.accessCode.trim() : '';
      if (!accessCode) {
        res.status(400).json({ error: 'Введите секретный код школы' });
        return;
      }

      if (config.adminAccessCode) {
        if (!timingSafeStringEqual(accessCode, config.adminAccessCode)) {
          res.status(403).json({ error: 'Неверный секретный код школы' });
          return;
        }
        res.json({
          unlocked: true,
          adminUnlockToken: createAdminUnlockToken(req.firebaseUser.uid),
        });
        return;
      }

      const stored = await readStoredPasscode();
      if (!stored) {
        res.status(404).json({ error: 'Секретный код школы ещё не настроен' });
        return;
      }

      const candidate = hashPasscode(accessCode, stored.salt);
      if (!timingSafeStringEqual(candidate.hash, stored.hash)) {
        res.status(403).json({ error: 'Неверный секретный код школы' });
        return;
      }

      res.json({
        unlocked: true,
        adminUnlockToken: createAdminUnlockToken(req.firebaseUser.uid),
      });
    },
  );

  router.get(
    '/api/webhook/status',
    requireFirebaseAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const processedUpdatesCount = await firestoreBotStore.getProcessedUpdatesCount();
      res.json({
        botConfigured: Boolean(config.botToken),
        webhookUrl: config.webhookUrl,
        webhookHttpsValid: isHttpsUrl(config.webhookUrl),
        secretConfigured: Boolean(config.webhookSecret),
        lastWebhookRegistration: getLastWebhookRegistration(),
        processedUpdatesCount,
      });
    },
  );

  router.post(
    '/api/webhook/register',
    requireFirebaseAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      const result = await registerWebhookOnStartup();
      res.json({ registration: result });
    },
  );

  return router;
}
