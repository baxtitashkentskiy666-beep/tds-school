import React, { useState } from 'react';
import {
  CheckCircle2,
  GraduationCap,
  KeyRound,
  LogIn,
  Mail,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  registerWithEmailPassword,
  resendVerificationEmail,
  resetPasswordEmail,
  signInWithEmailPassword,
  signInWithGoogle,
} from '../lib/firebase.ts';
import { createInitialUserProfile } from '../lib/schoolStore.ts';
import type { SchoolClass, UserProfile } from '../types/school.ts';

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err);

  if (code === 'auth/popup-closed-by-user') {
    return 'Окно входа через Google было закрыто.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Вход по электронной почте пока не активирован в Firebase Console (Authentication -> Sign-in method -> Email/Password). Используйте вход через Google или включите провайдер Email/Password.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Неверный email или пароль.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Аккаунт с таким email уже зарегистрирован.';
  }
  if (code === 'auth/weak-password') {
    return 'Пароль должен содержать минимум 6 символов.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Слишком много попыток. Повторите позже.';
  }
  return msg || 'Ошибка авторизации.';
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: () => void;
}

export function AuthModal({ open, onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  if (!open) return null;

  const handleGoogle = async () => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      await signInWithGoogle();
      onAuthenticated();
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');

    try {
      if (mode === 'login') {
        await signInWithEmailPassword(email, password);
        onAuthenticated();
        onClose();
      } else if (mode === 'register') {
        await registerWithEmailPassword(email, password, displayName);
        setInfo(
          'Аккаунт создан. На ваш email отправлено письмо для подтверждения адреса — перейдите по ссылке в письме и нажмите «Обновить статус».',
        );
        onAuthenticated();
      } else {
        await resetPasswordEmail(email);
        setInfo('Письмо со ссылкой для восстановления пароля отправлено на указанный email.');
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Вход в портал TDS School
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Личный кабинет ученика, учителя и защищённые разделы
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5">
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            Войти / зарегистрироваться через Google
          </button>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200" />
            <span>или по электронной почте</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="mb-4 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setInfo('');
              }}
              className={`rounded-md py-1.5 transition-colors ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Вход
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setInfo('');
              }}
              className={`rounded-md py-1.5 transition-colors ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Регистрация
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setError('');
                setInfo('');
              }}
              className={`rounded-md py-1.5 transition-colors ${
                mode === 'reset' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Восстановить
            </button>
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Имя и фамилия
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Например, Амир Каримов"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Электронная почта
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Пароль
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Минимум 6 символов"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            {info && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              {mode === 'login' && (
                <>
                  <Mail className="h-4 w-4 text-slate-500" />
                  Войти по почте
                </>
              )}
              {mode === 'register' && (
                <>
                  <UserCheck className="h-4 w-4 text-slate-500" />
                  Зарегистрироваться
                </>
              )}
              {mode === 'reset' && (
                <>
                  <KeyRound className="h-4 w-4 text-slate-500" />
                  Отправить ссылку сброса
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

interface EmailVerificationBannerProps {
  user: User;
  onRefreshed: () => void;
}

export function EmailVerificationBanner({ user, onRefreshed }: EmailVerificationBannerProps) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const handleResend = async () => {
    setBusy(true);
    setErr('');
    try {
      await resendVerificationEmail(user);
      setSent(true);
    } catch (e) {
      setErr(formatAuthError(e));
    } finally {
      setBusy(false);
    }
  };

  const handleCheck = async () => {
    setBusy(true);
    await user.reload();
    onRefreshed();
    setBusy(false);
  };

  return (
    <div className="mx-auto my-8 max-w-xl rounded-xl border border-amber-200 bg-amber-50 p-6">
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div>
          <h3 className="font-display text-base font-bold text-slate-900">
            Подтвердите электронную почту
          </h3>
          <p className="mt-1 text-sm text-slate-700">
            Мы отправили письмо подтверждения на адрес{' '}
            <span className="font-semibold">{user.email}</span>. Перейдите по ссылке в письме, чтобы открыть личный кабинет.
          </p>
          {sent && (
            <p className="mt-2 text-xs font-medium text-emerald-700">
              Письмо отправлено повторно.
            </p>
          )}
          {err && <p className="mt-2 text-xs text-red-700">{err}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleCheck}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Я подтвердил(а) email
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleResend}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Отправить письмо ещё раз
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface RoleOnboardingCardProps {
  firebaseUser: User;
  classes: SchoolClass[];
  onProfileCreated: (profile: UserProfile) => void;
}

export function RoleOnboardingCard({
  firebaseUser,
  classes,
  onProfileCreated,
}: RoleOnboardingCardProps) {
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [displayName, setDisplayName] = useState(
    firebaseUser.displayName || firebaseUser.email?.split('@')[0] || '',
  );
  const [classId, setClassId] = useState(classes[0]?.id || '7-A');
  const [taughtClasses, setTaughtClasses] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const selectedClass = classes.find((c) => c.id === classId) || classes[0];
      const created = await createInitialUserProfile({
        uid: firebaseUser.uid,
        displayName,
        email: firebaseUser.email || '',
        role,
        classId: role === 'student' ? selectedClass?.id || '7-A' : '',
        className: role === 'student' ? selectedClass?.name || '7-A' : '',
        taughtClasses: role === 'teacher' ? taughtClasses : '',
      });
      onProfileCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить профиль');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto my-10 max-w-xl rounded-xl border border-slate-200 bg-white p-8 shadow-xs">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Настройка профиля TDS School
          </h2>
          <p className="text-xs text-slate-500">
            Выберите вашу роль при первом входе на школьный портал
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            1. Ваша роль в школе
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRole('student')}
              className={`rounded-xl border p-4 text-left transition-colors ${
                role === 'student'
                  ? 'border-blue-700 bg-blue-50/70'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-slate-900">Ученик</span>
                {role === 'student' && <CheckCircle2 className="h-4 w-4 text-blue-700" />}
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Расписание своего класса, меню столовой и учебные объявления
              </p>
            </button>

            <button
              type="button"
              onClick={() => setRole('teacher')}
              className={`rounded-xl border p-4 text-left transition-colors ${
                role === 'teacher'
                  ? 'border-blue-700 bg-blue-50/70'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-slate-900">Учитель</span>
                {role === 'teacher' && <CheckCircle2 className="h-4 w-4 text-blue-700" />}
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Рабочее расписание, списки учеников по классам и уведомления
              </p>
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Роль администратора назначается исключительно владельцем системы через защищённую панель.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Имя и фамилия
          </label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        {role === 'student' ? (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Выберите ваш класс (1-A – 11-B)
            </label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} — классный руководитель: {cls.homeroomTeacher}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              После сохранения сменить класс можно будет только после подтверждения администратора.
            </p>
          </div>
        ) : (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Классы, в которых вы преподаёте (через запятую)
            </label>
            <input
              type="text"
              value={taughtClasses}
              onChange={(e) => setTaughtClasses(e.target.value)}
              placeholder="Например: 7-A, 7-B, 9-A"
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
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
          disabled={busy}
          className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
        >
          {busy ? 'Сохранение профиля...' : 'Завершить настройку и войти в кабинет'}
        </button>
      </form>
    </div>
  );
}
