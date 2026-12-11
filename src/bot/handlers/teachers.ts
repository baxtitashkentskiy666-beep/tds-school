import { firestoreBotStore } from '../../database/firestoreRest.ts';
import type { InlineButton } from '../../types/school.ts';
import { backAndHomeRow, escapeHtml } from '../keyboards.ts';
import { telegramApi, type ReplyContext } from '../telegramApi.ts';

export async function showTeachersList(
  ctx: ReplyContext,
  preferEdit = true,
): Promise<void> {
  const teachers = await firestoreBotStore.getTeachers();

  if (teachers.length === 0) {
    await telegramApi.sendOrEditMessage(
      ctx,
      '👨‍🏫 <b>Наши учителя</b>\n\nСписок преподавателей пока не заполнен.',
      [backAndHomeRow('nav:home')],
      preferEdit,
    );
    return;
  }

  const lines = teachers.map(
    (t, index) =>
      `${index + 1}. <b>${escapeHtml(t.firstName)} ${escapeHtml(t.lastName)}</b> — ${escapeHtml(t.subject)}\n   <i>Классы: ${escapeHtml(t.classesTaught)}</i>`,
  );

  const buttons: InlineButton[][] = [];
  for (let i = 0; i < teachers.length; i += 2) {
    const pair = teachers.slice(i, i + 2);
    buttons.push(
      pair.map((t) => ({
        text: `👤 ${t.firstName} ${t.lastName}`,
        callback_data: `teacher:view:${t.id}`,
      })),
    );
  }
  buttons.push(backAndHomeRow('nav:home'));

  const text = [
    '👨‍🏫 <b>Наши учителя TDS</b>',
    '',
    lines.join('\n\n'),
    '',
    'Выберите преподавателя для подробной карточки и фото:',
  ].join('\n');

  await telegramApi.sendOrEditMessage(ctx, text, buttons, preferEdit);
}

export async function showTeacherDetail(
  ctx: ReplyContext,
  teacherId: string,
): Promise<void> {
  const teachers = await firestoreBotStore.getTeachers();
  const teacher = teachers.find((t) => t.id === teacherId);

  if (!teacher) {
    await telegramApi.answerCallbackQuery(ctx, 'Преподаватель не найден', true);
    return;
  }

  const caption = [
    `👨‍🏫 <b>${escapeHtml(teacher.firstName)} ${escapeHtml(teacher.lastName)}</b>`,
    '',
    `📘 <b>Предмет:</b> ${escapeHtml(teacher.subject)}`,
    `🏫 <b>Классы:</b> ${escapeHtml(teacher.classesTaught)}`,
    teacher.bio ? `\n${escapeHtml(teacher.bio)}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const buttons: InlineButton[][] = [backAndHomeRow('menu:teachers')];

  if (teacher.photoUrl) {
    await telegramApi.sendPhotoMessage(ctx, teacher.photoUrl, caption, buttons);
  } else {
    await telegramApi.sendOrEditMessage(ctx, caption, buttons, true);
  }
}
