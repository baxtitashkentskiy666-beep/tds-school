import { db } from '../database/db.ts';
import { WEEKDAYS } from '../database/seed.ts';
import type { MealPeriod, Weekday } from '../types/school.ts';
import { showAnnouncements } from './handlers/announcements.ts';
import { showBellSchedule } from './handlers/bells.ts';
import { showFoodMenu } from './handlers/food.ts';
import { showScheduleMenu, showTomorrowSchedule } from './handlers/schedule.ts';
import { showSchoolInfo } from './handlers/school.ts';
import {
  handleClassSelected,
  handleStartCommand,
  showClassPicker,
  showMainMenu,
} from './handlers/start.ts';
import {
  handleRequestStudentAccess,
  showStudentsByClass,
  showStudentsEntry,
} from './handlers/students.ts';
import { showTeacherDetail, showTeachersList } from './handlers/teachers.ts';
import { telegramApi, type BotReplyCollector, type ReplyContext } from './telegramApi.ts';

export interface TelegramUserPayload {
  id: number | string;
  username?: string;
  first_name?: string;
  last_name?: string;
}

export interface TelegramUpdate {
  update_id?: number;
  message?: {
    message_id: number;
    from?: TelegramUserPayload;
    chat: { id: number | string };
    text?: string;
  };
  callback_query?: {
    id: string;
    from: TelegramUserPayload;
    message?: {
      message_id: number;
      chat: { id: number | string };
    };
    data?: string;
  };
}

function buildDisplayName(from?: TelegramUserPayload): string {
  if (!from) return 'Пользователь TDS';
  const parts = [from.first_name, from.last_name].filter(Boolean);
  if (parts.length > 0) return parts.join(' ');
  if (from.username) return `@${from.username}`;
  return `Пользователь ${from.id}`;
}

export const bot = {
  async handleUpdate(
    update: TelegramUpdate,
    collector?: BotReplyCollector,
  ): Promise<void> {
    if (!update) return;

    if (update.message) {
      const msg = update.message;
      const chatId = String(msg.chat.id);
      const fromId = msg.from ? String(msg.from.id) : chatId;
      const user = await db.upsertBotUser({
        telegramId: fromId,
        username: msg.from?.username,
        fullName: buildDisplayName(msg.from),
      });

      const ctx: ReplyContext = {
        chatId,
        collector,
      };

      const rawText = (msg.text || '').trim();
      const command = rawText.split(' ')[0].split('@')[0].toLowerCase();

      switch (command) {
        case '/start':
          await handleStartCommand(ctx, user, false);
          return;
        case '/menu':
          await showMainMenu(ctx, user, false);
          return;
        case '/schedule':
          await showScheduleMenu(ctx, user, undefined, false);
          return;
        case '/tomorrow':
          await showTomorrowSchedule(ctx, user, false);
          return;
        case '/food':
          await showFoodMenu(ctx, 'today', false);
          return;
        case '/teachers':
          await showTeachersList(ctx, false);
          return;
        case '/students':
          await showStudentsEntry(ctx, user, false);
          return;
        case '/bells':
          await showBellSchedule(ctx, false);
          return;
        case '/announcements':
          await showAnnouncements(ctx, user, false);
          return;
        case '/school':
          await showSchoolInfo(ctx, user, false);
          return;
        case '/class':
          await showClassPicker(ctx, user, false);
          return;
        default:
          await handleStartCommand(ctx, user, false);
          return;
      }
    }

    if (update.callback_query) {
      const cq = update.callback_query;
      const chatId = String(cq.message?.chat.id ?? cq.from.id);
      const user = await db.upsertBotUser({
        telegramId: String(cq.from.id),
        username: cq.from.username,
        fullName: buildDisplayName(cq.from),
      });

      const ctx: ReplyContext = {
        chatId,
        messageId: cq.message?.message_id,
        callbackQueryId: cq.id,
        collector,
      };

      const data = cq.data || '';

      if (data === 'nav:home') {
        await telegramApi.answerCallbackQuery(ctx);
        await showMainMenu(ctx, user, true);
        return;
      }

      if (data === 'menu:change_class') {
        await telegramApi.answerCallbackQuery(ctx);
        await showClassPicker(ctx, user, true);
        return;
      }

      if (data.startsWith('class:select:')) {
        const classId = Number(data.slice('class:select:'.length));
        await handleClassSelected(ctx, user, classId);
        return;
      }

      if (data === 'menu:schedule') {
        await telegramApi.answerCallbackQuery(ctx);
        await showScheduleMenu(ctx, user, undefined, true);
        return;
      }

      if (data.startsWith('schedule:day:')) {
        const day = data.slice('schedule:day:'.length) as Weekday;
        if (WEEKDAYS.includes(day)) {
          await telegramApi.answerCallbackQuery(ctx);
          await showScheduleMenu(ctx, user, day, true);
          return;
        }
      }

      if (data === 'menu:tomorrow') {
        await telegramApi.answerCallbackQuery(ctx);
        await showTomorrowSchedule(ctx, user, true);
        return;
      }

      if (data === 'menu:food') {
        await telegramApi.answerCallbackQuery(ctx);
        await showFoodMenu(ctx, 'today', true);
        return;
      }

      if (data.startsWith('food:period:')) {
        const period = data.slice('food:period:'.length) as MealPeriod;
        if (period === 'today' || period === 'tomorrow') {
          await telegramApi.answerCallbackQuery(ctx);
          await showFoodMenu(ctx, period, true);
          return;
        }
      }

      if (data === 'menu:teachers') {
        await telegramApi.answerCallbackQuery(ctx);
        await showTeachersList(ctx, true);
        return;
      }

      if (data.startsWith('teacher:view:')) {
        const teacherId = Number(data.slice('teacher:view:'.length));
        await telegramApi.answerCallbackQuery(ctx);
        await showTeacherDetail(ctx, teacherId);
        return;
      }

      if (data === 'menu:students') {
        await telegramApi.answerCallbackQuery(ctx);
        await showStudentsEntry(ctx, user, true);
        return;
      }

      if (data === 'students:request_access') {
        await handleRequestStudentAccess(ctx, user);
        return;
      }

      if (data.startsWith('students:class:')) {
        const classId = Number(data.slice('students:class:'.length));
        await telegramApi.answerCallbackQuery(ctx);
        await showStudentsByClass(ctx, user, classId);
        return;
      }

      if (data === 'menu:bells') {
        await telegramApi.answerCallbackQuery(ctx);
        await showBellSchedule(ctx, true);
        return;
      }

      if (data === 'menu:announcements') {
        await telegramApi.answerCallbackQuery(ctx);
        await showAnnouncements(ctx, user, true);
        return;
      }

      if (data === 'menu:school') {
        await telegramApi.answerCallbackQuery(ctx);
        await showSchoolInfo(ctx, user, true);
        return;
      }

      await telegramApi.answerCallbackQuery(ctx, 'Неизвестная команда');
    }
  },
};
