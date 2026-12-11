import { Router } from 'express';
import { bot, type TelegramUpdate } from '../bot/bot.ts';
import type { BotReplyCollector } from '../bot/telegramApi.ts';
import { db } from '../database/db.ts';
import type { UserRole } from '../types/school.ts';

export function createSimulatorRouter(): Router {
  const router = Router();

  router.get('/state/:simUserId', async (req, res) => {
    try {
      const simUserId = String(req.params.simUserId || 'sim-student-1').slice(0, 64);
      const user = await db.upsertBotUser({
        telegramId: simUserId,
        username: 'tds_preview',
        fullName: 'Тестовый пользователь',
      });
      const classes = await db.getClasses();
      const announcements = await db.getAnnouncements();
      res.json({ user, classes, announcementsCount: announcements.length });
    } catch (error) {
      console.error('Simulator state error:', error);
      res.status(500).json({ error: 'Не удалось загрузить состояние симулятора' });
    }
  });

  router.post('/role', async (req, res) => {
    try {
      const simUserId = String(req.body?.simUserId || 'sim-student-1').slice(0, 64);
      const role = String(req.body?.role || 'student') as UserRole;
      const approved = Boolean(req.body?.studentAccessApproved);

      if (!['student', 'teacher', 'admin'].includes(role)) {
        res.status(400).json({ error: 'Недопустимая роль' });
        return;
      }

      const user = await db.upsertBotUser({
        telegramId: simUserId,
        username: 'tds_preview',
        fullName:
          role === 'admin'
            ? 'Администратор (Симулятор)'
            : role === 'teacher'
              ? 'Учитель (Симулятор)'
              : 'Ученик (Симулятор)',
      });
      const updated = await db.updateUser(user.id, {
        role,
        studentAccessApproved: role === 'admin' || role === 'teacher' ? true : approved,
      });
      res.json({ user: updated });
    } catch (error) {
      console.error('Simulator role switch error:', error);
      res.status(500).json({ error: 'Не удалось сменить роль симулятора' });
    }
  });

  router.post('/update', async (req, res) => {
    try {
      const simUserId = String(req.body?.simUserId || 'sim-student-1').slice(0, 64);
      const fullName = String(req.body?.fullName || 'Ученик TDS').trim();
      const text = req.body?.text ? String(req.body.text) : undefined;
      const callbackData = req.body?.callbackData ? String(req.body.callbackData) : undefined;

      const update: TelegramUpdate = callbackData
        ? {
            callback_query: {
              id: `sim-cq-${Date.now()}`,
              from: { id: simUserId, first_name: fullName, username: 'tds_preview' },
              message: { message_id: 1, chat: { id: simUserId } },
              data: callbackData,
            },
          }
        : {
            message: {
              message_id: Date.now(),
              from: { id: simUserId, first_name: fullName, username: 'tds_preview' },
              chat: { id: simUserId },
              text: text || '/start',
            },
          };

      const collector: BotReplyCollector = { messages: [] };
      await bot.handleUpdate(update, collector);

      const user = await db.upsertBotUser({
        telegramId: simUserId,
        username: 'tds_preview',
        fullName,
      });

      res.json({
        messages: collector.messages,
        user,
      });
    } catch (error) {
      console.error('Simulator update error:', error);
      res.status(500).json({ error: 'Ошибка обработки команды симулятора' });
    }
  });

  return router;
}
