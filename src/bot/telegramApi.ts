import { config, isHttpsUrl } from '../config/config.ts';
import type { InlineButton } from '../types/school.ts';

export interface BotReplyCollector {
  messages: Array<{
    id: string;
    text: string;
    photoUrl?: string;
    buttons?: InlineButton[][];
    timestamp: string;
  }>;
}

export interface ReplyContext {
  chatId: string;
  messageId?: number;
  callbackQueryId?: string;
  collector?: BotReplyCollector;
}

async function callTelegramMethod<T = unknown>(
  method: string,
  payload: Record<string, unknown>,
): Promise<{ ok: boolean; result?: T; description?: string }> {
  if (!config.botToken) {
    return { ok: false, description: 'BOT_TOKEN не настроен в переменных окружения' };
  }
  const url = `https://api.telegram.org/bot${config.botToken}/${method}`;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await response.json()) as {
      ok: boolean;
      result?: T;
      description?: string;
    };
    if (!data.ok) {
      console.error(`Telegram API ${method} error:`, data.description);
    }
    return data;
  } catch (error) {
    console.error(`Telegram API ${method} request failed:`, error);
    return {
      ok: false,
      description: error instanceof Error ? error.message : 'Network error',
    };
  }
}

export const telegramApi = {
  async setWebhook(webhookUrl: string, secretToken: string) {
    if (!isHttpsUrl(webhookUrl)) {
      return {
        ok: false,
        description: 'WEBHOOK_URL должен быть корректным HTTPS-адресом',
      };
    }
    return callTelegramMethod('setWebhook', {
      url: webhookUrl,
      secret_token: secretToken,
      allowed_updates: ['message', 'callback_query'],
      drop_pending_updates: false,
    });
  },

  async getWebhookInfo() {
    return callTelegramMethod('getWebhookInfo', {});
  },

  async answerCallbackQuery(
    ctx: ReplyContext,
    text?: string,
    showAlert = false,
  ): Promise<void> {
    if (ctx.collector || !ctx.callbackQueryId) return;
    await callTelegramMethod('answerCallbackQuery', {
      callback_query_id: ctx.callbackQueryId,
      ...(text ? { text } : {}),
      show_alert: showAlert,
    });
  },

  async sendOrEditMessage(
    ctx: ReplyContext,
    text: string,
    buttons?: InlineButton[][],
    preferEdit = true,
  ): Promise<void> {
    if (ctx.collector) {
      ctx.collector.messages.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        text,
        buttons,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const replyMarkup = buttons ? { inline_keyboard: buttons } : undefined;
    if (preferEdit && ctx.messageId) {
      const editRes = await callTelegramMethod('editMessageText', {
        chat_id: ctx.chatId,
        message_id: ctx.messageId,
        text,
        parse_mode: 'HTML',
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      });
      if (editRes.ok) return;
    }

    await callTelegramMethod('sendMessage', {
      chat_id: ctx.chatId,
      text,
      parse_mode: 'HTML',
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
  },

  async sendPhotoMessage(
    ctx: ReplyContext,
    photoUrl: string,
    caption: string,
    buttons?: InlineButton[][],
  ): Promise<void> {
    if (ctx.collector) {
      ctx.collector.messages.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        text: caption,
        photoUrl,
        buttons,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const replyMarkup = buttons ? { inline_keyboard: buttons } : undefined;
    const isRemotePhoto = photoUrl.startsWith('https://') || photoUrl.startsWith('http://');

    if (isRemotePhoto) {
      const res = await callTelegramMethod('sendPhoto', {
        chat_id: ctx.chatId,
        photo: photoUrl,
        caption,
        parse_mode: 'HTML',
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      });
      if (res.ok) return;
    } else if (photoUrl.startsWith('/src/assets/') && isHttpsUrl(config.webhookUrl)) {
      const origin = new URL(config.webhookUrl).origin;
      const res = await callTelegramMethod('sendPhoto', {
        chat_id: ctx.chatId,
        photo: `${origin}${photoUrl}`,
        caption,
        parse_mode: 'HTML',
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      });
      if (res.ok) return;
    }

    await callTelegramMethod('sendMessage', {
      chat_id: ctx.chatId,
      text: caption,
      parse_mode: 'HTML',
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
  },

  async pushDirectMessage(chatId: string, text: string): Promise<boolean> {
    if (!config.botToken) return false;
    const res = await callTelegramMethod('sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
    });
    return res.ok;
  },
};
