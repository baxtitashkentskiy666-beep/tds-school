import React, { useState } from 'react';
import { Lock, MessageSquare, Shield } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api.ts';
import { BotSimulator } from './BotSimulator.tsx';

interface AuthGateProps {
  configured: boolean;
  defaultUsername: string;
  onAuthenticated: (username: string) => void;
}

export function AuthGate({
  configured,
  defaultUsername,
  onAuthenticated,
}: AuthGateProps) {
  const [view, setView] = useState<'auth' | 'simulator'>('auth');
  const [username, setUsername] = useState(defaultUsername || 'admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!configured && password !== confirmPassword) {
      setError('Пароли не совпадают');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = configured ? '/api/auth/login' : '/api/auth/setup';
      const res = await apiFetch<{ token: string; username: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.username);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка авторизации');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            TDS School Bot
          </span>

          <nav className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setView('auth')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                view === 'auth'
                  ? 'text-blue-700 underline underline-offset-8'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Панель администратора
            </button>
            <button
              type="button"
              onClick={() => setView('simulator')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                view === 'simulator'
                  ? 'text-blue-700 underline underline-offset-8'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Симулятор Telegram-бота
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setView(view === 'auth' ? 'simulator' : 'auth')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {view === 'auth' ? (
              <>
                <MessageSquare className="h-3.5 w-3.5" />
                Проверить бота
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                Вход для админа
              </>
            )}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        {view === 'simulator' ? (
          <BotSimulator />
        ) : (
          <div className="mx-auto max-w-md">
            <div className="rounded-xl border border-slate-200 bg-white p-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-blue-700">
                <Shield className="h-5 w-5" />
              </div>

              <h1 className="mt-5 text-xl font-bold text-slate-900">
                {configured
                  ? 'Вход в панель администратора'
                  : 'Первичная настройка администратора'}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {configured
                  ? 'Введите логин и пароль для управления классами, расписанием, питанием, учителями и рассылками школы TDS.'
                  : 'Задайте логин и пароль администратора для защиты панели управления. При задании ADMIN_PASSWORD в переменных окружения будет использоваться он.'}
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Логин администратора
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    placeholder="admin"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Пароль
                  </label>
                  <input
                    type="password"
                    required
                    minLength={configured ? 1 : 6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    placeholder={configured ? 'Введите пароль' : 'Минимум 6 символов'}
                  />
                </div>

                {!configured && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Подтвердите пароль
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      placeholder="Повторите пароль"
                    />
                  </div>
                )}

                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
                >
                  {submitting
                    ? 'Проверка...'
                    : configured
                      ? 'Войти в панель'
                      : 'Создать администратора и войти'}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
