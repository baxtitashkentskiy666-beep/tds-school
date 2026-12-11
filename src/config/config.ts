import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const runtimeSessionSecret = crypto.randomBytes(32).toString('hex');

export const config = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  botToken: (process.env.BOT_TOKEN || '').trim(),
  webhookUrl: (process.env.WEBHOOK_URL || '').trim(),
  webhookSecret: (process.env.WEBHOOK_SECRET || '').trim(),
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  adminId: (process.env.ADMIN_ID || '').trim(),
  adminPassword: (process.env.ADMIN_PASSWORD || '').trim(),
  adminUsername: (process.env.ADMIN_USERNAME || 'admin').trim(),
  sessionSecret: (process.env.SESSION_SECRET || '').trim() || runtimeSessionSecret,
};

export function isHttpsUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeHttpUrl(value: string): boolean {
  if (!value) return false;
  if (value.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
