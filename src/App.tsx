import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  Clock,
  GraduationCap,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  ShieldCheck,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import {
  AnnouncementsSection,
  BellsSection,
  ClassesSection,
  MealsSection,
  OverviewSection,
  ScheduleSection,
  SchoolInfoSection,
  StudentsSection,
  TeachersSection,
  UsersSection,
} from './components/AdminSections.tsx';
import { AuthGate } from './components/AuthGate.tsx';
import { BotSimulator } from './components/BotSimulator.tsx';
import { apiFetch, setAuthToken } from './lib/api.ts';
import type {
  Announcement,
  BellSlot,
  BotUser,
  DashboardSummary,
  MealEntry,
  ScheduleEntry,
  SchoolClass,
  SchoolInfo,
  Student,
  Teacher,
  WebhookStatus,
} from './types/school.ts';

interface AuthStatus {
  configured: boolean;
  envManaged: boolean;
  username: string;
  authenticated: boolean;
  currentUser: string | null;
}

const NAV_ITEMS = [
  { id: 'overview', label: 'Обзор и Webhook', icon: LayoutDashboard },
  { id: 'simulator', label: 'Симулятор бота', icon: MessageSquare },
  { id: 'classes', label: 'Классы', icon: GraduationCap },
  { id: 'schedule', label: 'Расписание уроков', icon: Calendar },
  { id: 'meals', label: 'Питание', icon: Utensils },
  { id: 'bells', label: 'Время уроков', icon: Clock },
  { id: 'teachers', label: 'Учителя', icon: BookOpen },
  { id: 'students', label: 'Ученики', icon: Users },
  { id: 'announcements', label: 'Объявления', icon: Bell },
  { id: 'users', label: 'Пользователи и доступ', icon: ShieldCheck },
  { id: 'school', label: 'О школе', icon: Info },
];

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [webhookStatus, setWebhookStatus] = useState<WebhookStatus | null>(null);
  const [schoolInfo, setSchoolInfo] = useState<SchoolInfo | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [schedules, setSchedules] = useState<ScheduleEntry[]>([]);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [bells, setBells] = useState<BellSlot[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [users, setUsers] = useState<BotUser[]>([]);

  const [toast, setToast] = useState<{ text: string; isError: boolean } | null>(null);

  const notify = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3800);
  }, []);

  const loadAuthStatus = useCallback(async () => {
    try {
      const status = await apiFetch<AuthStatus>('/api/auth/status');
      setAuthStatus(status);
    } catch {
      setAuthStatus({
        configured: false,
        envManaged: false,
        username: 'admin',
        authenticated: false,
        currentUser: null,
      });
    }
  }, []);

  const loadAllAdminData = useCallback(async () => {
    try {
      const [
        dashRes,
        clsRes,
        schRes,
        mealRes,
        bellRes,
        teachRes,
        studRes,
        annRes,
        usrRes,
      ] = await Promise.all([
        apiFetch<{
          summary: DashboardSummary;
          webhookStatus: WebhookStatus;
          schoolInfo: SchoolInfo;
        }>('/api/admin/dashboard'),
        apiFetch<{ classes: SchoolClass[] }>('/api/admin/classes'),
        apiFetch<{ schedules: ScheduleEntry[] }>('/api/admin/schedules'),
        apiFetch<{ meals: MealEntry[] }>('/api/admin/meals'),
        apiFetch<{ bells: BellSlot[] }>('/api/admin/bells'),
        apiFetch<{ teachers: Teacher[] }>('/api/admin/teachers'),
        apiFetch<{ students: Student[] }>('/api/admin/students'),
        apiFetch<{ announcements: Announcement[] }>('/api/admin/announcements'),
        apiFetch<{ users: BotUser[] }>('/api/admin/users'),
      ]);

      setSummary(dashRes.summary);
      setWebhookStatus(dashRes.webhookStatus);
      setSchoolInfo(dashRes.schoolInfo);
      setClasses(clsRes.classes);
      setSchedules(schRes.schedules);
      setMeals(mealRes.meals);
      setBells(bellRes.bells);
      setTeachers(teachRes.teachers);
      setStudents(studRes.students);
      setAnnouncements(annRes.announcements);
      setUsers(usrRes.users);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка загрузки данных панели', true);
    }
  }, [notify]);

  useEffect(() => {
    void loadAuthStatus();
  }, [loadAuthStatus]);

  useEffect(() => {
    if (authStatus?.authenticated) {
      void loadAllAdminData();
    }
  }, [authStatus?.authenticated, loadAllAdminData]);

  if (!authStatus) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Загрузка TDS School Bot...
      </div>
    );
  }

  if (!authStatus.authenticated) {
    return (
      <AuthGate
        configured={authStatus.configured}
        defaultUsername={authStatus.username}
        onAuthenticated={(username) => {
          setAuthStatus({ ...authStatus, configured: true, authenticated: true, currentUser: username });
        }}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar (256px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            TDS School Bot
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
            <span>Администратор</span>
            <span className="font-medium text-slate-800">{authStatus.currentUser}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setAuthToken(null);
              setAuthStatus({ ...authStatus, authenticated: false, currentUser: null });
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Выйти
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex h-16 items-center justify-between gap-8 border-b border-slate-200 bg-white px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-700 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 whitespace-nowrap">TDS School</span>
              <span className="text-slate-300">/</span>
              <h1 className="font-semibold text-slate-900 truncate">{currentNav.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                setActiveTab(activeTab === 'simulator' ? 'overview' : 'simulator')
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {activeTab === 'simulator' ? 'Вернуться в обзор' : 'Симулятор бота'}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-6">
          {activeTab === 'overview' && (
            <OverviewSection
              summary={summary}
              webhookStatus={webhookStatus}
              onNavigate={setActiveTab}
              onRefresh={loadAllAdminData}
              notify={notify}
            />
          )}
          {activeTab === 'simulator' && <BotSimulator />}
          {activeTab === 'classes' && (
            <ClassesSection
              classes={classes}
              students={students}
              onRefresh={loadAllAdminData}
              notify={notify}
            />
          )}
          {activeTab === 'schedule' && (
            <ScheduleSection
              classes={classes}
              schedules={schedules}
              onRefresh={loadAllAdminData}
              notify={notify}
            />
          )}
          {activeTab === 'meals' && (
            <MealsSection meals={meals} onRefresh={loadAllAdminData} notify={notify} />
          )}
          {activeTab === 'bells' && (
            <BellsSection bells={bells} onRefresh={loadAllAdminData} notify={notify} />
          )}
          {activeTab === 'teachers' && (
            <TeachersSection teachers={teachers} onRefresh={loadAllAdminData} notify={notify} />
          )}
          {activeTab === 'students' && (
            <StudentsSection
              classes={classes}
              students={students}
              onRefresh={loadAllAdminData}
              notify={notify}
            />
          )}
          {activeTab === 'announcements' && (
            <AnnouncementsSection
              classes={classes}
              announcements={announcements}
              onRefresh={loadAllAdminData}
              notify={notify}
            />
          )}
          {activeTab === 'users' && (
            <UsersSection
              classes={classes}
              users={users}
              onRefresh={loadAllAdminData}
              notify={notify}
            />
          )}
          {activeTab === 'school' && schoolInfo && (
            <SchoolInfoSection
              schoolInfo={schoolInfo}
              onRefresh={loadAllAdminData}
              notify={notify}
            />
          )}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 rounded-lg border px-4 py-3 text-xs font-medium shadow-md ${
            toast.isError
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-slate-200 bg-white text-slate-900'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
