import type { InlineButton, SchoolClass } from '../types/school.ts';

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function mainMenuKeyboard(selectedClassName?: string | null): InlineButton[][] {
  return [
    [
      { text: '📚 Расписание уроков', callback_data: 'menu:schedule' },
      { text: '📅 Расписание на завтра', callback_data: 'menu:tomorrow' },
    ],
    [
      { text: '🍽 Расписание питания', callback_data: 'menu:food' },
      { text: '🕒 Время уроков', callback_data: 'menu:bells' },
    ],
    [
      { text: '👨‍🏫 Наши учителя', callback_data: 'menu:teachers' },
      { text: '👨‍🎓 Список учеников', callback_data: 'menu:students' },
    ],
    [
      { text: '📢 Объявления', callback_data: 'menu:announcements' },
      { text: 'ℹ️ Информация о школе', callback_data: 'menu:school' },
    ],
    [
      {
        text: selectedClassName
          ? `🏫 Изменить класс (${selectedClassName})`
          : '🏫 Выбрать класс',
        callback_data: 'menu:change_class',
      },
    ],
  ];
}

export function backAndHomeRow(backTarget = 'nav:home'): InlineButton[] {
  return [
    { text: '⬅️ Назад', callback_data: backTarget },
    { text: '🏠 Главное меню', callback_data: 'nav:home' },
  ];
}

export function classSelectionKeyboard(
  classes: SchoolClass[],
  callbackPrefix: string,
  backTarget?: string,
): InlineButton[][] {
  const rows: InlineButton[][] = [];
  for (let i = 0; i < classes.length; i += 4) {
    const chunk = classes.slice(i, i + 4);
    rows.push(
      chunk.map((c) => ({
        text: c.name,
        callback_data: `${callbackPrefix}:${c.id}`,
      })),
    );
  }
  if (backTarget) {
    rows.push(backAndHomeRow(backTarget));
  }
  return rows;
}
