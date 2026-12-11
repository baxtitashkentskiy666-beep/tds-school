import { firestoreBotStore } from '../../database/firestoreRest.ts';
import type { BotUserSession } from '../../types/school.ts';
import { backAndHomeRow, escapeHtml } from '../keyboards.ts';
import { telegramApi, type ReplyContext } from '../telegramApi.ts';

const CATEGORY_LABELS: Record<string, string> = {
  news: 'Новости школы',
  schedule: 'Изменение расписания',
  event: 'Мероприятие',
  meeting: 'Собрание',
  urgent: 'Важное уведомление',
};

export async function showAnnouncements(
  ctx: ReplyContext,
  user: BotUserSession,
  preferEdit = true,
): Promise<void> {
  const all = await firestoreBotStore.getAnnouncements();

  const visible = all.filter((a) => {
    if (!a.targetClassId) return true;
    return user.role === 'admin' || (user.classId !== null && a.targetClassId === user.classId);
  });

  if (visible.length === 0) {
    await telegramApi.sendOrEditMessage(
      ctx,
      '📢 <b>Объявления</b>\n\nАктуальных объявлений пока нет.',
      [backAndHomeRow('nav:home')],
      preferEdit,
    );
    return;
  }

  const blocks = visible.slice(0, 6).map((a) => {
    const scope = a.targetClassName
      ? `Класс ${escapeHtml(a.targetClassName)}`
      : CATEGORY_LABELS[a.category] || 'Школа';
    return [
      `📌 <b>${escapeHtml(a.title)}</b>`,
      `<i>${scope} · ${escapeHtml(a.publishedDate)} · ${escapeHtml(a.authorName)}</i>`,
      escapeHtml(a.body),
    ].join('\n');
  });

  const text = ['📢 <b>Школьные объявления</b>', '', blocks.join('\n\n')].join('\n');

  await telegramApi.sendOrEditMessage(
    ctx,
    text,
    [backAndHomeRow('nav:home')],
    preferEdit,
  );
}
