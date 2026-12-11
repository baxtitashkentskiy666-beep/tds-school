import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Database,
  Info,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  Utensils,
  Webhook,
  X,
} from 'lucide-react';
import { WEEKDAYS } from '../database/seed.ts';
import { authFetch } from '../lib/firebase.ts';
import {
  adminCreateAnnouncement,
  adminDeleteDoc,
  adminReviewClassChangeRequest,
  adminSaveSchoolInfo,
  adminUpdateAnnouncement,
  adminUpdateUserRoleAndAccess,
  adminUpsertBellSlot,
  adminUpsertClass,
  adminUpsertEvent,
  adminUpsertMeal,
  adminUpsertSchedule,
  adminUpsertStudent,
  adminUpsertTeacher,
  fetchAdminAllUsers,
  fetchAdminClassChangeRequests,
  fetchAuthorizedStudents,
  seedAllSchoolCollections,
} from '../lib/schoolStore.ts';
import type {
  Announcement,
  AnnouncementCategory,
  BellSlot,
  BellSlotType,
  ClassChangeRequest,
  MealEntry,
  MealPeriod,
  MealType,
  ScheduleEntry,
  SchoolClass,
  SchoolEvent,
  SchoolInfo,
  Student,
  Teacher,
  UserProfile,
  UserRole,
  WebhookStatus,
  Weekday,
} from '../types/school.ts';

interface AdminPanelProps {
  classes: SchoolClass[];
  schedules: ScheduleEntry[];
  meals: MealEntry[];
  bells: BellSlot[];
  teachers: Teacher[];
  announcements: Announcement[];
  events: SchoolEvent[];
  schoolInfo: SchoolInfo;
  hasFirestoreSeed: boolean;
  notify: (text: string, isError?: boolean) => void;
}

type AdminTab =
  | 'overview'
  | 'schedules'
  | 'meals'
  | 'bells'
  | 'teachers'
  | 'students'
  | 'announcements'
  | 'users'
  | 'school';

export function AdminPanel({
  classes,
  schedules,
  meals,
  bells,
  teachers,
  announcements,
  events,
  schoolInfo,
  hasFirestoreSeed,
  notify,
}: AdminPanelProps) {
  const [codeStatus, setCodeStatus] = useState<{
    configured: boolean;
    envManaged: boolean;
  } | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [secretInput, setSecretInput] = useState('');
  const [codeBusy, setCodeBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [students, setStudents] = useState<Student[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [classRequests, setClassRequests] = useState<ClassChangeRequest[]>([]);
  const [webhookStatus, setWebhookStatus] = useState<WebhookStatus | null>(null);
  const [busy, setBusy] = useState(false);

  // Schedule form state
  const [schClassId, setSchClassId] = useState(classes[0]?.id || '7-A');
  const [schDay, setSchDay] = useState<Weekday>('Понедельник');
  const [schForm, setSchForm] = useState({
    id: '',
    lessonNumber: 1,
    startTime: '08:30',
    endTime: '09:15',
    subject: '',
    room: '',
    teacherName: '',
  });

  // Meal form state
  const [mealPeriod, setMealPeriod] = useState<MealPeriod>('today');
  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [mealTime, setMealTime] = useState('08:00–08:25');
  const [mealMenu, setMealMenu] = useState('');
  const [mealPhoto, setMealPhoto] = useState('/src/assets/images/meal_school_breakfast_1796984014526.jpg');

  // Bell form state
  const [bellForm, setBellForm] = useState({
    id: '',
    slotOrder: 1,
    title: '',
    slotType: 'lesson' as BellSlotType,
    startTime: '08:30',
    endTime: '09:15',
    durationMinutes: 45,
  });

  // Teacher form state
  const [teacherForm, setTeacherForm] = useState<Teacher>({
    id: '',
    firstName: '',
    lastName: '',
    subject: '',
    classesTaught: '',
    photoUrl: '',
    bio: '',
    teacherEmail: '',
  });

  // Student & Class forms
  const [studentClassFilter, setStudentClassFilter] = useState(classes[0]?.id || '7-A');
  const [studentForm, setStudentForm] = useState({
    id: '',
    firstName: '',
    lastName: '',
    classId: classes[0]?.id || '7-A',
  });
  const [classForm, setClassForm] = useState({
    name: '',
    grade: 7,
    section: 'A',
    homeroomTeacher: '',
  });

  // Announcement & Event forms
  const [annForm, setAnnForm] = useState({
    id: '',
    title: '',
    body: '',
    category: 'news' as AnnouncementCategory,
    targetClassId: '',
    authorName: 'Администрация TDS',
    publishedDate: new Date().toISOString().slice(0, 10),
  });
  const [evtForm, setEvtForm] = useState<SchoolEvent>({
    id: '',
    title: '',
    date: new Date().toISOString().slice(0, 10),
    time: '14:00',
    location: '',
    description: '',
    audience: '1–11 классы',
  });

  // School info form
  const [infoForm, setInfoForm] = useState<SchoolInfo>(schoolInfo);
  useEffect(() => {
    setInfoForm(schoolInfo);
  }, [schoolInfo]);

  useEffect(() => {
    authFetch<{ configured: boolean; envManaged: boolean }>('/api/admin-code/status')
      .then(setCodeStatus)
      .catch(() => setCodeStatus({ configured: false, envManaged: false }));
  }, []);

  const loadProtectedAdminData = useCallback(async () => {
    try {
      const [studs, allUsers, reqs] = await Promise.all([
        fetchAuthorizedStudents('admin'),
        fetchAdminAllUsers(),
        fetchAdminClassChangeRequests(),
      ]);
      setStudents(studs);
      setUsers(allUsers);
      setClassRequests(reqs);

      const wh = await authFetch<WebhookStatus>('/api/webhook/status').catch(() => null);
      if (wh) setWebhookStatus(wh);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка загрузки данных администратора', true);
    }
  }, [notify]);

  useEffect(() => {
    if (unlocked) {
      void loadProtectedAdminData();
    }
  }, [unlocked, loadProtectedAdminData]);

  useEffect(() => {
    const existingMeal = meals.find(
      (m) => m.period === mealPeriod && m.mealType === mealType,
    );
    if (existingMeal) {
      setMealTime(existingMeal.timeRange);
      setMealMenu(existingMeal.menu);
      setMealPhoto(existingMeal.photoUrl);
    }
  }, [meals, mealPeriod, mealType]);

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeBusy(true);
    try {
      const endpoint = codeStatus?.configured
        ? '/api/admin-code/verify'
        : '/api/admin-code/claim';
      await authFetch<{ unlocked: boolean }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ accessCode: secretInput }),
      });
      setUnlocked(true);
      setSecretInput('');
      notify('Панель администратора разблокирована');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Неверный секретный код', true);
    } finally {
      setCodeBusy(false);
    }
  };

  if (!codeStatus) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Проверка защиты панели администратора...
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="mx-auto my-8 max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-xs">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <KeyRound className="h-5 w-5" />
        </div>
        <h1 className="font-display text-xl font-bold text-slate-900">
          {codeStatus.configured
            ? 'Секретный код школы'
            : 'Первичная настройка кода администратора'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {codeStatus.configured
            ? 'Для входа в административную панель TDS School подтвердите дополнительный секретный код школы.'
            : 'Задайте секретный код школы (от 6 символов), который потребуется при входе в панель администратора.'}
        </p>

        <form onSubmit={handlePasscodeSubmit} className="mt-5 space-y-4">
          <input
            type="password"
            required
            minLength={6}
            value={secretInput}
            onChange={(e) => setSecretInput(e.target.value)}
            placeholder="Введите секретный код школы"
            className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={codeBusy}
            className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {codeBusy
              ? 'Проверка...'
              : codeStatus.configured
                ? 'Открыть панель администратора'
                : 'Сохранить код и открыть панель'}
          </button>
        </form>
      </div>
    );
  }

  const handleSeedFirestore = async () => {
    setBusy(true);
    try {
      await seedAllSchoolCollections();
      await loadProtectedAdminData();
      notify('Начальные данные TDS School записаны в Firebase Firestore');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка записи в Firestore', true);
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterWebhook = async () => {
    setBusy(true);
    try {
      const res = await authFetch<{
        registration: WebhookStatus['lastWebhookRegistration'];
      }>('/api/webhook/register', { method: 'POST' });
      notify(res.registration.message, !res.registration.ok);
      await loadProtectedAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка регистрации Webhook', true);
    } finally {
      setBusy(false);
    }
  };

  const filteredLessons = schedules
    .filter((s) => s.classId === schClassId && s.weekday === schDay)
    .sort((a, b) => a.lessonNumber - b.lessonNumber);

  const ADMIN_TABS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Обзор и база', icon: Database },
    { id: 'schedules', label: 'Расписание', icon: Calendar },
    { id: 'meals', label: 'Питание', icon: Utensils },
    { id: 'bells', label: 'Звонки', icon: Clock },
    { id: 'teachers', label: 'Учителя', icon: BookOpen },
    { id: 'students', label: 'Ученики и классы', icon: Users },
    { id: 'announcements', label: 'Объявления и события', icon: Bell },
    { id: 'users', label: 'Роли и заявки', icon: ShieldCheck },
    { id: 'school', label: 'О школе', icon: Info },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            Защищённая панель администратора
          </p>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Управление школой TDS School (Firebase Firestore)
          </h1>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleSeedFirestore}
          className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60"
        >
          <Database className="h-3.5 w-3.5" />
          {hasFirestoreSeed
            ? 'Обновить демо-данные в Firestore'
            : 'Заполнить Firestore начальными данными'}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {ADMIN_TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-blue-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">Классы</div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {classes.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">Уроков в базе</div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {schedules.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">Учителей</div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {teachers.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">Учеников в списке</div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {students.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">Объявлений</div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {announcements.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500">Заявок на смену класса</div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {classRequests.filter((r) => r.status === 'pending').length}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Webhook className="h-4 w-4 text-blue-700" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  Telegram Webhook
                </h2>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleRegisterWebhook}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Обновить
              </button>
            </div>
            {webhookStatus ? (
              <div className="mt-4 space-y-2 text-xs text-slate-600">
                <div>
                  BOT_TOKEN:{' '}
                  <span className="font-semibold text-slate-900">
                    {webhookStatus.botConfigured ? 'Задан' : 'Не задан'}
                  </span>
                </div>
                <div>
                  HTTPS Webhook:{' '}
                  <span className="font-semibold text-slate-900">
                    {webhookStatus.webhookUrl || 'Не задан'}
                  </span>
                </div>
                <div>
                  Статус:{' '}
                  <span className="font-semibold text-slate-900">
                    {webhookStatus.lastWebhookRegistration.message}
                  </span>
                </div>
                <div>
                  Обработано обновлений:{' '}
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {webhookStatus.processedUpdatesCount}
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-slate-500">
                Статус Telegram Webhook недоступен.
              </p>
            )}
          </div>
        </div>
      )}

      {tab === 'schedules' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <select
                value={schClassId}
                onChange={(e) => setSchClassId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    Класс {c.name}
                  </option>
                ))}
              </select>
              <select
                value={schDay}
                onChange={(e) => setSchDay(e.target.value as Weekday)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                {WEEKDAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredLessons.map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div>
                    <span className="font-mono text-slate-500 tabular-nums">
                      #{l.lessonNumber} · {l.startTime}–{l.endTime}
                    </span>{' '}
                    <span className="font-semibold text-slate-900">{l.subject}</span>{' '}
                    <span className="text-slate-500">
                      {l.room ? `(каб. ${l.room})` : ''} {l.teacherName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setSchForm({
                          id: l.id,
                          lessonNumber: l.lessonNumber,
                          startTime: l.startTime,
                          endTime: l.endTime,
                          subject: l.subject,
                          room: l.room,
                          teacherName: l.teacherName,
                        })
                      }
                      className="text-blue-700 hover:underline"
                    >
                      Изменить
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminDeleteDoc('schedules', l.id);
                        notify('Урок удалён');
                      }}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const cls = classes.find((c) => c.id === schClassId);
              if (!cls) return;
              await adminUpsertSchedule({
                id: schForm.id,
                classId: cls.id,
                className: cls.name,
                weekday: schDay,
                lessonNumber: Number(schForm.lessonNumber),
                startTime: schForm.startTime,
                endTime: schForm.endTime,
                subject: schForm.subject,
                room: schForm.room,
                teacherName: schForm.teacherName,
              });
              setSchForm({
                id: '',
                lessonNumber: schForm.lessonNumber + 1,
                startTime: '09:20',
                endTime: '10:05',
                subject: '',
                room: '',
                teacherName: '',
              });
              notify('Урок сохранён в Firestore');
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5"
          >
            <h2 className="font-display text-base font-bold text-slate-900">
              {schForm.id ? 'Редактировать урок' : 'Добавить урок'}
            </h2>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">№ урока</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  required
                  value={schForm.lessonNumber}
                  onChange={(e) =>
                    setSchForm({ ...schForm, lessonNumber: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Начало</label>
                <input
                  type="text"
                  required
                  value={schForm.startTime}
                  onChange={(e) => setSchForm({ ...schForm, startTime: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Конец</label>
                <input
                  type="text"
                  required
                  value={schForm.endTime}
                  onChange={(e) => setSchForm({ ...schForm, endTime: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Предмет</label>
              <input
                type="text"
                required
                value={schForm.subject}
                onChange={(e) => setSchForm({ ...schForm, subject: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Кабинет</label>
                <input
                  type="text"
                  value={schForm.room}
                  onChange={(e) => setSchForm({ ...schForm, room: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Учитель</label>
                <input
                  type="text"
                  value={schForm.teacherName}
                  onChange={(e) => setSchForm({ ...schForm, teacherName: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Сохранить урок
              </button>
              {schForm.id && (
                <button
                  type="button"
                  onClick={() =>
                    setSchForm({
                      id: '',
                      lessonNumber: 1,
                      startTime: '08:30',
                      endTime: '09:15',
                      subject: '',
                      room: '',
                      teacherName: '',
                    })
                  }
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold"
                >
                  Сбросить
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {tab === 'meals' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await adminUpsertMeal({
              id: `${mealPeriod}_${mealType}`,
              period: mealPeriod,
              mealType,
              timeRange: mealTime,
              menu: mealMenu,
              photoUrl: mealPhoto,
            });
            notify('Меню питания обновлено');
          }}
          className="max-w-2xl space-y-4 rounded-xl border border-slate-200 bg-white p-6"
        >
          <h2 className="font-display text-lg font-bold text-slate-900">
            Редактирование меню питания
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              value={mealPeriod}
              onChange={(e) => setMealPeriod(e.target.value as MealPeriod)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="today">Сегодня</option>
              <option value="tomorrow">Завтра</option>
            </select>
            <select
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="breakfast">Завтрак</option>
              <option value="lunch">Обед</option>
              <option value="snack">Полдник</option>
            </select>
            <input
              type="text"
              required
              value={mealTime}
              onChange={(e) => setMealTime(e.target.value)}
              placeholder="08:00–08:25"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Состав меню</label>
            <textarea
              required
              rows={3}
              value={mealMenu}
              onChange={(e) => setMealMenu(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              URL фотографии блюда (https:// или /src/assets/images/...)
            </label>
            <input
              type="text"
              value={mealPhoto}
              onChange={(e) => setMealPhoto(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Сохранить меню
          </button>
        </form>
      )}

      {tab === 'bells' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <h2 className="mb-3 font-display text-base font-bold text-slate-900">
              Слоты звонков
            </h2>
            <div className="divide-y divide-slate-100 text-xs">
              {bells.map((b) => (
                <div key={b.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-mono text-slate-500 tabular-nums">
                      #{b.slotOrder} · {b.startTime}–{b.endTime}
                    </span>{' '}
                    <span className="font-semibold text-slate-900">{b.title}</span>{' '}
                    <span className="text-slate-500">({b.durationMinutes} мин)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBellForm(b)}
                      className="text-blue-700 hover:underline"
                    >
                      Изменить
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminDeleteDoc('bellSlots', b.id);
                        notify('Слот удалён');
                      }}
                      className="text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await adminUpsertBellSlot(bellForm);
              setBellForm({
                id: '',
                slotOrder: bells.length + 1,
                title: '',
                slotType: 'lesson',
                startTime: '08:30',
                endTime: '09:15',
                durationMinutes: 45,
              });
              notify('Время звонка сохранено');
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5"
          >
            <h2 className="font-display text-base font-bold text-slate-900">
              Добавить / изменить слот
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                min={1}
                value={bellForm.slotOrder}
                onChange={(e) =>
                  setBellForm({ ...bellForm, slotOrder: Number(e.target.value) })
                }
                placeholder="Порядок"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={bellForm.slotType}
                onChange={(e) =>
                  setBellForm({ ...bellForm, slotType: e.target.value as BellSlotType })
                }
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="lesson">Урок</option>
                <option value="break">Перемена</option>
                <option value="big_break">Большая перемена</option>
                <option value="lunch">Обед</option>
              </select>
            </div>
            <input
              type="text"
              required
              value={bellForm.title}
              onChange={(e) => setBellForm({ ...bellForm, title: e.target.value })}
              placeholder="Название (например, 1-й урок)"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={bellForm.startTime}
                onChange={(e) => setBellForm({ ...bellForm, startTime: e.target.value })}
                placeholder="08:30"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={bellForm.endTime}
                onChange={(e) => setBellForm({ ...bellForm, endTime: e.target.value })}
                placeholder="09:15"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                required
                value={bellForm.durationMinutes}
                onChange={(e) =>
                  setBellForm({ ...bellForm, durationMinutes: Number(e.target.value) })
                }
                placeholder="45"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Сохранить слот
            </button>
          </form>
        </div>
      )}

      {tab === 'teachers' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            {teachers.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">
                    {t.firstName} {t.lastName} — {t.subject}
                  </div>
                  <div className="text-slate-500">Классы: {t.classesTaught}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setTeacherForm(t)}
                    className="text-blue-700 hover:underline"
                  >
                    Изменить
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminDeleteDoc('teachers', t.id);
                      notify('Учитель удалён');
                    }}
                    className="text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await adminUpsertTeacher(teacherForm);
              setTeacherForm({
                id: '',
                firstName: '',
                lastName: '',
                subject: '',
                classesTaught: '',
                photoUrl: '',
                bio: '',
                teacherEmail: '',
              });
              notify('Карточка учителя сохранена');
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5"
          >
            <h2 className="font-display text-base font-bold text-slate-900">
              {teacherForm.id ? 'Редактировать учителя' : 'Добавить учителя'}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Имя"
                value={teacherForm.firstName}
                onChange={(e) => setTeacherForm({ ...teacherForm, firstName: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Фамилия"
                value={teacherForm.lastName}
                onChange={(e) => setTeacherForm({ ...teacherForm, lastName: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Предмет"
              value={teacherForm.subject}
              onChange={(e) => setTeacherForm({ ...teacherForm, subject: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Классы (например, 7-A, 8-B)"
              value={teacherForm.classesTaught}
              onChange={(e) => setTeacherForm({ ...teacherForm, classesTaught: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="URL фото (https:// или /src/assets/...)"
              value={teacherForm.photoUrl}
              onChange={(e) => setTeacherForm({ ...teacherForm, photoUrl: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder="Рабочий email"
              value={teacherForm.teacherEmail}
              onChange={(e) => setTeacherForm({ ...teacherForm, teacherEmail: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              placeholder="Краткая информация"
              value={teacherForm.bio}
              onChange={(e) => setTeacherForm({ ...teacherForm, bio: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Сохранить учителя
            </button>
          </form>
        </div>
      )}

      {tab === 'students' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                Ученики (имя, фамилия, класс)
              </h2>
              <select
                value={studentClassFilter}
                onChange={(e) => setStudentClassFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {students
                .filter((s) => s.classId === studentClassFilter)
                .map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-2.5">
                    <span className="font-semibold text-slate-900">
                      {s.firstName} {s.lastName} ({s.className})
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminDeleteDoc('students', s.id);
                        await loadProtectedAdminData();
                        notify('Ученик удалён');
                      }}
                      className="text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
            </div>
          </div>

          <div className="space-y-6 lg:col-span-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const cls = classes.find((c) => c.id === studentForm.classId);
                if (!cls) return;
                await adminUpsertStudent({
                  id: studentForm.id,
                  firstName: studentForm.firstName,
                  lastName: studentForm.lastName,
                  classId: cls.id,
                  className: cls.name,
                });
                setStudentForm({ ...studentForm, id: '', firstName: '', lastName: '' });
                await loadProtectedAdminData();
                notify('Ученик добавлен');
              }}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-6"
            >
              <h2 className="font-display text-base font-bold text-slate-900">
                Добавить ученика
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Имя"
                  value={studentForm.firstName}
                  onChange={(e) => setStudentForm({ ...studentForm, firstName: e.target.value })}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Фамилия"
                  value={studentForm.lastName}
                  onChange={(e) => setStudentForm({ ...studentForm, lastName: e.target.value })}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <select
                value={studentForm.classId}
                onChange={(e) => setStudentForm({ ...studentForm, classId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Добавить ученика
              </button>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const name = classForm.name.trim() || `${classForm.grade}-${classForm.section}`;
                await adminUpsertClass({
                  id: name,
                  name,
                  grade: classForm.grade,
                  section: classForm.section,
                  homeroomTeacher: classForm.homeroomTeacher,
                });
                setClassForm({ name: '', grade: 7, section: 'A', homeroomTeacher: '' });
                notify(`Класс ${name} сохранён`);
              }}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-6"
            >
              <h2 className="font-display text-base font-bold text-slate-900">
                Добавить / обновить класс
              </h2>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={1}
                  max={11}
                  required
                  value={classForm.grade}
                  onChange={(e) =>
                    setClassForm({ ...classForm, grade: Number(e.target.value) })
                  }
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  maxLength={3}
                  value={classForm.section}
                  onChange={(e) => setClassForm({ ...classForm, section: e.target.value })}
                  placeholder="A"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={classForm.name}
                  onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                  placeholder="7-A"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Классный руководитель"
                value={classForm.homeroomTeacher}
                onChange={(e) =>
                  setClassForm({ ...classForm, homeroomTeacher: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Сохранить класс
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === 'announcements' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const targetCls = classes.find((c) => c.id === annForm.targetClassId);
                const payload = {
                  title: annForm.title,
                  body: annForm.body,
                  category: annForm.category,
                  targetClassId: targetCls?.id || '',
                  targetClassName: targetCls?.name || '',
                  authorName: annForm.authorName,
                  publishedDate: annForm.publishedDate,
                };
                if (annForm.id) {
                  await adminUpdateAnnouncement(annForm.id, payload);
                } else {
                  await adminCreateAnnouncement(payload);
                }
                setAnnForm({
                  id: '',
                  title: '',
                  body: '',
                  category: 'news',
                  targetClassId: '',
                  authorName: 'Администрация TDS',
                  publishedDate: new Date().toISOString().slice(0, 10),
                });
                notify('Объявление опубликовано');
              }}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-6"
            >
              <h2 className="font-display text-base font-bold text-slate-900">
                {annForm.id ? 'Редактировать объявление' : 'Новое объявление'}
              </h2>
              <input
                type="text"
                required
                placeholder="Заголовок"
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={annForm.category}
                  onChange={(e) =>
                    setAnnForm({
                      ...annForm,
                      category: e.target.value as AnnouncementCategory,
                    })
                  }
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="news">Новости школы</option>
                  <option value="schedule">Изменение расписания</option>
                  <option value="event">Мероприятие</option>
                  <option value="meeting">Собрание</option>
                  <option value="urgent">Важно</option>
                </select>
                <select
                  value={annForm.targetClassId}
                  onChange={(e) =>
                    setAnnForm({ ...annForm, targetClassId: e.target.value })
                  }
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Вся школа</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Только {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={3}
                required
                placeholder="Текст объявления"
                value={annForm.body}
                onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Опубликовать объявление
              </button>
            </form>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white p-6 text-xs">
              {announcements.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <div className="font-semibold text-slate-900">{a.title}</div>
                    <div className="text-slate-500">
                      {a.publishedDate} · {a.targetClassName || 'Вся школа'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setAnnForm({
                          id: a.id,
                          title: a.title,
                          body: a.body,
                          category: a.category,
                          targetClassId: a.targetClassId,
                          authorName: a.authorName,
                          publishedDate: a.publishedDate,
                        })
                      }
                      className="text-blue-700 hover:underline"
                    >
                      Изменить
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminDeleteDoc('announcements', a.id);
                        notify('Объявление удалено');
                      }}
                      className="text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6 lg:col-span-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await adminUpsertEvent(evtForm);
                setEvtForm({
                  id: '',
                  title: '',
                  date: new Date().toISOString().slice(0, 10),
                  time: '14:00',
                  location: '',
                  description: '',
                  audience: '1–11 классы',
                });
                notify('Мероприятие сохранено');
              }}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-6"
            >
              <h2 className="font-display text-base font-bold text-slate-900">
                Предстоящее мероприятие
              </h2>
              <input
                type="text"
                required
                placeholder="Название мероприятия"
                value={evtForm.title}
                onChange={(e) => setEvtForm({ ...evtForm, title: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="date"
                  required
                  value={evtForm.date}
                  onChange={(e) => setEvtForm({ ...evtForm, date: e.target.value })}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="14:00"
                  value={evtForm.time}
                  onChange={(e) => setEvtForm({ ...evtForm, time: e.target.value })}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Аудитория"
                  value={evtForm.audience}
                  onChange={(e) => setEvtForm({ ...evtForm, audience: e.target.value })}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Место проведения"
                value={evtForm.location}
                onChange={(e) => setEvtForm({ ...evtForm, location: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <textarea
                rows={2}
                required
                placeholder="Описание"
                value={evtForm.description}
                onChange={(e) => setEvtForm({ ...evtForm, description: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Сохранить мероприятие
              </button>
            </form>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white p-6 text-xs">
              {events.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <div className="font-semibold text-slate-900">{ev.title}</div>
                    <div className="text-slate-500">
                      {ev.date} · {ev.time} · {ev.location}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminDeleteDoc('events', ev.id);
                      notify('Мероприятие удалено');
                    }}
                    className="text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <h2 className="mb-4 font-display text-base font-bold text-slate-900">
              Пользователи, роли и допуск к списку учеников
            </h2>
            <div className="divide-y divide-slate-100 text-xs">
              {users.map((u) => (
                <div key={u.uid} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {u.displayName}{' '}
                      <span className="font-normal text-slate-500">({u.email})</span>
                    </div>
                    <div className="mt-0.5 text-slate-500">
                      Класс: {u.className || '—'} ·{' '}
                      {u.accessRequested ? 'Запросил доступ к списку класса' : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={u.role}
                      onChange={async (e) => {
                        await adminUpdateUserRoleAndAccess({
                          uid: u.uid,
                          email: u.email,
                          role: e.target.value as UserRole,
                          classId: u.classId,
                          className: u.className,
                          taughtClasses: u.taughtClasses,
                          studentAccessApproved: u.studentAccessApproved,
                        });
                        await loadProtectedAdminData();
                        notify('Роль обновлена');
                      }}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 font-semibold"
                    >
                      <option value="student">Ученик</option>
                      <option value="teacher">Учитель</option>
                      <option value="admin">Администратор</option>
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminUpdateUserRoleAndAccess({
                          uid: u.uid,
                          email: u.email,
                          role: u.role,
                          classId: u.classId,
                          className: u.className,
                          taughtClasses: u.taughtClasses,
                          studentAccessApproved: !u.studentAccessApproved,
                        });
                        await loadProtectedAdminData();
                        notify(
                          !u.studentAccessApproved
                            ? 'Доступ к списку учеников одобрен'
                            : 'Доступ к списку учеников отозван',
                        );
                      }}
                      className={`rounded-md px-2.5 py-1 font-semibold ${
                        u.studentAccessApproved
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {u.studentAccessApproved ? 'Доступ открыт' : 'Одобрить доступ'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <h2 className="mb-4 font-display text-base font-bold text-slate-900">
              Заявки на смену класса
            </h2>
            <div className="space-y-3 text-xs">
              {classRequests.length === 0 ? (
                <p className="text-slate-500">Заявок пока нет.</p>
              ) : (
                classRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
                  >
                    <div className="font-semibold text-slate-900">
                      {req.userName}: {req.currentClassName || '—'} → {req.requestedClassName}
                    </div>
                    <p className="mt-1 text-slate-600">{req.reason}</p>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="font-medium text-slate-500">
                        Статус: {req.status}
                      </span>
                      {req.status === 'pending' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await adminReviewClassChangeRequest(req, 'approved');
                              await loadProtectedAdminData();
                              notify('Смена класса одобрена');
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                          >
                            <Check className="h-3 w-3" />
                            Одобрить
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminReviewClassChangeRequest(req, 'rejected');
                              await loadProtectedAdminData();
                              notify('Заявка отклонена');
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1 font-semibold text-white"
                          >
                            <X className="h-3 w-3" />
                            Отклонить
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'school' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await adminSaveSchoolInfo(infoForm);
            notify('Информация о школе обновлена');
          }}
          className="max-w-2xl space-y-4 rounded-xl border border-slate-200 bg-white p-6"
        >
          <h2 className="font-display text-lg font-bold text-slate-900">
            Профиль и контакты школы TDS School
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={infoForm.name}
              onChange={(e) => setInfoForm({ ...infoForm, name: e.target.value })}
              placeholder="Название школы"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={infoForm.workingHours}
              onChange={(e) => setInfoForm({ ...infoForm, workingHours: e.target.value })}
              placeholder="Режим работы"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <input
            type="text"
            value={infoForm.tagline}
            onChange={(e) => setInfoForm({ ...infoForm, tagline: e.target.value })}
            placeholder="Слоган"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            value={infoForm.welcomeText}
            onChange={(e) => setInfoForm({ ...infoForm, welcomeText: e.target.value })}
            placeholder="Приветствие на главной странице"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            value={infoForm.description}
            onChange={(e) => setInfoForm({ ...infoForm, description: e.target.value })}
            placeholder="Краткое описание школы"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={infoForm.address}
              onChange={(e) => setInfoForm({ ...infoForm, address: e.target.value })}
              placeholder="Адрес"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={infoForm.phone}
              onChange={(e) => setInfoForm({ ...infoForm, phone: e.target.value })}
              placeholder="Телефон"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="email"
              value={infoForm.email}
              onChange={(e) => setInfoForm({ ...infoForm, email: e.target.value })}
              placeholder="Email"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Сохранить информацию
          </button>
        </form>
      )}
    </div>
  );
}
