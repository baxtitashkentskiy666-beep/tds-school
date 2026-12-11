import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  Save,
  Users,
  Utensils,
} from 'lucide-react';
import { WEEKDAYS } from '../database/seed.ts';
import {
  fetchAuthorizedStudents,
  fetchOwnClassChangeRequests,
  requestStudentRosterAccess,
  setInitialStudentClass,
  submitClassChangeRequest,
  updateOwnProfileDetails,
} from '../lib/schoolStore.ts';
import type {
  Announcement,
  ClassChangeRequest,
  MealEntry,
  ScheduleEntry,
  SchoolClass,
  Student,
  Teacher,
  UserProfile,
  Weekday,
} from '../types/school.ts';
import { getTodayWeekday, getTomorrowWeekday, type PortalTab } from './PublicPages.tsx';

export function StudentCabinet({
  profile,
  classes,
  schedules,
  meals,
  teachers,
  announcements,
  onProfileRefresh,
  onNavigate,
  notify,
}: {
  profile: UserProfile;
  classes: SchoolClass[];
  schedules: ScheduleEntry[];
  meals: MealEntry[];
  teachers: Teacher[];
  announcements: Announcement[];
  onProfileRefresh: () => void;
  onNavigate: (tab: PortalTab) => void;
  notify: (text: string, isError?: boolean) => void;
}) {
  const [subTab, setSubTab] = useState<'schedule' | 'classmates' | 'class_change'>('schedule');
  const [scheduleMode, setScheduleMode] = useState<'today' | 'tomorrow'>('today');
  const [classmates, setClassmates] = useState<Student[]>([]);
  const [requests, setRequests] = useState<ClassChangeRequest[]>([]);
  const [requestedClassId, setRequestedClassId] = useState(classes[0]?.id || '7-A');
  const [reason, setReason] = useState('');
  const [initialClassId, setInitialClassId] = useState(classes[0]?.id || '7-A');
  const [busy, setBusy] = useState(false);

  const todayDay = getTodayWeekday();
  const tomorrow = getTomorrowWeekday();
  const activeWeekday: Weekday = scheduleMode === 'today' ? todayDay : tomorrow.weekday;

  const myLessons = useMemo(
    () =>
      schedules
        .filter((s) => s.classId === profile.classId && s.weekday === activeWeekday)
        .sort((a, b) => a.lessonNumber - b.lessonNumber),
    [schedules, profile.classId, activeWeekday],
  );

  const myAnnouncements = useMemo(
    () =>
      announcements.filter(
        (a) => !a.targetClassId || a.targetClassId === profile.classId,
      ),
    [announcements, profile.classId],
  );

  const todayMeals = useMemo(() => meals.filter((m) => m.period === 'today'), [meals]);

  useEffect(() => {
    fetchOwnClassChangeRequests(profile.uid)
      .then(setRequests)
      .catch(() => setRequests([]));
  }, [profile.uid]);

  useEffect(() => {
    if (!profile.studentAccessApproved || !profile.classId) return;
    fetchAuthorizedStudents('student', profile.classId)
      .then(setClassmates)
      .catch(() => setClassmates([]));
  }, [profile.studentAccessApproved, profile.classId]);

  const handleSetInitialClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === initialClassId);
    if (!cls) return;
    setBusy(true);
    try {
      await setInitialStudentClass(profile.uid, cls.id, cls.name, profile.displayName);
      notify(`Класс ${cls.name} сохранён`);
      onProfileRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка сохранения класса', true);
    } finally {
      setBusy(false);
    }
  };

  const handleRequestAccess = async () => {
    setBusy(true);
    try {
      await requestStudentRosterAccess(profile.uid);
      notify('Запрос отправлен администратору');
      onProfileRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка отправки запроса', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitClassChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCls = classes.find((c) => c.id === requestedClassId);
    if (!targetCls) return;
    if (targetCls.id === profile.classId) {
      notify('Выбран тот же самый класс', true);
      return;
    }
    setBusy(true);
    try {
      await submitClassChangeRequest({
        uid: profile.uid,
        userName: profile.displayName,
        currentClassId: profile.classId,
        currentClassName: profile.className,
        requestedClassId: targetCls.id,
        requestedClassName: targetCls.name,
        reason,
      });
      setReason('');
      const updated = await fetchOwnClassChangeRequests(profile.uid);
      setRequests(updated);
      notify('Заявка на смену класса отправлена на проверку администратору');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось отправить заявку', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
              Личный кабинет ученика
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
              {profile.displayName}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Класс: <span className="font-semibold text-slate-900">{profile.className || 'Не выбран'}</span>
              {' · '}
              Доступ к списку класса:{' '}
              <span
                className={
                  profile.studentAccessApproved
                    ? 'font-semibold text-emerald-700'
                    : 'font-semibold text-amber-700'
                }
              >
                {profile.studentAccessApproved ? 'Подтверждён' : 'Ожидает подтверждения'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('meals')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Utensils className="h-3.5 w-3.5 text-blue-700" />
              Меню столовой
            </button>
            <button
              type="button"
              onClick={() => onNavigate('teachers')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Users className="h-3.5 w-3.5 text-blue-700" />
              Учителя ({teachers.length})
            </button>
          </div>
        </div>

        {!profile.classId && (
          <form
            onSubmit={handleSetInitialClass}
            className="mt-5 flex flex-wrap items-end gap-3 rounded-lg border border-blue-200 bg-blue-50/70 p-4"
          >
            <div className="min-w-[220px] flex-1">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Выберите ваш класс при первом входе
              </label>
              <select
                value={initialClassId}
                onChange={(e) => setInitialClassId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Сохранить класс
            </button>
          </form>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('schedule')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
            subTab === 'schedule'
              ? 'bg-blue-700 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Calendar className="h-4 w-4" />
          Моё расписание
        </button>
        <button
          type="button"
          onClick={() => setSubTab('classmates')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
            subTab === 'classmates'
              ? 'bg-blue-700 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Users className="h-4 w-4" />
          Одноклассники
        </button>
        <button
          type="button"
          onClick={() => setSubTab('class_change')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
            subTab === 'class_change'
              ? 'bg-blue-700 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <ArrowRightLeft className="h-4 w-4" />
          Смена класса
        </button>
      </div>

      {subTab === 'schedule' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Уроки {profile.className || ''} — {activeWeekday}
                </h2>
                {scheduleMode === 'tomorrow' && tomorrow.isSunday && (
                  <p className="text-xs text-slate-500">
                    Завтра воскресенье — показано расписание на понедельник
                  </p>
                )}
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setScheduleMode('today')}
                  className={`rounded-md px-3 py-1.5 ${
                    scheduleMode === 'today' ? 'bg-blue-700 text-white' : 'text-slate-600'
                  }`}
                >
                  Сегодня
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleMode('tomorrow')}
                  className={`rounded-md px-3 py-1.5 ${
                    scheduleMode === 'tomorrow' ? 'bg-blue-700 text-white' : 'text-slate-600'
                  }`}
                >
                  Завтра
                </button>
              </div>
            </div>

            {myLessons.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                На этот день уроки для вашего класса не найдены.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {myLessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="flex items-center justify-between gap-4 py-3 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {lesson.startTime}–{lesson.endTime}
                      </span>
                      <span className="font-semibold text-slate-900 truncate">
                        {lesson.subject}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 shrink-0">
                      {lesson.room ? `каб. ${lesson.room}` : ''}
                      {lesson.room && lesson.teacherName ? ' · ' : ''}
                      {lesson.teacherName}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-900">
                Объявления для класса
              </h2>
              <div className="mt-3 divide-y divide-slate-100">
                {myAnnouncements.slice(0, 4).map((ann) => (
                  <div key={ann.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="text-[11px] font-medium text-blue-700">
                      {ann.targetClassName ? `Класс ${ann.targetClassName}` : 'Вся школа'} ·{' '}
                      {ann.publishedDate}
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-900">
                      {ann.title}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{ann.body}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-900">
                Питание сегодня
              </h2>
              <div className="mt-3 space-y-2.5 text-xs text-slate-600">
                {todayMeals.map((m) => (
                  <div key={m.id} className="border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                    <span className="font-semibold text-slate-900">
                      {m.mealType === 'breakfast'
                        ? 'Завтрак'
                        : m.mealType === 'lunch'
                          ? 'Обед'
                          : 'Полдник'}{' '}
                      ({m.timeRange}):
                    </span>{' '}
                    {m.menu}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'classmates' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          {!profile.studentAccessApproved ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 text-amber-700" />
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Доступ к списку учеников ожидает подтверждения
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Администратор должен подтвердить вашу принадлежность к классу {profile.className}.
                  </p>
                </div>
              </div>
              {!profile.accessRequested ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRequestAccess}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Запросить доступ
                </button>
              ) : (
                <span className="text-xs font-semibold text-blue-700">Заявка отправлена</span>
              )}
            </div>
          ) : (
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Ученики класса {profile.className}
              </h2>
              <div className="mt-4 divide-y divide-slate-100">
                {classmates.map((st, idx) => (
                  <div key={st.id} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="font-medium text-slate-900">
                      {idx + 1}. {st.firstName} {st.lastName}
                    </span>
                    <span className="text-xs font-semibold text-blue-700">{st.className}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'class_change' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSubmitClassChange}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6"
          >
            <h2 className="font-display text-lg font-bold text-slate-900">
              Заявка на смену класса
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">
              После первоначального выбора смена класса выполняется только после проверки администратором школы.
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Новый класс
              </label>
              <select
                value={requestedClassId}
                onChange={(e) => setRequestedClassId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Причина / комментарий для администратора
              </label>
              <textarea
                required
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Например: перевод из 7-A в 7-B по заявлению родителей"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Отправить заявку
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Мои заявки на смену класса
            </h2>
            <div className="mt-4 space-y-3">
              {requests.length === 0 ? (
                <p className="text-sm text-slate-500">Заявок пока не отправлено.</p>
              ) : (
                requests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-900">
                      <span>
                        {req.currentClassName || '—'} → {req.requestedClassName}
                      </span>
                      <span
                        className={
                          req.status === 'approved'
                            ? 'text-emerald-700'
                            : req.status === 'rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }
                      >
                        {req.status === 'approved'
                          ? 'Одобрено'
                          : req.status === 'rejected'
                            ? 'Отклонено'
                            : 'На проверке'}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600">{req.reason}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function TeacherCabinet({
  profile,
  classes,
  schedules,
  announcements,
  onProfileRefresh,
  notify,
}: {
  profile: UserProfile;
  classes: SchoolClass[];
  schedules: ScheduleEntry[];
  announcements: Announcement[];
  onProfileRefresh: () => void;
  notify: (text: string, isError?: boolean) => void;
}) {
  const [weekday, setWeekday] = useState<Weekday>(getTodayWeekday());
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [taughtClasses, setTaughtClasses] = useState(profile.taughtClasses);
  const [classRosterFilter, setClassRosterFilter] = useState(classes[0]?.id || '7-A');
  const [students, setStudents] = useState<Student[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setTaughtClasses(profile.taughtClasses);
  }, [profile]);

  useEffect(() => {
    fetchAuthorizedStudents('teacher')
      .then(setStudents)
      .catch(() => setStudents([]));
  }, []);

  const assignedClassTokens = useMemo(
    () =>
      taughtClasses
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
    [taughtClasses],
  );

  const teacherLessons = useMemo(() => {
    const surname = displayName.trim().split(' ').pop()?.toLowerCase() || '';
    return schedules
      .filter((s) => {
        if (s.weekday !== weekday) return false;
        const matchClass =
          assignedClassTokens.length > 0 &&
          assignedClassTokens.includes(s.className.toUpperCase());
        const matchTeacher =
          surname.length >= 3 && s.teacherName.toLowerCase().includes(surname);
        if (assignedClassTokens.length === 0) return matchTeacher;
        return matchClass || matchTeacher;
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [schedules, weekday, assignedClassTokens, displayName]);

  const scheduleNotices = useMemo(
    () => announcements.filter((a) => a.category === 'schedule' || a.category === 'urgent'),
    [announcements],
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOwnProfileDetails(profile.uid, displayName, taughtClasses);
      notify('Профиль учителя обновлён');
      onProfileRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка обновления профиля', true);
    } finally {
      setSaving(false);
    }
  };

  const rosterStudents = students.filter((st) => st.classId === classRosterFilter);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
          Личный кабинет учителя
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
          {profile.displayName}
        </h1>
        <form onSubmit={handleSaveProfile} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Имя и фамилия
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Мои классы (через запятую)
            </label>
            <input
              type="text"
              value={taughtClasses}
              onChange={(e) => setTaughtClasses(e.target.value)}
              placeholder="Например: 7-A, 7-B, 9-A"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end sm:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Рабочее расписание — {weekday}
            </h2>
            <select
              value={weekday}
              onChange={(e) => setWeekday(e.target.value as Weekday)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold"
            >
              {WEEKDAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {teacherLessons.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">
              Укажите ваши классы выше или проверьте совпадение фамилии в расписании уроков.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {teacherLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="flex items-center justify-between gap-4 py-3 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {lesson.startTime}–{lesson.endTime}
                    </span>
                    <span className="font-semibold text-slate-900">{lesson.subject}</span>
                  </div>
                  <div className="text-xs font-medium text-blue-700">
                    Класс {lesson.className} {lesson.room ? `· каб. ${lesson.room}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-blue-700" />
              <h2 className="font-display text-base font-bold text-slate-900">
                Изменения расписания и уведомления
              </h2>
            </div>
            <div className="mt-3 divide-y divide-slate-100">
              {scheduleNotices.length === 0 ? (
                <p className="text-xs text-slate-500">Уведомлений об изменениях нет.</p>
              ) : (
                scheduleNotices.slice(0, 4).map((ann) => (
                  <div key={ann.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="text-xs font-semibold text-slate-900">{ann.title}</div>
                    <p className="mt-1 text-xs text-slate-600">{ann.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900">
                Списки классов
              </h2>
              <select
                value={classRosterFilter}
                onChange={(e) => setClassRosterFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-3 max-h-56 divide-y divide-slate-100 overflow-y-auto text-xs">
              {rosterStudents.length === 0 ? (
                <p className="py-3 text-slate-500">В этом классе нет записей.</p>
              ) : (
                rosterStudents.map((st, idx) => (
                  <div key={st.id} className="flex items-center justify-between py-2">
                    <span className="font-medium text-slate-800">
                      {idx + 1}. {st.firstName} {st.lastName}
                    </span>
                    <span className="text-slate-500">{st.className}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
