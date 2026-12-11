import { db } from '../../database/db.ts';
import type { BotUser } from '../../types/school.ts';
import { classSelectionKeyboard, escapeHtml, mainMenuKeyboard } from '../keyboards.ts';
import { telegramApi, type ReplyContext } from '../telegramApi.ts';

export async function handleStartCommand(
  ctx: ReplyContext,
  user: BotUser,
  preferEdit = false,
): Promise<void> {
  if (!user.classId) {
    const classes = await db.getClasses();
    const text = [
      '👋 <b>Добро пожаловать в TDS School Bot!</b>',
      '',
      'Перед началом работы выберите ваш класс из списка ниже, чтобы сразу видеть актуальное расписание и объявления.',
    ].join('\n');

    await telegramApi.sendOrEditMessage(
      ctx,
      text,
      classSelectionKeyboard(classes, 'class:select'),
      preferEdit,
    );
    return;
  }

  await showMainMenu(ctx, user, preferEdit);
}

export async function showMainMenu(
  ctx: ReplyContext,
  user: BotUser,
  preferEdit = true,
): Promise<void> {
  const classLabel = user.className ? `Ваш класс: <b>${escapeHtml(user.className)}</b>` : 'Класс не выбран';
  const text = [
    '🏫 <b>Добро пожаловать в TDS School Bot! Выберите нужный раздел</b>',
    '',
    classLabel,
  ].join('\n');

  await telegramApi.sendOrEditMessage(
    ctx,
    text,
    mainMenuKeyboard(user.className),
    preferEdit,
  );
}

export async function showClassPicker(
  ctx: ReplyContext,
  user: BotUser,
  preferEdit = true,
): Promise<void> {
  const classes = await db.getClasses();
  const text = [
    '🏫 <b>Выбор класса</b>',
    '',
    user.className
      ? `Текущий класс: <b>${escapeHtml(user.className)}</b>. Выберите новый класс:`
      : 'Выберите ваш класс из списка (1–11 классы):',
  ].join('\n');

  await telegramApi.sendOrEditMessage(
    ctx,
    text,
    classSelectionKeyboard(classes, 'class:select', 'nav:home'),
    preferEdit,
  );
}

export async function handleClassSelected(
  ctx: ReplyContext,
  user: BotUser,
  classId: number,
): Promise<void> {
  const cls = await db.getClassById(classId);
  if (!cls) {
    await telegramApi.answerCallbackQuery(ctx, 'Класс не найден', true);
    return;
  }

  const updated = await db.setUserClass(user.telegramId, classId);
  await telegramApi.answerCallbackQuery(ctx, `Выбран класс ${cls.name}`);

  const text = [
    '✅ <b>Класс сохранён!</b>',
    '',
    `Ваш класс: <b>${escapeHtml(cls.name)}</b>`,
    'Добро пожаловать в TDS School Bot! Выберите нужный раздел:',
  ].join('\n');

  await telegramApi.sendOrEditMessage(
    ctx,
    text,
    mainMenuKeyboard(updated.className),
    true,
  );
}
