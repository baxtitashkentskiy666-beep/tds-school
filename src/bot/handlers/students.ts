import { config } from '../../config/config.ts';
import type { BotUserSession } from '../../types/school.ts';
import { backAndHomeRow } from '../keyboards.ts';
import { telegramApi, type ReplyContext } from '../telegramApi.ts';

export async function showStudentsEntry(
  ctx: ReplyContext,
  _user: BotUserSession,
  preferEdit = true,
): Promise<void> {
  const portalUrl = config.webhookUrl
    ? new URL(config.webhookUrl).origin
    : 'официальном веб-портале TDS School';

  const text = [
    '🔒 <b>Защита персональных данных учеников</b>',
    '',
    'В целях защиты персональных данных списки учеников доступны только на защищённом веб-портале школы после авторизации через Google и подтверждения прав доступа администратором.',
    '',
    `🌐 Перейдите на ${portalUrl} в раздел <b>«Ученики»</b>.`,
  ].join('\n');

  await telegramApi.sendOrEditMessage(
    ctx,
    text,
    [backAndHomeRow('nav:home')],
    preferEdit,
  );
}
