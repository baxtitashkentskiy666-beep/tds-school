import { firestoreBotStore } from '../../database/firestoreRest.ts';
import type { InlineButton, MealPeriod } from '../../types/school.ts';
import { backAndHomeRow, escapeHtml } from '../keyboards.ts';
import { telegramApi, type ReplyContext } from '../telegramApi.ts';

const MEAL_LABELS: Record<string, string> = {
  breakfast: '🥐 Завтрак',
  lunch: '🍲 Обед',
  snack: '🍎 Полдник',
};

export async function showFoodMenu(
  ctx: ReplyContext,
  period: MealPeriod = 'today',
  preferEdit = true,
): Promise<void> {
  const meals = await firestoreBotStore.getMeals(period);
  const title = period === 'today' ? 'Сегодня' : 'Завтра';

  const blocks = meals.map((m) => {
    const label = MEAL_LABELS[m.mealType] || m.mealType;
    return `<b>${label}</b> (${escapeHtml(m.timeRange)})\n${escapeHtml(m.menu)}`;
  });

  const text = [
    `🍽 <b>Расписание питания — ${title}</b>`,
    '',
    blocks.length > 0 ? blocks.join('\n\n') : 'Меню ещё не заполнено администрацией.',
  ].join('\n');

  const buttons: InlineButton[][] = [
    [
      {
        text: period === 'today' ? '• Меню на сегодня' : 'Меню на сегодня',
        callback_data: 'food:period:today',
      },
      {
        text: period === 'tomorrow' ? '• Меню на завтра' : 'Меню на завтра',
        callback_data: 'food:period:tomorrow',
      },
    ],
    backAndHomeRow('nav:home'),
  ];

  await telegramApi.sendOrEditMessage(ctx, text, buttons, preferEdit);
}
