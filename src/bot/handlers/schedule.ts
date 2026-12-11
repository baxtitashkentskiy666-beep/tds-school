import { firestoreBotStore } from '../../database/firestoreRest.ts';
import { WEEKDAYS } from '../../database/seed.ts';
import type { BotUserSession, InlineButton, ScheduleEntry, Weekday } from '../../types/school.ts';
import { backAndHomeRow, escapeHtml } from '../keyboards.ts';
import { telegramApi, type ReplyContext } from '../telegramApi.ts';
import { showClassPicker } from './start.ts';

function getTomorrowWeekday(): { weekday: Weekday; isSunday: boolean } {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const jsDay = tomorrow.getDay();
  if (jsDay === 0) return { weekday: 'Понедельник', isSunday: true };
  return { weekday: WEEKDAYS[jsDay - 1], isSunday: false };
}

function getTodayWeekday(): Weekday {
  const jsDay = new Date().getDay();
  if (jsDay === 0) return 'Понедельник';
  return WEEKDAYS[jsDay - 1];
}

function formatScheduleText(
  className: string,
  weekday: Weekday,
  lessons: ScheduleEntry[],
  subtitle?: string,
): string {
  const header = `📚 <b>Расписание ${escapeHtml(className)}</b> — <i>${weekday}</i>`;
  const sub = subtitle ? `\n${subtitle}\n` : '\n';

  if (lessons.length === 0) {
    return `${header}${sub}\nНа этот день уроки не назначены.`;
  }

  const lines = lessons.map((l) => {
    const roomPart = l.room ? ` <i>(каб. ${escapeHtml(l.room)})</i>` : '';
    return `${l.startTime}–${l.endTime} — <b>${escapeHtml(l.subject)}</b>${roomPart}`;
  });

  return `${header}${sub}\n${lines.join('\n')}`;
}

export async function showScheduleMenu(
  ctx: ReplyContext,
  user: BotUserSession,
  selectedDay?: Weekday,
  preferEdit = true,
): Promise<void> {
  if (!user.classId || !user.className) {
    await showClassPicker(ctx, user, preferEdit);
    return;
  }

  const activeDay = selectedDay || getTodayWeekday();
  const lessons = await firestoreBotStore.getSchedules(user.classId, activeDay);
  const text = formatScheduleText(user.className, activeDay, lessons);

  const dayButtons: InlineButton[][] = [
    WEEKDAYS.slice(0, 3).map((d) => ({
      text: d === activeDay ? `• ${d}` : d,
      callback_data: `schedule:day:${d}`,
    })),
    WEEKDAYS.slice(3, 6).map((d) => ({
      text: d === activeDay ? `• ${d}` : d,
      callback_data: `schedule:day:${d}`,
    })),
    [
      { text: '📅 Расписание на завтра', callback_data: 'menu:tomorrow' },
      { text: '🏫 Сменить класс', callback_data: 'menu:change_class' },
    ],
    backAndHomeRow('nav:home'),
  ];

  await telegramApi.sendOrEditMessage(ctx, text, dayButtons, preferEdit);
}

export async function showTomorrowSchedule(
  ctx: ReplyContext,
  user: BotUserSession,
  preferEdit = true,
): Promise<void> {
  if (!user.classId || !user.className) {
    await showClassPicker(ctx, user, preferEdit);
    return;
  }

  const { weekday, isSunday } = getTomorrowWeekday();
  const lessons = await firestoreBotStore.getSchedules(user.classId, weekday);
  const note = isSunday
    ? '<i>Завтра воскресенье — выходной день. Ниже расписание на понедельник:</i>'
    : '<i>Расписание на завтра:</i>';

  const text = formatScheduleText(user.className, weekday, lessons, note);
  const buttons: InlineButton[][] = [
    [{ text: '📚 Все дни недели', callback_data: 'menu:schedule' }],
    backAndHomeRow('nav:home'),
  ];

  await telegramApi.sendOrEditMessage(ctx, text, buttons, preferEdit);
}
