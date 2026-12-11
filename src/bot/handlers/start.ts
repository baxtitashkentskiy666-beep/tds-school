import { firestoreBotStore } from '../../database/firestoreRest.ts';
import type { BotUserSession } from '../../types/school.ts';
import { classSelectionKeyboard, escapeHtml, mainMenuKeyboard } from '../keyboards.ts';
import { telegramApi, type ReplyContext } from '../telegramApi.ts';

export async function handleStartCommand(
  ctx: ReplyContext,
  user: BotUserSession,
  preferEdit = false,
): Promise<void> {
  if (!user.classId) {
    const classes = await firestoreBotStore.getClasses();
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
  user: BotUserSession,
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
  user: BotUserSession,
  preferEdit = true,
): Promise<void> {
  const classes = await firestoreBotStore.getClasses();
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
  user: BotUserSession,
  classId: string,
): Promise<void> {
  const classes = await firestoreBotStore.getClasses();
  const cls = classes.find((c) => c.id === classId);
  if (!cls) {
    await telegramApi.answerCallbackQuery(ctx, 'Класс не найден', true);
    return;
  }

  const updated = await firestoreBotStore.setUserClass(user.telegramId, cls.id, cls.name);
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
