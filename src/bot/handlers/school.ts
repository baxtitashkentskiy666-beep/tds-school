import { firestoreBotStore } from '../../database/firestoreRest.ts';
import type { BotUserSession, InlineButton } from '../../types/school.ts';
import { backAndHomeRow, escapeHtml } from '../keyboards.ts';
import { telegramApi, type ReplyContext } from '../telegramApi.ts';

export async function showSchoolInfo(
  ctx: ReplyContext,
  user: BotUserSession,
  preferEdit = true,
): Promise<void> {
  const info = await firestoreBotStore.getSchoolInfo();
  const text = [
    `ℹ️ <b>${escapeHtml(info.name)}</b>`,
    `<i>${escapeHtml(info.tagline)}</i>`,
    '',
    escapeHtml(info.description),
    '',
    `📍 <b>Адрес:</b> ${escapeHtml(info.address)}`,
    `📞 <b>Телефон:</b> ${escapeHtml(info.phone)}`,
    `✉️ <b>Email:</b> ${escapeHtml(info.email)}`,
    `🕒 <b>Режим работы:</b> ${escapeHtml(info.workingHours)}`,
    user.className ? `\n🏫 <b>Ваш текущий класс:</b> ${escapeHtml(user.className)}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const buttons: InlineButton[][] = [
    [{ text: '🏫 Изменить класс', callback_data: 'menu:change_class' }],
    backAndHomeRow('nav:home'),
  ];

  await telegramApi.sendOrEditMessage(ctx, text, buttons, preferEdit);
}
