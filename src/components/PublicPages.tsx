import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  Clock,
  Lock,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Users,
  Utensils,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { WEEKDAYS } from '../database/seed.ts';
import { fetchAuthorizedStudents, requestStudentRosterAccess } from '../lib/schoolStore.ts';
import type {
  Announcement,
  AnnouncementCategory,
  BellSlot,
  MealEntry,
  MealPeriod,
  ScheduleEntry,
  SchoolClass,
  SchoolEvent,
  SchoolInfo,
  Student,
  Teacher,
  UserProfile,
  Weekday,
} from '../types/school.ts';

export type PortalTab =
  | 'home'
  | 'schedule'
  | 'meals'
  | 'teachers'
  | 'students'
  | 'bells'
  | 'announcements'
  | 'cabinet'
  | 'admin';

const CATEGORY_LABELS: Record<AnnouncementCategory, string> = {
  news: 'Новости школы',
  schedule: 'Изменение расписания',
  event: 'Мероприятие',
  meeting: 'Собрание',
  urgent: 'Важно',
};

const MEAL_META: Record<string, { title: string; defaultTime: string }> = {
  breakfast: { title: 'Завтрак', defaultTime: '08:00–08:25' },
  lunch: { title: 'Обед', defaultTime: '12:30–13:15' },
  snack: { title: 'Полдник', defaultTime: '15:00–15:30' },
};

const BELL_TYPE_LABELS: Record<string, string> = {
  lesson: 'Урок',
  break: 'Перемена',
  big_break: 'Большая перемена',
  lunch: 'Обеденный перерыв',
};

export function getTodayWeekday(): Weekday {
  const jsDay = new Date().getDay();
  if (jsDay === 0) return 'Понедельник';
  return WEEKDAYS[jsDay - 1];
}

export function getTomorrowWeekday(): { weekday: Weekday; isSunday: boolean } {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const jsDay = tomorrow.getDay();
  if (jsDay === 0) return { weekday: 'Понедельник', isSunday: true };
  return { weekday: WEEKDAYS[jsDay - 1], isSunday: false };
}

function ImageWithFallback({
  src,
  alt,
  className,
  fallbackText,
}: {
  src: string;
  alt: string;
  className: string;
  fallbackText: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} flex items-center justify-center bg-slate-100 text-sm font-semibold text-slate-500`}
      >
        {fallbackText}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

interface HomePageProps {
  schoolInfo: SchoolInfo;
  classes: SchoolClass[];
  schedules: ScheduleEntry[];
  meals: MealEntry[];
  announcements: Announcement[];
  events: SchoolEvent[];
  selectedClassId: string;
  onSelectClassId: (id: string) => void;
  onNavigate: (tab: PortalTab) => void;
  onOpenAuth: () => void;
  isSignedIn: boolean;
}

export function HomePage({
  schoolInfo,
  classes,
  schedules,
  meals,
  announcements,
  events,
  selectedClassId,
  onSelectClassId,
  onNavigate,
  onOpenAuth,
  isSignedIn,
}: HomePageProps) {
  const todayWeekday = getTodayWeekday();
  const todayLessons = useMemo(
    () =>
      schedules
        .filter((s) => s.classId === selectedClassId && s.weekday === todayWeekday)
        .sort((a, b) => a.lessonNumber - b.lessonNumber),
    [schedules, selectedClassId, todayWeekday],
  );
  const todayMeals = useMemo(() => meals.filter((m) => m.period === 'today'), [meals]);

  return (
    <div className="space-y-12">
      {/* Hero Banner */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="flex flex-col justify-between p-8 sm:p-10 lg:col-span-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                Официальный школьный портал · 1–11 классы
              </p>
              <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                {schoolInfo.name}
              </h1>
              <p className="mt-3 text-base font-medium text-slate-700">
                {schoolInfo.tagline}
              </p>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600">
                {schoolInfo.welcomeText}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
              >
                <Calendar className="h-4 w-4" />
                Расписание уроков
              </button>
              <button
                type="button"
                onClick={() => onNavigate('meals')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
              >
                <Utensils className="h-4 w-4 text-blue-700" />
                Школьное питание
              </button>
              {!isSignedIn ? (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-5 py-2.5 text-sm font-semibold text-blue-800 transition-colors hover:bg-blue-100"
                >
                  Войти в личный кабинет
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('cabinet')}
                  className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-5 py-2.5 text-sm font-semibold text-blue-800 transition-colors hover:bg-blue-100"
                >
                  Открыть кабинет
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="relative min-h-[260px] border-t border-slate-200 lg:col-span-5 lg:border-t-0 lg:border-l">
            <ImageWithFallback
              src="/src/assets/images/tds_school_campus_1796984014676.jpg"
              alt="Кампус школы TDS School"
              fallbackText="Кампус TDS School"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 divide-y divide-slate-200 border-t border-slate-200 bg-slate-50/70 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-4 sm:px-6">
            <div className="text-xs text-slate-500">Классы школы</div>
            <div className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
              {classes.length} классов (1–11)
            </div>
          </div>
          <div className="p-4 sm:px-6">
            <div className="text-xs text-slate-500">Начало первого урока</div>
            <div className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
              08:30
            </div>
          </div>
          <div className="p-4 sm:px-6">
            <div className="text-xs text-slate-500">Школьное питание</div>
            <div className="mt-1 font-display text-lg font-bold text-slate-900">
              Завтрак · Обед · Полдник
            </div>
          </div>
          <div className="p-4 sm:px-6">
            <div className="text-xs text-slate-500">Режим работы</div>
            <div className="mt-1 font-display text-sm font-bold text-slate-900">
              {schoolInfo.workingHours}
            </div>
          </div>
        </div>
      </section>

      {/* Today's Schedule + Today's Meals */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Сегодняшнее расписание — {todayWeekday}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Выберите класс для быстрого просмотра уроков на сегодня
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Выбрать класс"
                value={selectedClassId}
                onChange={(e) => onSelectClassId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    Класс {cls.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800"
              >
                Вся неделя →
              </button>
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {todayLessons.length === 0 ? (
              <p className="py-6 text-sm text-slate-500">На сегодня уроков не назначено.</p>
            ) : (
              todayLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="flex items-center justify-between gap-4 py-3 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-medium text-slate-500 tabular-nums shrink-0">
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
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Сегодняшнее меню питания
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">Столовая TDS School</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('meals')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              На завтра →
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {todayMeals.map((meal) => {
              const meta = MEAL_META[meal.mealType] || { title: meal.mealType, defaultTime: '' };
              return (
                <div
                  key={meal.id}
                  className="flex items-start gap-3.5 border-b border-slate-100 pb-4 last:border-b-0 last:pb-0"
                >
                  <ImageWithFallback
                    src={meal.photoUrl}
                    alt={meta.title}
                    fallbackText={meta.title.slice(0, 1)}
                    className="h-16 w-20 shrink-0 rounded-lg object-cover border border-slate-200"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-sm font-bold text-slate-900">
                        {meta.title}
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {meal.timeRange || meta.defaultTime}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{meal.menu}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Latest News + Upcoming Events */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Последние школьные новости и объявления
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('announcements')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              Все объявления →
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {announcements.slice(0, 4).map((ann) => (
              <article key={ann.id} className="py-4 first:pt-1 last:pb-0">
                <div className="text-xs text-slate-500">
                  <span className="font-semibold text-blue-700">
                    {CATEGORY_LABELS[ann.category] || 'Новость'}
                  </span>
                  {ann.targetClassName ? ` · Класс ${ann.targetClassName}` : ''}
                  {` · ${ann.publishedDate} · ${ann.authorName}`}
                </div>
                <h3 className="mt-1 font-display text-sm font-bold text-slate-900">
                  {ann.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{ann.body}</p>
              </article>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Предстоящие мероприятия
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">Школьный календарь событий</p>
          </div>

          <div className="mt-4 space-y-4">
            {events.length === 0 ? (
              <p className="text-sm text-slate-500">Мероприятий пока не запланировано.</p>
            ) : (
              events.slice(0, 4).map((evt) => (
                <div
                  key={evt.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="text-xs font-medium text-blue-700 tabular-nums">
                    {evt.date} · {evt.time} · {evt.audience}
                  </div>
                  <h3 className="mt-1 font-display text-sm font-bold text-slate-900">
                    {evt.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {evt.description}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {evt.location}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* About School & Contacts */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h2 className="font-display text-lg font-bold text-slate-900">
              О школе и контакты
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {schoolInfo.description}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:col-span-6">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
              <div>
                <div className="text-xs font-medium text-slate-500">Адрес кампуса</div>
                <div className="mt-0.5 font-medium text-slate-900">{schoolInfo.address}</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
              <div>
                <div className="text-xs font-medium text-slate-500">Телефон приёмной</div>
                <div className="mt-0.5 font-medium text-slate-900 tabular-nums">
                  {schoolInfo.phone}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
              <div>
                <div className="text-xs font-medium text-slate-500">Электронная почта</div>
                <div className="mt-0.5 font-medium text-slate-900">{schoolInfo.email}</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
              <div>
                <div className="text-xs font-medium text-slate-500">График работы</div>
                <div className="mt-0.5 font-medium text-slate-900">{schoolInfo.workingHours}</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function SchedulePage({
  classes,
  schedules,
  selectedClassId,
  onSelectClassId,
}: {
  classes: SchoolClass[];
  schedules: ScheduleEntry[];
  selectedClassId: string;
  onSelectClassId: (id: string) => void;
}) {
  const [weekday, setWeekday] = useState<Weekday>(getTodayWeekday());
  const tomorrow = getTomorrowWeekday();

  const currentClass = classes.find((c) => c.id === selectedClassId) || classes[0];
  const lessons = useMemo(
    () =>
      schedules
        .filter((s) => s.classId === selectedClassId && s.weekday === weekday)
        .sort((a, b) => a.lessonNumber - b.lessonNumber),
    [schedules, selectedClassId, weekday],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Расписание уроков
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Актуальное расписание занятий 1–11 классов с мгновенным обновлением из Firebase Firestore
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedClassId}
            onChange={(e) => onSelectClassId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                Класс {cls.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setWeekday(tomorrow.weekday)}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
              weekday === tomorrow.weekday
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Расписание на завтра ({tomorrow.weekday})
          </button>
        </div>
      </div>

      {/* Weekday Tabs */}
      <div className="flex flex-wrap gap-2">
        {WEEKDAYS.map((day) => {
          const active = weekday === day;
          return (
            <button
              key={day}
              type="button"
              onClick={() => setWeekday(day)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                active
                  ? 'bg-blue-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="font-display text-base font-bold text-slate-900">
            Расписание {currentClass?.name || selectedClassId} — {weekday}
          </div>
          {currentClass?.homeroomTeacher && (
            <div className="text-xs text-slate-600">
              Классный руководитель: <span className="font-semibold">{currentClass.homeroomTeacher}</span>
            </div>
          )}
        </div>

        {lessons.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            На выбранный день уроки ещё не добавлены.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-6 py-3">Урок</th>
                  <th className="px-6 py-3">Время</th>
                  <th className="px-6 py-3">Предмет</th>
                  <th className="px-6 py-3">Кабинет</th>
                  <th className="px-6 py-3">Учитель</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lessons.map((lesson) => (
                  <tr key={lesson.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                      #{lesson.lessonNumber}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-sm text-slate-800 tabular-nums">
                      {lesson.startTime}–{lesson.endTime}
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-slate-900">
                      {lesson.subject}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600 tabular-nums">
                      {lesson.room || '—'}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">
                      {lesson.teacherName || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function MealsPage({ meals }: { meals: MealEntry[] }) {
  const [period, setPeriod] = useState<MealPeriod>('today');
  const order: Array<'breakfast' | 'lunch' | 'snack'> = ['breakfast', 'lunch', 'snack'];
  const items = order
    .map((type) => meals.find((m) => m.period === period && m.mealType === type))
    .filter((item): item is MealEntry => Boolean(item));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Школьное питание
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Сбалансированное ежедневное меню столовой TDS School
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setPeriod('today')}
            className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
              period === 'today' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Меню на сегодня
          </button>
          <button
            type="button"
            onClick={() => setPeriod('tomorrow')}
            className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
              period === 'tomorrow'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Меню на завтра
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {items.map((meal) => {
          const meta = MEAL_META[meal.mealType];
          return (
            <article
              key={meal.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <div className="aspect-[4/3] w-full overflow-hidden border-b border-slate-200 bg-slate-100">
                <ImageWithFallback
                  src={meal.photoUrl}
                  alt={meta.title}
                  fallbackText={meta.title}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    {meta.title}
                  </h2>
                  <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                    {meal.timeRange || meta.defaultTime}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{meal.menu}</p>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function TeachersPage({ teachers }: { teachers: Teacher[] }) {
  const [queryText, setQueryText] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');

  const subjects = useMemo(
    () => Array.from(new Set(teachers.map((t) => t.subject).filter(Boolean))).sort(),
    [teachers],
  );

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return teachers.filter((t) => {
      if (subjectFilter && t.subject !== subjectFilter) return false;
      if (!q) return true;
      const fullName = `${t.firstName} ${t.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.classesTaught.toLowerCase().includes(q)
      );
    });
  }, [teachers, queryText, subjectFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Педагогический состав
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Учителя-предметники, классные руководители и наставники проектов TDS School
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Поиск по имени или предмету..."
              className="w-64 rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="">Все предметы</option>
            {subjects.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Преподаватели по вашему запросу не найдены.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t) => {
            const initials = `${t.firstName.slice(0, 1)}${t.lastName.slice(0, 1)}`;
            return (
              <article
                key={t.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white p-6"
              >
                <div className="flex items-center gap-4">
                  <ImageWithFallback
                    src={t.photoUrl}
                    alt={`${t.firstName} ${t.lastName}`}
                    fallbackText={initials}
                    className="h-16 w-16 shrink-0 rounded-full border border-slate-200 object-cover"
                  />
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-slate-900 truncate">
                      {t.firstName} {t.lastName}
                    </h2>
                    <p className="mt-0.5 text-xs font-semibold text-blue-700">{t.subject}</p>
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <div>
                    <span className="font-semibold text-slate-800">Классы: </span>
                    {t.classesTaught || '—'}
                  </div>
                  {t.bio && <p className="leading-relaxed text-slate-600">{t.bio}</p>}
                  {t.teacherEmail && (
                    <div className="pt-1 font-mono text-[11px] text-slate-500">
                      {t.teacherEmail}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function BellsPage({ bells }: { bells: BellSlot[] }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Время уроков и звонков
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Утверждённый график уроков, перемен и обеденного перерыва
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-6 py-3">№</th>
                <th className="px-6 py-3">Событие</th>
                <th className="px-6 py-3">Тип</th>
                <th className="px-6 py-3">Начало — окончание</th>
                <th className="px-6 py-3">Длительность</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bells.map((slot) => (
                <tr
                  key={slot.id}
                  className={
                    slot.slotType === 'lesson' ? 'bg-white' : 'bg-slate-50/70'
                  }
                >
                  <td className="px-6 py-3.5 font-mono text-xs text-slate-500 tabular-nums">
                    {slot.slotOrder}
                  </td>
                  <td className="px-6 py-3.5 font-semibold text-slate-900">
                    {slot.title}
                  </td>
                  <td className="px-6 py-3.5 text-xs text-slate-600">
                    {BELL_TYPE_LABELS[slot.slotType] || slot.slotType}
                  </td>
                  <td className="px-6 py-3.5 font-mono text-sm text-slate-800 tabular-nums">
                    {slot.startTime}–{slot.endTime}
                  </td>
                  <td className="px-6 py-3.5 text-slate-600 tabular-nums">
                    {slot.durationMinutes} мин
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AnnouncementsPage({
  announcements,
}: {
  announcements: Announcement[];
}) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | AnnouncementCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return announcements.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.body.toLowerCase().includes(q) ||
        a.targetClassName.toLowerCase().includes(q)
      );
    });
  }, [announcements, categoryFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Школьные объявления и новости
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Важные уведомления учебной части, изменения расписания и события кампуса
          </p>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск по объявлениям..."
            className="w-64 rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            categoryFilter === 'all'
              ? 'bg-blue-700 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Все категории
        </button>
        {(Object.keys(CATEGORY_LABELS) as AnnouncementCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              categoryFilter === cat
                ? 'bg-blue-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Объявлений по выбранному фильтру пока нет.
          </div>
        ) : (
          filtered.map((ann) => (
            <article
              key={ann.id}
              className="rounded-xl border border-slate-200 bg-white p-6"
            >
              <div className="text-xs text-slate-500">
                <span className="font-semibold text-blue-700">
                  {CATEGORY_LABELS[ann.category]}
                </span>
                {ann.targetClassName ? ` · Класс ${ann.targetClassName}` : ' · Для всей школы'}
                {` · ${ann.publishedDate} · ${ann.authorName}`}
              </div>
              <h2 className="mt-1.5 font-display text-lg font-bold text-slate-900">
                {ann.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{ann.body}</p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}

export function StudentsProtectedPage({
  firebaseUser,
  profile,
  isAdmin,
  classes,
  onOpenAuth,
  onProfileRefresh,
}: {
  firebaseUser: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  classes: SchoolClass[];
  onOpenAuth: () => void;
  onProfileRefresh: () => void;
}) {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [classFilter, setClassFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);

  const effectiveRole = isAdmin ? 'admin' : profile?.role;
  const canViewRoster = Boolean(
    firebaseUser?.emailVerified &&
      (isAdmin ||
        effectiveRole === 'teacher' ||
        (effectiveRole === 'student' && profile?.studentAccessApproved && profile?.classId)),
  );

  useEffect(() => {
    if (!canViewRoster || !effectiveRole) return;
    let active = true;
    setLoading(true);
    fetchAuthorizedStudents(effectiveRole, profile?.classId)
      .then((list) => {
        if (active) setStudents(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canViewRoster, effectiveRole, profile?.classId]);

  const handleRequestAccess = async () => {
    if (!firebaseUser) return;
    setRequestBusy(true);
    try {
      await requestStudentRosterAccess(firebaseUser.uid);
      onProfileRefresh();
    } finally {
      setRequestBusy(false);
    }
  };

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="font-display text-xl font-bold text-slate-900">
          Список учеников защищён
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          В целях защиты персональных данных доступ к спискам классов открыт только авторизованным учителям, администраторам и подтверждённым ученикам своего класса.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-6 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Войти в аккаунт
        </button>
      </div>
    );
  }

  if (!firebaseUser.emailVerified || !profile) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-8 text-center">
        <ShieldCheck className="mx-auto mb-3 h-8 w-8 text-blue-700" />
        <h2 className="font-display text-lg font-bold text-slate-900">
          Завершите настройку аккаунта
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Для просмотра списка учеников необходимо подтвердить email и выбрать вашу роль в личном кабинете.
        </p>
      </div>
    );
  }

  if (!canViewRoster) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-8">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900">
              Требуется подтверждение администратора
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Ваш класс: <span className="font-semibold text-slate-900">{profile.className || 'не указан'}</span>. Чтобы защитить данные учащихся, просмотр одноклассников открывается после одобрения вашей учётной записи администратором школы.
            </p>

            {profile.accessRequested ? (
              <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-medium text-blue-800">
                Заявка на доступ отправлена администратору. После подтверждения список класса откроется автоматически.
              </div>
            ) : (
              <button
                type="button"
                disabled={requestBusy}
                onClick={handleRequestAccess}
                className="mt-5 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {requestBusy ? 'Отправка запроса...' : 'Запросить доступ к списку своего класса'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const isStudent = !isAdmin && effectiveRole === 'student';
  const filtered = students.filter((st) => {
    if (!isStudent && classFilter && st.classId !== classFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return `${st.firstName} ${st.lastName} ${st.className}`.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {isStudent ? `Ученики класса ${profile.className}` : 'Список учеников TDS School'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Отображаются только имя, фамилия и класс. Контактные данные скрыты политикой конфиденциальности.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isStudent && (
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="">Все классы</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск ученика..."
              className="w-56 rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Загрузка списка...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Записей учеников не найдено.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-6 py-3">№</th>
                <th className="px-6 py-3">Имя и фамилия</th>
                <th className="px-6 py-3">Класс</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((st, idx) => (
                <tr key={st.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3 font-mono text-xs text-slate-500 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="px-6 py-3 font-semibold text-slate-900">
                    {st.firstName} {st.lastName}
                  </td>
                  <td className="px-6 py-3 font-medium text-blue-700">{st.className}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
