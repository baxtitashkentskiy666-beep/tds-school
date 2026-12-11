import { db } from '../../database/db.ts';
import type { Announcement, BotUser } from '../../types/school.ts';
import { backAndHomeRow, escapeHtml } from '../keyboards.ts';
import { telegramApi, type ReplyContext } from '../telegramApi.ts';

const AUDIENCE_LABELS: Record<string, string> = {
  all: 'Вся школа',
  teachers: 'Учителям',
  class: 'Для класса',
};

export async function showAnnouncements(
  ctx: ReplyContext,
  user: BotUser,
  preferEdit = true,
): Promise<void> {
  const all = await db.getAnnouncements();

  const visible = all.filter((a) => {
    if (a.audience === 'all') return true;
    if (a.audience === 'teachers') {
      return user.role === 'teacher' || user.role === 'admin';
    }
    if (a.audience === 'class') {
      return user.role === 'admin' || (user.classId !== null && a.targetClassId === user.classId);
    }
    return false;
  });

  if (visible.length === 0) {
    await telegramApi.sendOrEditMessage(
      ctx,
      '📢 <b>Объявления</b>\n\nАктуальных объявлений для вас пока нет.',
      [backAndHomeRow('nav:home')],
      preferEdit,
    );
    return;
  }

  const blocks = visible.slice(0, 8).map((a) => {
    const scope =
      a.audience === 'class' && a.targetClassName
        ? `Класс ${escapeHtml(a.targetClassName)}`
        : AUDIENCE_LABELS[a.audience] || a.audience;
    const dateStr = new Date(a.createdAt).toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    return [
      `📌 <b>${escapeHtml(a.title)}</b>`,
      `<i>${scope} · ${dateStr} · ${escapeHtml(a.authorName)}</i>`,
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

export async function broadcastAnnouncement(
  announcement: Announcement,
  targetClassName?: string | null,
): Promise<number> {
  const users = await db.getUsers();
  const recipients = users.filter((u) => {
    if (!u.telegramId || u.telegramId.startsWith('sim-')) return false;
    if (announcement.audience === 'all') return true;
    if (announcement.audience === 'teachers') {
      return u.role === 'teacher' || u.role === 'admin';
    }
    if (announcement.audience === 'class') {
      return announcement.targetClassId !== null && u.classId === announcement.targetClassId;
    }
    return false;
  });

  const scope =
    announcement.audience === 'class' && targetClassName
      ? `Класс ${escapeHtml(targetClassName)}`
      : AUDIENCE_LABELS[announcement.audience] || announcement.audience;

  const messageText = [
    '🔔 <b>Новое объявление TDS School</b>',
    `<i>Аудитория: ${scope}</i>`,
    '',
    `<b>${escapeHtml(announcement.title)}</b>`,
    escapeHtml(announcement.body),
  ].join('\n');

  let sent = 0;
  for (const user of recipients) {
    const ok = await telegramApi.pushDirectMessage(user.telegramId, messageText);
    if (ok) sent++;
  }
  return sent;
}
