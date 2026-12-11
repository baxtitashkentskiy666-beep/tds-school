import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Send, ShieldCheck, UserCheck } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { BotUser, InlineButton, SimulatorBotResponse, UserRole } from '../types/school.ts';

interface ChatItem {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  photoUrl?: string;
  buttons?: InlineButton[][];
  timestamp: string;
}

function unescapeEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function renderFormattedTelegramLine(line: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(<b>[\s\S]*?<\/b>|<i>[\s\S]*?<\/i>)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(unescapeEntities(line.slice(lastIndex, match.index)));
    }
    const token = match[0];
    if (token.startsWith('<b>') && token.endsWith('</b>')) {
      const inner = token.slice(3, -4);
      nodes.push(
        <strong key={`${keyPrefix}-b-${partIdx++}`} className="font-semibold text-slate-900">
          {renderFormattedTelegramLine(inner, `${keyPrefix}-b-${partIdx}`)}
        </strong>,
      );
    } else if (token.startsWith('<i>') && token.endsWith('</i>')) {
      const inner = token.slice(3, -4);
      nodes.push(
        <em key={`${keyPrefix}-i-${partIdx++}`} className="italic text-slate-600">
          {renderFormattedTelegramLine(inner, `${keyPrefix}-i-${partIdx}`)}
        </em>,
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push(unescapeEntities(line.slice(lastIndex)));
  }

  return nodes;
}

function SafeTelegramText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1 text-sm leading-relaxed text-slate-800 break-words">
      {lines.map((line, i) =>
        line.trim() === '' ? (
          <div key={i} className="h-1.5" />
        ) : (
          <div key={i}>{renderFormattedTelegramLine(line, `ln-${i}`)}</div>
        ),
      )}
    </div>
  );
}

function SafePhoto({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="mb-2.5 flex h-36 w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-xs text-slate-500">
        Фотография преподавателя
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="mb-2.5 h-44 w-full rounded-lg border border-slate-200 object-cover"
    />
  );
}

const QUICK_COMMANDS = [
  '/start',
  '/schedule',
  '/tomorrow',
  '/food',
  '/teachers',
  '/students',
  '/bells',
  '/announcements',
  '/school',
];

export function BotSimulator({
  simUserId = 'sim-student-1',
}: {
  simUserId?: string;
}) {
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [user, setUser] = useState<BotUser | null>(null);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const sendUpdate = async (payload: {
    text?: string;
    callbackData?: string;
    label?: string;
  }) => {
    setError(null);
    setLoading(true);
    if (payload.label) {
      setMessages((prev) => [
        ...prev,
        {
          id: `user-${Date.now()}`,
          sender: 'user',
          text: payload.label!,
          timestamp: new Date().toISOString(),
        },
      ]);
    }

    try {
      const res = await apiFetch<SimulatorBotResponse>('/api/simulator/update', {
        method: 'POST',
        body: JSON.stringify({
          simUserId,
          fullName: user?.fullName || 'Ученик TDS',
          text: payload.text,
          callbackData: payload.callbackData,
        }),
      });
      setUser(res.user);
      setMessages((prev) => [
        ...prev,
        ...res.messages.map((m) => ({
          id: m.id,
          sender: 'bot' as const,
          text: m.text,
          photoUrl: m.photoUrl,
          buttons: m.buttons,
          timestamp: m.timestamp,
        })),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка симулятора');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void sendUpdate({ text: '/start' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simUserId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleRolePreset = async (role: UserRole, approved: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ user: BotUser }>('/api/simulator/role', {
        method: 'POST',
        body: JSON.stringify({
          simUserId,
          role,
          studentAccessApproved: approved,
        }),
      });
      setUser(res.user);
      await sendUpdate({ text: '/menu', label: `Режим: ${role === 'student' ? (approved ? 'Ученик (доступ одобрен)' : 'Ученик (без доступа)') : role === 'teacher' ? 'Учитель' : 'Администратор'}` });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сменить роль');
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || loading) return;
    setInputText('');
    void sendUpdate({ text: trimmed, label: trimmed });
  };

  const activePreset = !user
    ? 'student-locked'
    : user.role === 'admin'
      ? 'admin'
      : user.role === 'teacher'
        ? 'teacher'
        : user.studentAccessApproved
          ? 'student-approved'
          : 'student-locked';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Chat Simulation */}
      <div className="lg:col-span-8 flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              TDS School Bot — Симулятор чата
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Обработчик Webhook-логики</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Класс: {user?.className || 'не выбран'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Доступ к спискам: {user?.role === 'admin' || user?.role === 'teacher' || user?.studentAccessApproved ? 'открыт' : 'закрыт'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              void sendUpdate({ text: '/start' });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Сбросить /start
          </button>
        </div>

        {/* Message feed */}
        <div
          ref={scrollRef}
          className="h-[520px] space-y-4 overflow-y-auto bg-slate-50 p-5"
        >
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-xl px-4 py-3 ${
                  msg.sender === 'user'
                    ? 'bg-blue-700 text-white'
                    : 'border border-slate-200 bg-white text-slate-900'
                }`}
              >
                {msg.photoUrl && (
                  <SafePhoto src={msg.photoUrl} alt="Фото преподавателя TDS" />
                )}
                {msg.sender === 'user' ? (
                  <p className="text-sm leading-relaxed">{msg.text}</p>
                ) : (
                  <SafeTelegramText text={msg.text} />
                )}
                <div
                  className={`mt-1.5 text-[11px] tabular-nums ${
                    msg.sender === 'user' ? 'text-blue-100' : 'text-slate-400'
                  }`}
                >
                  {new Date(msg.timestamp).toLocaleTimeString('ru-RU', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>

              {msg.sender === 'bot' && msg.buttons && msg.buttons.length > 0 && (
                <div className="mt-2 w-full max-w-[88%] space-y-1.5">
                  {msg.buttons.map((row, rIdx) => (
                    <div
                      key={rIdx}
                      className="grid gap-1.5"
                      style={{
                        gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))`,
                      }}
                    >
                      {row.map((btn) => (
                        <button
                          key={btn.callback_data}
                          type="button"
                          disabled={loading}
                          onClick={() =>
                            void sendUpdate({
                              callbackData: btn.callback_data,
                              label: btn.text,
                            })
                          }
                          className="truncate rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-center text-xs font-medium text-slate-800 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 disabled:opacity-50"
                          title={btn.text}
                        >
                          {btn.text}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="text-xs text-slate-500">Бот формирует ответ...</div>
          )}
        </div>

        {error && (
          <div className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-slate-200 bg-white px-4 py-3"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Введите команду, например /start или /schedule..."
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !inputText.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            Отправить
          </button>
        </form>
      </div>

      {/* Right: Persona & Quick Commands */}
      <div className="lg:col-span-4 space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-slate-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              Роль тестового пользователя
            </h3>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            Переключайте роль и разрешение школы, чтобы проверить доступ к списку учеников и объявлениям.
          </p>
          <div className="mt-4 space-y-2">
            {[
              {
                id: 'student-locked',
                label: 'Ученик (без доступа к спискам)',
                role: 'student' as UserRole,
                approved: false,
              },
              {
                id: 'student-approved',
                label: 'Ученик (одобрен школой)',
                role: 'student' as UserRole,
                approved: true,
              },
              {
                id: 'teacher',
                label: 'Учитель (видит объявления учителей)',
                role: 'teacher' as UserRole,
                approved: true,
              },
              {
                id: 'admin',
                label: 'Администратор школы',
                role: 'admin' as UserRole,
                approved: true,
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={loading}
                onClick={() => void handleRolePreset(item.role, item.approved)}
                className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                  activePreset === item.id
                    ? 'border-blue-700 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-slate-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              Быстрые команды бота
            </h3>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                disabled={loading}
                onClick={() => void sendUpdate({ text: cmd, label: cmd })}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
              >
                {cmd}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
