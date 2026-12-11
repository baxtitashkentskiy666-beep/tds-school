import { firestoreBotStore } from '../../database/firestoreRest.ts';
import { backAndHomeRow, escapeHtml } from '../keyboards.ts';
import { telegramApi, type ReplyContext } from '../telegramApi.ts';

export async function showBellSchedule(
  ctx: ReplyContext,
  preferEdit = true,
): Promise<void> {
  const slots = await firestoreBotStore.getBellSchedule();

  if (slots.length === 0) {
    await telegramApi.sendOrEditMessage(
      ctx,
      '🕒 <b>Время уроков</b>\n\nРасписание звонков ещё не настроено.',
      [backAndHomeRow('nav:home')],
      preferEdit,
    );
    return;
  }

  const lines = slots.map((s) => {
    const icon =
      s.slotType === 'lesson'
        ? '📘'
        : s.slotType === 'big_break'
          ? '🔔'
          : s.slotType === 'lunch'
            ? '🍽'
            : '☕️';
    return `${icon} <b>${s.startTime}–${s.endTime}</b> — ${escapeHtml(s.title)} <i>(${s.durationMinutes} мин)</i>`;
  });

  const text = [
    '🕒 <b>Расписание звонков и перемен TDS</b>',
    '',
    lines.join('\n'),
  ].join('\n');

  await telegramApi.sendOrEditMessage(
    ctx,
    text,
    [backAndHomeRow('nav:home')],
    preferEdit,
  );
}
