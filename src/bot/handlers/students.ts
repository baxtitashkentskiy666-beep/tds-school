import { db } from '../../database/db.ts';
import type { BotUser, InlineButton } from '../../types/school.ts';
import { backAndHomeRow, classSelectionKeyboard, escapeHtml } from '../keyboards.ts';
import { telegramApi, type ReplyContext } from '../telegramApi.ts';

function canAccessStudentRoster(user: BotUser): boolean {
  return (
    user.role === 'admin' ||
    user.role === 'teacher' ||
    user.studentAccessApproved === true
  );
}

export async function showStudentsEntry(
  ctx: ReplyContext,
  user: BotUser,
  preferEdit = true,
): Promise<void> {
  if (!canAccessStudentRoster(user)) {
    const statusLine = user.accessRequested
      ? '⏳ <b>Ваш запрос уже отправлен.</b> Ожидайте подтверждения от администрации школы.'
      : 'Нажмите кнопку ниже, чтобы запросить разрешение у администрации школы.';

    const text = [
      '🔒 <b>Защита персональных данных</b>',
      '',
      'Список учеников доступен только авторизованным пользователям с подтверждённым разрешением школы.',
      'В целях безопасности адреса, телефоны и личные данные в боте не публикуются.',
      '',
      statusLine,
    ].join('\n');

    const buttons: InlineButton[][] = [];
    if (!user.accessRequested) {
      buttons.push([{ text: '📩 Запросить доступ у школы', callback_data: 'students:request_access' }]);
    }
    buttons.push(backAndHomeRow('nav:home'));

    await telegramApi.sendOrEditMessage(ctx, text, buttons, preferEdit);
    return;
  }

  const classes = await db.getClasses();
  const text = [
    '👨‍🎓 <b>Список учеников по классам</b>',
    '',
    'Выберите класс, чтобы увидеть имена и фамилии учеников:',
  ].join('\n');

  await telegramApi.sendOrEditMessage(
    ctx,
    text,
    classSelectionKeyboard(classes, 'students:class', 'nav:home'),
    preferEdit,
  );
}

export async function handleRequestStudentAccess(
  ctx: ReplyContext,
  user: BotUser,
): Promise<void> {
  const updated = await db.requestStudentAccess(user.telegramId);
  await telegramApi.answerCallbackQuery(ctx, 'Запрос отправлен администрации школы');
  await showStudentsEntry(ctx, updated, true);
}

export async function showStudentsByClass(
  ctx: ReplyContext,
  user: BotUser,
  classId: number,
): Promise<void> {
  if (!canAccessStudentRoster(user)) {
    await showStudentsEntry(ctx, user, true);
    return;
  }

  const cls = await db.getClassById(classId);
  if (!cls) {
    await telegramApi.answerCallbackQuery(ctx, 'Класс не найден', true);
    return;
  }

  const students = await db.getStudents(classId);
  const roster =
    students.length > 0
      ? students
          .map((s, i) => `${i + 1}. ${escapeHtml(s.firstName)} ${escapeHtml(s.lastName)}`)
          .join('\n')
      : 'В этом классе пока нет добавленных учеников.';

  const text = [
    `👨‍🎓 <b>Ученики класса ${escapeHtml(cls.name)}</b>`,
    '',
    roster,
    '',
    '<i>Отображаются только имена и фамилии согласно политике конфиденциальности школы.</i>',
  ].join('\n');

  await telegramApi.sendOrEditMessage(
    ctx,
    text,
    [backAndHomeRow('menu:students')],
    true,
  );
}
