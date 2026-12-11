import crypto from 'crypto';
import { Router, type Request, type Response } from 'express';
import { config, isHttpsUrl } from '../config/config.ts';
import { firestoreBotStore } from '../database/firestoreRest.ts';
import type { WebhookStatus } from '../types/school.ts';
import { bot, type TelegramUpdate } from './bot.ts';
import { telegramApi } from './telegramApi.ts';

let lastWebhookRegistration: WebhookStatus['lastWebhookRegistration'] = {
  ok: false,
  message: 'Ожидание конфигурации BOT_TOKEN и HTTPS WEBHOOK_URL',
  checkedAt: null,
};

function verifySecretToken(provided: string | string[] | undefined, expected: string): boolean {
  if (!expected || typeof provided !== 'string') return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function registerWebhookOnStartup(): Promise<WebhookStatus['lastWebhookRegistration']> {
  if (!config.botToken) {
    lastWebhookRegistration = {
      ok: false,
      message: 'BOT_TOKEN не задан в переменных окружения',
      checkedAt: new Date().toISOString(),
    };
    return lastWebhookRegistration;
  }

  if (!isHttpsUrl(config.webhookUrl)) {
    lastWebhookRegistration = {
      ok: false,
      message: 'WEBHOOK_URL должен начинаться с https:// для работы Telegram Webhook',
      checkedAt: new Date().toISOString(),
    };
    return lastWebhookRegistration;
  }

  if (!config.webhookSecret) {
    lastWebhookRegistration = {
      ok: false,
      message: 'WEBHOOK_SECRET не задан — защита X-Telegram-Bot-Api-Secret-Token обязательна',
      checkedAt: new Date().toISOString(),
    };
    return lastWebhookRegistration;
  }

  const res = await telegramApi.setWebhook(config.webhookUrl, config.webhookSecret);
  lastWebhookRegistration = {
    ok: Boolean(res.ok),
    message: res.ok
      ? 'Webhook успешно зарегистрирован в Telegram API'
      : res.description || 'Не удалось зарегистрировать Webhook',
    checkedAt: new Date().toISOString(),
  };

  if (res.ok) {
    console.log(`Telegram Webhook registered: ${config.webhookUrl}`);
  } else {
    console.warn(`Telegram Webhook registration skipped/failed: ${lastWebhookRegistration.message}`);
  }
  return lastWebhookRegistration;
}

export function getLastWebhookRegistration() {
  return lastWebhookRegistration;
}

export function createWebhookRouter(): Router {
  const router = Router();

  router.post('/webhook', async (req: Request, res: Response) => {
    const secret = req.headers['x-telegram-bot-api-secret-token'];

    if (!verifySecretToken(secret, config.webhookSecret)) {
      res.sendStatus(403);
      return;
    }

    const update = req.body as TelegramUpdate;
    if (!update || typeof update !== 'object') {
      res.sendStatus(400);
      return;
    }

    // Acknowledge Telegram immediately so updates do not time out
    res.sendStatus(200);

    try {
      if (typeof update.update_id === 'number') {
        const isNew = await firestoreBotStore.claimProcessedUpdate(update.update_id);
        if (!isNew) {
          return;
        }
      }
      await bot.handleUpdate(update);
    } catch (error) {
      console.error('Webhook error:', error);
    }
  });

  return router;
}
