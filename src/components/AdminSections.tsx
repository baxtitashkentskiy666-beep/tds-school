import React, { useState } from 'react';
import {
  Check,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type {
  Announcement,
  AnnouncementAudience,
  BellSlot,
  BellSlotType,
  BotUser,
  DashboardSummary,
  MealEntry,
  MealPeriod,
  MealType,
  ScheduleEntry,
  SchoolClass,
  SchoolInfo,
  Student,
  Teacher,
  UserRole,
  WebhookStatus,
  Weekday,
} from '../types/school.ts';

const WEEKDAYS: Weekday[] = [
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
];

const MEAL_NAMES: Record<MealType, string> = {
  breakfast: 'Завтрак',
  lunch: 'Обед',
  snack: 'Полдник',
};

const BELL_TYPE_NAMES: Record<BellSlotType, string> = {
  lesson: 'Урок',
  break: 'Перемена',
  big_break: 'Большая перемена',
  lunch: 'Обед',
};

const ROLE_NAMES: Record<UserRole, string> = {
  student: 'Ученик',
  teacher: 'Учитель',
  admin: 'Администратор',
};

const AUDIENCE_NAMES: Record<AnnouncementAudience, string> = {
  all: 'Вся школа',
  class: 'Отдельный класс',
  teachers: 'Учителям',
};

function TeacherAvatar({ photoUrl, name }: { photoUrl: string; name: string }) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if (!photoUrl || failed) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700">
        {initials || 'ТД'}
      </div>
    );
  }
  return (
    <img
      src={photoUrl}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover"
    />
  );
}

// 1. Overview & Webhook
export function OverviewSection({
  summary,
  webhookStatus,
  onNavigate,
  onRefresh,
  notify,
}: {
  summary: DashboardSummary | null;
  webhookStatus: WebhookStatus | null;
  onNavigate: (tab: string) => void;
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [registering, setRegistering] = useState(false);

  const handleRegisterWebhook = async () => {
    setRegistering(true);
    try {
      const res = await apiFetch<{ registration: { ok: boolean; message: string } }>(
        '/api/admin/webhook/register',
        { method: 'POST' },
      );
      notify(res.registration.message, !res.registration.ok);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка проверки Webhook', true);
    } finally {
      setRegistering(false);
    }
  };

  if (!summary || !webhookStatus) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Классы школы</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.classesCount}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('classes')}
            className="mt-2 text-xs font-medium text-blue-700 hover:underline"
          >
            Управлять классами
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Ученики в базе</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.studentsCount}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="mt-2 text-xs font-medium text-blue-700 hover:underline"
          >
            Список учеников
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Преподаватели</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.teachersCount}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('teachers')}
            className="mt-2 text-xs font-medium text-blue-700 hover:underline"
          >
            Кадры школы
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Заявки на доступ к спискам</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.pendingAccessRequestsCount}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('users')}
            className="mt-2 text-xs font-medium text-blue-700 hover:underline"
          >
            Проверить пользователей
          </button>
        </div>
      </div>

      {/* Webhook & Persistence Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Telegram Webhook (HTTPS-режим)
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Обновления принимаются исключительно через POST /webhook без Long Polling и getUpdates.
              </p>
            </div>
            <button
              type="button"
              disabled={registering}
              onClick={handleRegisterWebhook}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${registering ? 'animate-spin' : ''}`} />
              Зарегистрировать Webhook
            </button>
          </div>

          <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100 text-sm">
            <div className="flex items-center justify-between py-3">
              <span className="text-slate-600">Токен бота (BOT_TOKEN)</span>
              <span
                className={`font-medium ${
                  webhookStatus.botConfigured ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {webhookStatus.botConfigured ? 'Настроен в окружении' : 'Не задан в .env'}
              </span>
            </div>

            <div className="flex items-center justify-between py-3">
              <span className="text-slate-600">HTTPS URL (WEBHOOK_URL)</span>
              <span className="font-mono text-xs text-slate-800">
                {webhookStatus.webhookUrl || 'Не задан (требуется https://.../webhook)'}
              </span>
            </div>

            <div className="flex items-center justify-between py-3">
              <span className="text-slate-600">Секретный заголовок (WEBHOOK_SECRET)</span>
              <span
                className={`font-medium ${
                  webhookStatus.secretConfigured ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {webhookStatus.secretConfigured ? 'Включён (X-Telegram-Bot-Api-Secret-Token)' : 'Не задан'}
              </span>
            </div>

            <div className="flex items-center justify-between py-3">
              <span className="text-slate-600">Статус регистрации setWebhook</span>
              <span
                className={`text-xs font-medium ${
                  webhookStatus.lastWebhookRegistration.ok ? 'text-emerald-700' : 'text-slate-700'
                }`}
              >
                {webhookStatus.lastWebhookRegistration.message}
              </span>
            </div>

            <div className="flex items-center justify-between py-3">
              <span className="text-slate-600">Обработано уникальных Update ID</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {webhookStatus.processedUpdatesCount}
              </span>
            </div>

            <div className="flex items-center justify-between py-3">
              <span className="text-slate-600">Режим хранения данных</span>
              <span className="font-medium text-slate-900">
                {webhookStatus.mode === 'postgresql'
                  ? 'PostgreSQL (DATABASE_URL)'
                  : 'Локальное серверное хранилище (резерв без DATABASE_URL)'}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Быстрые действия администратора
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Переход к основным задачам ежедневного управления школой TDS.
          </p>
          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('announcements')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-left text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
            >
              <span>Опубликовать объявление и отправить уведомление</span>
              <span className="text-xs text-blue-700">Открыть</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-left text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
            >
              <span>Изменить расписание уроков по классам</span>
              <span className="text-xs text-blue-700">Открыть</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('meals')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-left text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
            >
              <span>Обновить меню питания на сегодня и завтра</span>
              <span className="text-xs text-blue-700">Открыть</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="flex w-full items-center justify-between rounded-lg border border-blue-200 bg-blue-50/50 px-4 py-3 text-left text-sm font-medium text-blue-900 transition-colors hover:bg-blue-50"
            >
              <span>Протестировать команды в симуляторе бота</span>
              <span className="text-xs font-semibold text-blue-700">Запустить</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// 2. Classes Section
export function ClassesSection({
  classes,
  students,
  onRefresh,
  notify,
}: {
  classes: SchoolClass[];
  students: Student[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [grade, setGrade] = useState(7);
  const [section, setSection] = useState('C');
  const [homeroomTeacher, setHomeroomTeacher] = useState('');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  const countByClass = new Map<number, number>();
  students.forEach((s) => countByClass.set(s.classId, (countByClass.get(s.classId) || 0) + 1));

  const filtered = classes.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.homeroomTeacher.toLowerCase().includes(search.toLowerCase()),
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/admin/classes', {
        method: 'POST',
        body: JSON.stringify({ grade, section, homeroomTeacher }),
      });
      setHomeroomTeacher('');
      notify(`Класс ${grade}-${section.toUpperCase()} добавлен`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка создания класса', true);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cls: SchoolClass) => {
    try {
      await apiFetch(`/api/admin/classes/${cls.id}`, { method: 'DELETE' });
      notify(`Класс ${cls.name} удалён`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка удаления', true);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-4 sm:items-end"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700">Параллель (1–11)</label>
          <input
            type="number"
            min={1}
            max={11}
            value={grade}
            onChange={(e) => setGrade(Number(e.target.value))}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Буква</label>
          <input
            type="text"
            maxLength={3}
            required
            value={section}
            onChange={(e) => setSection(e.target.value.toUpperCase())}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Классный руководитель</label>
          <input
            type="text"
            value={homeroomTeacher}
            onChange={(e) => setHomeroomTeacher(e.target.value)}
            placeholder="Например, Иванова Елена"
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Добавить класс
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="text-sm font-semibold text-slate-900">
            Все классы · <span className="font-mono tabular-nums">{filtered.length}</span>
          </div>
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по классу или руководителю"
              className="w-full rounded-lg border border-slate-200 py-1.5 pl-9 pr-3 text-xs focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-2.5">Класс</th>
                <th className="px-5 py-2.5">Параллель</th>
                <th className="px-5 py-2.5">Классный руководитель</th>
                <th className="px-5 py-2.5 text-right">Учеников</th>
                <th className="px-5 py-2.5 text-right">Действие</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((cls) => (
                <tr key={cls.id} className="hover:bg-slate-50">
                  <td className="px-5 py-2.5 font-mono font-semibold text-slate-900">{cls.name}</td>
                  <td className="px-5 py-2.5 text-slate-600 tabular-nums">{cls.grade} класс</td>
                  <td className="px-5 py-2.5 text-slate-700">{cls.homeroomTeacher || '—'}</td>
                  <td className="px-5 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                    {countByClass.get(cls.id) || 0}
                  </td>
                  <td className="px-5 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => void handleDelete(cls)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Удалить
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">
                    Классы не найдены.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// 3. Schedule Section
export function ScheduleSection({
  classes,
  schedules,
  onRefresh,
  notify,
}: {
  classes: SchoolClass[];
  schedules: ScheduleEntry[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const defaultClassId = classes.find((c) => c.name === '7-A')?.id || classes[0]?.id || 0;
  const [selectedClassId, setSelectedClassId] = useState<number>(defaultClassId);
  const [selectedDay, setSelectedDay] = useState<Weekday>('Понедельник');
  const [editingId, setEditingId] = useState<number | null>(null);

  const [lessonNumber, setLessonNumber] = useState(6);
  const [startTime, setStartTime] = useState('13:30');
  const [endTime, setEndTime] = useState('14:15');
  const [subject, setSubject] = useState('');
  const [room, setRoom] = useState('');
  const [teacherName, setTeacherName] = useState('');

  const activeClassId = classes.some((c) => c.id === selectedClassId)
    ? selectedClassId
    : classes[0]?.id || 0;

  const dayLessons = schedules
    .filter((s) => s.classId === activeClassId && s.weekday === selectedDay)
    .sort((a, b) => a.lessonNumber - b.lessonNumber);

  const startEdit = (entry: ScheduleEntry) => {
    setEditingId(entry.id);
    setLessonNumber(entry.lessonNumber);
    setStartTime(entry.startTime);
    setEndTime(entry.endTime);
    setSubject(entry.subject);
    setRoom(entry.room);
    setTeacherName(entry.teacherName);
  };

  const resetForm = () => {
    setEditingId(null);
    setLessonNumber(dayLessons.length + 1);
    setStartTime('08:30');
    setEndTime('09:15');
    setSubject('');
    setRoom('');
    setTeacherName('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiFetch(`/api/admin/schedules/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({
            classId: activeClassId,
            weekday: selectedDay,
            lessonNumber,
            startTime,
            endTime,
            subject,
            room,
            teacherName,
          }),
        });
        notify('Урок обновлён');
      } else {
        await apiFetch('/api/admin/schedules', {
          method: 'POST',
          body: JSON.stringify({
            classId: activeClassId,
            weekday: selectedDay,
            lessonNumber,
            startTime,
            endTime,
            subject,
            room,
            teacherName,
          }),
        });
        notify('Урок добавлен в расписание');
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка сохранения урока', true);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/admin/schedules/${id}`, { method: 'DELETE' });
      notify('Урок удалён');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка удаления', true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold text-slate-700">Класс:</label>
          <select
            value={activeClassId}
            onChange={(e) => {
              setSelectedClassId(Number(e.target.value));
              setEditingId(null);
            }}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {WEEKDAYS.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => {
                setSelectedDay(day);
                setEditingId(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                selectedDay === day
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {day}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-6 sm:items-end"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700">№ урока</label>
          <input
            type="number"
            min={1}
            max={10}
            value={lessonNumber}
            onChange={(e) => setLessonNumber(Number(e.target.value))}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Начало</label>
          <input
            type="text"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            placeholder="08:30"
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Окончание</label>
          <input
            type="text"
            required
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            placeholder="09:15"
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700">Предмет</label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Математика"
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
          >
            {editingId ? 'Сохранить' : 'Добавить'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-slate-600 hover:bg-slate-50"
              title="Отмена"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th className="px-5 py-2.5">№</th>
              <th className="px-5 py-2.5">Время</th>
              <th className="px-5 py-2.5">Предмет</th>
              <th className="px-5 py-2.5">Кабинет</th>
              <th className="px-5 py-2.5 text-right">Действия</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {dayLessons.map((lesson) => (
              <tr key={lesson.id} className="hover:bg-slate-50">
                <td className="px-5 py-2.5 font-mono text-slate-600 tabular-nums">
                  {lesson.lessonNumber}
                </td>
                <td className="px-5 py-2.5 font-mono text-slate-800 tabular-nums">
                  {lesson.startTime}–{lesson.endTime}
                </td>
                <td className="px-5 py-2.5 font-medium text-slate-900">{lesson.subject}</td>
                <td className="px-5 py-2.5 font-mono text-slate-600">{lesson.room || '—'}</td>
                <td className="px-5 py-2.5 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(lesson)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Изменить
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(lesson.id)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Удалить
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {dayLessons.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">
                  На {selectedDay.toLowerCase()} уроков ещё нет. Добавьте первый урок выше.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 4. Meals Section
export function MealsSection({
  meals,
  onRefresh,
  notify,
}: {
  meals: MealEntry[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [period, setPeriod] = useState<MealPeriod>('today');
  const [drafts, setDrafts] = useState<Record<string, { timeRange: string; menu: string }>>({});

  const mealTypes: MealType[] = ['breakfast', 'lunch', 'snack'];

  const getDraft = (type: MealType) => {
    const key = `${period}:${type}`;
    if (drafts[key]) return drafts[key];
    const found = meals.find((m) => m.period === period && m.mealType === type);
    return {
      timeRange: found?.timeRange || '',
      menu: found?.menu || '',
    };
  };

  const setDraftField = (type: MealType, field: 'timeRange' | 'menu', value: string) => {
    const key = `${period}:${type}`;
    const current = getDraft(type);
    setDrafts((prev) => ({
      ...prev,
      [key]: { ...current, [field]: value },
    }));
  };

  const handleSaveMeal = async (type: MealType) => {
    const draft = getDraft(type);
    try {
      await apiFetch('/api/admin/meals', {
        method: 'PUT',
        body: JSON.stringify({
          period,
          mealType: type,
          timeRange: draft.timeRange,
          menu: draft.menu,
        }),
      });
      notify(`Меню «${MEAL_NAMES[type]}» сохранено`);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка сохранения меню', true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {(['today', 'tomorrow'] as MealPeriod[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                period === p
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {p === 'today' ? 'Меню на сегодня' : 'Меню на завтра'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {mealTypes.map((type) => {
          const draft = getDraft(type);
          return (
            <div key={type} className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-slate-900">{MEAL_NAMES[type]}</h3>
              <div className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Время</label>
                  <input
                    type="text"
                    value={draft.timeRange}
                    onChange={(e) => setDraftField(type, 'timeRange', e.target.value)}
                    placeholder="08:00–08:25"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Состав меню</label>
                  <textarea
                    rows={4}
                    value={draft.menu}
                    onChange={(e) => setDraftField(type, 'menu', e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveMeal(type)}
                  className="w-full rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
                >
                  Сохранить {MEAL_NAMES[type].toLowerCase()}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// 5. Bell Schedule Section
export function BellsSection({
  bells,
  onRefresh,
  notify,
}: {
  bells: BellSlot[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [slotOrder, setSlotOrder] = useState(bells.length + 1);
  const [title, setTitle] = useState('');
  const [slotType, setSlotType] = useState<BellSlotType>('lesson');
  const [startTime, setStartTime] = useState('15:15');
  const [endTime, setEndTime] = useState('16:00');
  const [durationMinutes, setDurationMinutes] = useState(45);

  const reset = () => {
    setEditingId(null);
    setSlotOrder(bells.length + 1);
    setTitle('');
    setSlotType('lesson');
    setStartTime('15:15');
    setEndTime('16:00');
    setDurationMinutes(45);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { slotOrder, title, slotType, startTime, endTime, durationMinutes };
      if (editingId) {
        await apiFetch(`/api/admin/bells/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notify('Время звонка обновлено');
      } else {
        await apiFetch('/api/admin/bells', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('Слот добавлен');
      }
      reset();
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка сохранения', true);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSave}
        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-7 sm:items-end"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700">Порядок</label>
          <input
            type="number"
            value={slotOrder}
            onChange={(e) => setSlotOrder(Number(e.target.value))}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700">Название</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Большая перемена"
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Тип</label>
          <select
            value={slotType}
            onChange={(e) => setSlotType(e.target.value as BellSlotType)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
          >
            {Object.entries(BELL_TYPE_NAMES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Начало</label>
          <input
            type="text"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Конец</label>
          <input
            type="text"
            required
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            {editingId ? 'Сохранить' : 'Добавить'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={reset}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-slate-600 hover:bg-slate-50"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th className="px-5 py-2.5">#</th>
              <th className="px-5 py-2.5">Название</th>
              <th className="px-5 py-2.5">Тип</th>
              <th className="px-5 py-2.5">Время</th>
              <th className="px-5 py-2.5 text-right">Длительность</th>
              <th className="px-5 py-2.5 text-right">Действия</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {bells.map((b) => (
              <tr key={b.id} className="hover:bg-slate-50">
                <td className="px-5 py-2.5 font-mono text-slate-500 tabular-nums">{b.slotOrder}</td>
                <td className="px-5 py-2.5 font-medium text-slate-900">{b.title}</td>
                <td className="px-5 py-2.5 text-slate-600">{BELL_TYPE_NAMES[b.slotType]}</td>
                <td className="px-5 py-2.5 font-mono text-slate-800 tabular-nums">
                  {b.startTime}–{b.endTime}
                </td>
                <td className="px-5 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                  {b.durationMinutes} мин
                </td>
                <td className="px-5 py-2.5 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(b.id);
                        setSlotOrder(b.slotOrder);
                        setTitle(b.title);
                        setSlotType(b.slotType);
                        setStartTime(b.startTime);
                        setEndTime(b.endTime);
                        setDurationMinutes(b.durationMinutes);
                      }}
                      className="rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                    >
                      Изменить
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/bells/${b.id}`, { method: 'DELETE' });
                        notify('Слот удалён');
                        await onRefresh();
                      }}
                      className="rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Удалить
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 6. Teachers Section
export function TeachersSection({
  teachers,
  onRefresh,
  notify,
}: {
  teachers: Teacher[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [subject, setSubject] = useState('');
  const [classesTaught, setClassesTaught] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [bio, setBio] = useState('');

  const reset = () => {
    setEditingId(null);
    setFirstName('');
    setLastName('');
    setSubject('');
    setClassesTaught('');
    setPhotoUrl('');
    setBio('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { firstName, lastName, subject, classesTaught, photoUrl, bio };
      if (editingId) {
        await apiFetch(`/api/admin/teachers/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notify('Профиль учителя обновлён');
      } else {
        await apiFetch('/api/admin/teachers', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('Учитель добавлен');
      }
      reset();
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка сохранения', true);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSave}
        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-3"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700">Имя</label>
          <input
            type="text"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Фамилия</label>
          <input
            type="text"
            required
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Предмет</label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Классы преподавания</label>
          <input
            type="text"
            value={classesTaught}
            onChange={(e) => setClassesTaught(e.target.value)}
            placeholder="7-A, 7-B, 9-A"
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">URL фото (опционально)</label>
          <input
            type="text"
            value={photoUrl}
            onChange={(e) => setPhotoUrl(e.target.value)}
            placeholder="https://..."
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            {editingId ? 'Сохранить изменения' : 'Добавить учителя'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={reset}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
            >
              Отмена
            </button>
          )}
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th className="px-5 py-2.5">Преподаватель</th>
              <th className="px-5 py-2.5">Предмет</th>
              <th className="px-5 py-2.5">Классы</th>
              <th className="px-5 py-2.5 text-right">Действия</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {teachers.map((t) => (
              <tr key={t.id} className="hover:bg-slate-50">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <TeacherAvatar photoUrl={t.photoUrl} name={`${t.firstName} ${t.lastName}`} />
                    <div>
                      <div className="font-semibold text-slate-900">
                        {t.firstName} {t.lastName}
                      </div>
                      {t.bio && <div className="text-xs text-slate-500">{t.bio}</div>}
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3 text-slate-800">{t.subject}</td>
                <td className="px-5 py-3 font-mono text-xs text-slate-600">{t.classesTaught}</td>
                <td className="px-5 py-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(t.id);
                        setFirstName(t.firstName);
                        setLastName(t.lastName);
                        setSubject(t.subject);
                        setClassesTaught(t.classesTaught);
                        setPhotoUrl(t.photoUrl);
                        setBio(t.bio);
                      }}
                      className="rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                    >
                      Изменить
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/teachers/${t.id}`, { method: 'DELETE' });
                        notify('Учитель удалён');
                        await onRefresh();
                      }}
                      className="rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Удалить
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 7. Students Section (strictly First & Last name + Class)
export function StudentsSection({
  classes,
  students,
  onRefresh,
  notify,
}: {
  classes: SchoolClass[];
  students: Student[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [filterClassId, setFilterClassId] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [classId, setClassId] = useState<number>(classes[0]?.id || 0);

  const activeClassId = classes.some((c) => c.id === classId) ? classId : classes[0]?.id || 0;

  const filtered = students.filter((s) => {
    if (filterClassId !== 'all' && s.classId !== Number(filterClassId)) return false;
    const full = `${s.firstName} ${s.lastName} ${s.className || ''}`.toLowerCase();
    return full.includes(search.toLowerCase());
  });

  const reset = () => {
    setEditingId(null);
    setFirstName('');
    setLastName('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { firstName, lastName, classId: activeClassId };
      if (editingId) {
        await apiFetch(`/api/admin/students/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notify('Данные ученика обновлены');
      } else {
        await apiFetch('/api/admin/students', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('Ученик добавлен');
      }
      reset();
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка сохранения', true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-xs text-slate-600">
        Политика защиты персональных данных: в системе хранятся и отображаются только имя, фамилия и класс ученика. Телефоны, адреса и иные личные сведения не собираются и не передаются в Telegram.
      </div>

      <form
        onSubmit={handleSave}
        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-4 sm:items-end"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700">Имя</label>
          <input
            type="text"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Фамилия</label>
          <input
            type="text"
            required
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Класс</label>
          <select
            value={activeClassId}
            onChange={(e) => setClassId(Number(e.target.value))}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            {editingId ? 'Сохранить' : 'Добавить ученика'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={reset}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
            >
              Отмена
            </button>
          )}
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <select
              value={filterClassId}
              onChange={(e) => setFilterClassId(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium focus:border-blue-600 focus:outline-none"
            >
              <option value="all">Все классы ({students.length})</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <span className="text-xs text-slate-500 tabular-nums">Показано: {filtered.length}</span>
          </div>
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск ученика"
              className="w-full rounded-lg border border-slate-200 py-1.5 pl-9 pr-3 text-xs focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th className="px-5 py-2.5">Имя и фамилия</th>
              <th className="px-5 py-2.5">Класс</th>
              <th className="px-5 py-2.5 text-right">Действия</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="px-5 py-2.5 font-medium text-slate-900">
                  {s.firstName} {s.lastName}
                </td>
                <td className="px-5 py-2.5 font-mono text-xs text-slate-700">{s.className}</td>
                <td className="px-5 py-2.5 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(s.id);
                        setFirstName(s.firstName);
                        setLastName(s.lastName);
                        setClassId(s.classId);
                      }}
                      className="rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                    >
                      Изменить
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/students/${s.id}`, { method: 'DELETE' });
                        notify('Ученик удалён');
                        await onRefresh();
                      }}
                      className="rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Удалить
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 8. Announcements & Broadcast Section
export function AnnouncementsSection({
  classes,
  announcements,
  onRefresh,
  notify,
}: {
  classes: SchoolClass[];
  announcements: Announcement[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<AnnouncementAudience>('all');
  const [targetClassId, setTargetClassId] = useState<number>(classes[0]?.id || 0);
  const [sendNotification, setSendNotification] = useState(true);
  const [publishing, setPublishing] = useState(false);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishing(true);
    try {
      const res = await apiFetch<{ sentCount: number }>('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify({
          title,
          body,
          audience,
          targetClassId: audience === 'class' ? targetClassId : null,
          sendNotification,
        }),
      });
      setTitle('');
      setBody('');
      notify(
        sendNotification
          ? `Объявление опубликовано. Отправлено уведомлений в Telegram: ${res.sentCount}`
          : 'Объявление опубликовано без push-рассылки',
      );
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка публикации', true);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form
        onSubmit={handlePublish}
        className="lg:col-span-5 space-y-4 rounded-xl border border-slate-200 bg-white p-6 h-fit"
      >
        <h2 className="text-base font-semibold text-slate-900">Новое объявление</h2>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Заголовок</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Например, Изменение расписания в пятницу"
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Аудитория</label>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1">
            {(['all', 'class', 'teachers'] as AnnouncementAudience[]).map((aud) => (
              <button
                key={aud}
                type="button"
                onClick={() => setAudience(aud)}
                className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                  audience === aud
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {AUDIENCE_NAMES[aud]}
              </button>
            ))}
          </div>
        </div>

        {audience === 'class' && (
          <div>
            <label className="block text-xs font-semibold text-slate-700">Целевой класс</label>
            <select
              value={targetClassId}
              onChange={(e) => setTargetClassId(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700">Текст объявления</label>
          <textarea
            rows={4}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Подробности объявления для учеников или учителей..."
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={sendNotification}
            onChange={(e) => setSendNotification(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-700"
          />
          Отправить push-уведомление в Telegram подходящим пользователям
        </label>

        <button
          type="submit"
          disabled={publishing}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {publishing ? 'Публикация...' : 'Опубликовать объявление'}
        </button>
      </form>

      <div className="lg:col-span-7 space-y-3">
        {announcements.map((a) => (
          <div key={a.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{a.title}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>
                    {a.audience === 'class' && a.targetClassName
                      ? `Класс ${a.targetClassName}`
                      : AUDIENCE_NAMES[a.audience]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{a.authorName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {new Date(a.createdAt).toLocaleDateString('ru-RU')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Уведомлений: {a.sentCount}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch(`/api/admin/announcements/${a.id}`, { method: 'DELETE' });
                  notify('Объявление удалено');
                  await onRefresh();
                }}
                className="rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 shrink-0"
              >
                Удалить
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">{a.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// 9. Users & Access Control Section
export function UsersSection({
  classes,
  users,
  onRefresh,
  notify,
}: {
  classes: SchoolClass[];
  users: BotUser[];
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [search, setSearch] = useState('');
  const [onlyPending, setOnlyPending] = useState(false);

  const filtered = users.filter((u) => {
    if (onlyPending && !(u.accessRequested && !u.studentAccessApproved)) return false;
    const target = `${u.fullName} ${u.username} ${u.telegramId} ${u.className || ''}`.toLowerCase();
    return target.includes(search.toLowerCase());
  });

  const patchUser = async (
    id: number,
    patch: Record<string, unknown>,
    successMsg: string,
  ) => {
    try {
      await apiFetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      notify(successMsg);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка обновления пользователя', true);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setOnlyPending(false)}
              className={`rounded-md px-3 py-1 text-xs font-medium ${
                !onlyPending ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Все ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setOnlyPending(true)}
              className={`rounded-md px-3 py-1 text-xs font-medium ${
                onlyPending ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Запросы доступа ({users.filter((u) => u.accessRequested && !u.studentAccessApproved).length})
            </button>
          </div>
        </div>

        <div className="relative w-64">
          <Search className="pointer-events-none absolute left-3 top-2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по имени или Telegram ID"
            className="w-full rounded-lg border border-slate-200 py-1.5 pl-9 pr-3 text-xs focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th className="px-5 py-2.5">Пользователь</th>
              <th className="px-5 py-2.5">Telegram ID</th>
              <th className="px-5 py-2.5">Класс</th>
              <th className="px-5 py-2.5">Роль</th>
              <th className="px-5 py-2.5">Доступ к спискам учеников</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50">
                <td className="px-5 py-3">
                  <div className="font-medium text-slate-900">{u.fullName}</div>
                  {u.username && <div className="text-xs text-slate-500">@{u.username}</div>}
                </td>
                <td className="px-5 py-3 font-mono text-xs text-slate-700 tabular-nums">
                  {u.telegramId}
                </td>
                <td className="px-5 py-3">
                  <select
                    value={u.classId ?? ''}
                    onChange={(e) =>
                      void patchUser(
                        u.id,
                        { classId: e.target.value ? Number(e.target.value) : null },
                        'Класс пользователя обновлён',
                      )
                    }
                    className="rounded-md border border-slate-200 px-2 py-1 text-xs focus:border-blue-600 focus:outline-none"
                  >
                    <option value="">Не выбран</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-5 py-3">
                  <select
                    value={u.role}
                    onChange={(e) =>
                      void patchUser(
                        u.id,
                        { role: e.target.value },
                        `Роль изменена на «${ROLE_NAMES[e.target.value as UserRole]}»`,
                      )
                    }
                    className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium focus:border-blue-600 focus:outline-none"
                  >
                    {Object.entries(ROLE_NAMES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    {u.studentAccessApproved || u.role !== 'student' ? (
                      <>
                        <span className="text-xs font-medium text-emerald-700">Одобрен</span>
                        {u.role === 'student' && (
                          <button
                            type="button"
                            onClick={() =>
                              void patchUser(
                                u.id,
                                { studentAccessApproved: false },
                                'Доступ к списку учеников отозван',
                              )
                            }
                            className="text-xs font-medium text-red-700 hover:underline"
                          >
                            Отозвать
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <span
                          className={`text-xs font-medium ${
                            u.accessRequested ? 'text-amber-700' : 'text-slate-500'
                          }`}
                        >
                          {u.accessRequested ? 'Ожидает одобрения' : 'Закрыт'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void patchUser(
                              u.id,
                              { studentAccessApproved: true, accessRequested: false },
                              'Доступ к списку учеников одобрен',
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md bg-blue-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-800"
                        >
                          <Check className="h-3 w-3" />
                          Одобрить
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 10. School Info Section
export function SchoolInfoSection({
  schoolInfo,
  onRefresh,
  notify,
}: {
  schoolInfo: SchoolInfo;
  onRefresh: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const [form, setForm] = useState<SchoolInfo>(schoolInfo);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/admin/school-info', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      notify('Информация о школе обновлена');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка сохранения', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-3xl space-y-4 rounded-xl border border-slate-200 bg-white p-6"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-700">Название школы</label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Режим работы</label>
          <input
            type="text"
            value={form.workingHours}
            onChange={(e) => setForm({ ...form, workingHours: e.target.value })}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Телефон</label>
          <input
            type="text"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Email</label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700">Адрес</label>
        <input
          type="text"
          value={form.address}
          onChange={(e) => setForm({ ...form, address: e.target.value })}
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700">Слоган</label>
        <input
          type="text"
          value={form.tagline}
          onChange={(e) => setForm({ ...form, tagline: e.target.value })}
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700">Описание школы</label>
        <textarea
          rows={4}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
      >
        {saving ? 'Сохранение...' : 'Сохранить информацию о школе'}
      </button>
    </form>
  );
}
