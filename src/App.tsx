import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  GraduationCap,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AdminPanel } from './components/AdminPanel.tsx';
import {
  AuthModal,
  EmailVerificationBanner,
  RoleOnboardingCard,
} from './components/AuthAndOnboarding.tsx';
import { StudentCabinet, TeacherCabinet } from './components/Cabinets.tsx';
import {
  AnnouncementsPage,
  BellsPage,
  HomePage,
  MealsPage,
  SchedulePage,
  StudentsProtectedPage,
  TeachersPage,
  type PortalTab,
} from './components/PublicPages.tsx';
import {
  DEFAULT_SCHOOL_INFO,
  SEED_ANNOUNCEMENTS,
  SEED_BELLS,
  SEED_EVENTS,
  SEED_MEALS,
  SEED_TEACHERS,
  buildSeedClasses,
  buildSeedSchedules,
} from './database/seed.ts';
import { BOOTSTRAP_OWNER_EMAIL, auth, logOut } from './lib/firebase.ts';
import {
  checkIsAdminRecord,
  elevateBootstrapAdmin,
  fetchPublicSchoolData,
  fetchUserProfile,
  subscribePublicSchoolData,
} from './lib/schoolStore.ts';
import type {
  Announcement,
  BellSlot,
  MealEntry,
  ScheduleEntry,
  SchoolClass,
  SchoolEvent,
  SchoolInfo,
  Teacher,
  UserProfile,
} from './types/school.ts';

const initialClasses = buildSeedClasses();
const initialSchedules = buildSeedSchedules(initialClasses);

const TOP_NAV: Array<{ id: PortalTab; label: string }> = [
  { id: 'home', label: 'Главная' },
  { id: 'schedule', label: 'Расписание' },
  { id: 'meals', label: 'Питание' },
  { id: 'teachers', label: 'Учителя' },
  { id: 'students', label: 'Ученики' },
  { id: 'bells', label: 'Время уроков' },
  { id: 'announcements', label: 'Объявления' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<PortalTab>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Public school state (auto-synced with Firebase Firestore)
  const [classes, setClasses] = useState<SchoolClass[]>(initialClasses);
  const [schedules, setSchedules] = useState<ScheduleEntry[]>(initialSchedules);
  const [meals, setMeals] = useState<MealEntry[]>(SEED_MEALS);
  const [bells, setBells] = useState<BellSlot[]>(SEED_BELLS);
  const [teachers, setTeachers] = useState<Teacher[]>(SEED_TEACHERS);
  const [announcements, setAnnouncements] = useState<Announcement[]>(SEED_ANNOUNCEMENTS);
  const [events, setEvents] = useState<SchoolEvent[]>(SEED_EVENTS);
  const [schoolInfo, setSchoolInfo] = useState<SchoolInfo>(DEFAULT_SCHOOL_INFO);
  const [hasFirestoreSeed, setHasFirestoreSeed] = useState(false);

  const [selectedClassId, setSelectedClassId] = useState('7-A');

  // Auth & Profile state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  const [toast, setToast] = useState<{ text: string; isError: boolean } | null>(null);

  const notify = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3800);
  }, []);

  useEffect(() => {
    fetchPublicSchoolData()
      .then((data) => {
        setClasses(data.classes);
        setSchedules(data.schedules);
        setMeals(data.meals);
        setBells(data.bells);
        setTeachers(data.teachers);
        setAnnouncements(data.announcements);
        setEvents(data.events);
        setSchoolInfo(data.schoolInfo);
        setHasFirestoreSeed(data.hasFirestoreSeed);
      })
      .catch(() => {
        // Fallback seed state remains visible if offline
      });

    const unsubscribe = subscribePublicSchoolData(
      (patch) => {
        if (patch.classes) setClasses(patch.classes);
        if (patch.schedules) setSchedules(patch.schedules);
        if (patch.meals) setMeals(patch.meals);
        if (patch.bells) setBells(patch.bells);
        if (patch.teachers) setTeachers(patch.teachers);
        if (patch.announcements) setAnnouncements(patch.announcements);
        if (patch.events) setEvents(patch.events);
        if (patch.schoolInfo) setSchoolInfo(patch.schoolInfo);
        if (typeof patch.hasFirestoreSeed === 'boolean') {
          setHasFirestoreSeed(patch.hasFirestoreSeed);
        }
      },
      () => {
        // Ignore transient snapshot errors when network is momentarily interrupted
      },
    );

    return unsubscribe;
  }, []);

  const syncUserAccount = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      setIsAdmin(false);
      setProfileLoading(false);
      return;
    }

    if (!user.emailVerified) {
      setProfile(null);
      setIsAdmin(false);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    try {
      const isOwner = user.email === BOOTSTRAP_OWNER_EMAIL && user.emailVerified;
      let adminFlag = isOwner || (await checkIsAdminRecord(user.uid));
      if (isOwner) {
        const hasAdminDoc = await checkIsAdminRecord(user.uid);
        if (!hasAdminDoc && user.email) {
          await elevateBootstrapAdmin(user.uid, user.email).catch(() => {});
        }
        adminFlag = true;
      }

      const loadedProfile = await fetchUserProfile(user.uid);
      if (loadedProfile?.classId) {
        setSelectedClassId(loadedProfile.classId);
      }
      setIsAdmin(adminFlag || loadedProfile?.role === 'admin');
      setProfile(loadedProfile);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка загрузки профиля', true);
    } finally {
      setProfileLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      void syncUserAccount(user);
    });
    return unsub;
  }, [syncUserAccount]);

  const handleNavigate = (tab: PortalTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    await logOut();
    setProfile(null);
    setIsAdmin(false);
    setActiveTab('home');
    notify('Вы вышли из аккаунта');
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Top Academic Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-sm font-bold tracking-tight text-slate-900">
                TDS SCHOOL
              </div>
              <div className="text-[11px] text-slate-500">Школьный портал</div>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 lg:flex">
            {TOP_NAV.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-50 text-blue-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Auth / Cabinet Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {!authReady ? (
              <span className="text-xs text-slate-400">...</span>
            ) : !firebaseUser ? (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
              >
                <LogIn className="h-3.5 w-3.5" />
                Войти в аккаунт
              </button>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <button
                  type="button"
                  onClick={() => handleNavigate('cabinet')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeTab === 'cabinet'
                      ? 'bg-blue-700 text-white'
                      : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <UserIcon className="h-3.5 w-3.5" />
                  Кабинет
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('admin')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      activeTab === 'admin'
                        ? 'bg-blue-700 text-white'
                        : 'border border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Админ
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Выйти из аккаунта"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-1.5">
              {TOP_NAV.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`rounded-lg px-3 py-2 text-left text-xs font-semibold ${
                    activeTab === item.id
                      ? 'bg-blue-50 text-blue-800'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              {firebaseUser && (
                <>
                  <button
                    type="button"
                    onClick={() => handleNavigate('cabinet')}
                    className="rounded-lg bg-blue-50 px-3 py-2 text-left text-xs font-semibold text-blue-800"
                  >
                    Личный кабинет
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleNavigate('admin')}
                      className="rounded-lg bg-blue-50 px-3 py-2 text-left text-xs font-semibold text-blue-800"
                    >
                      Админ-панель
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-semibold text-slate-700"
                  >
                    Выйти
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {activeTab === 'home' && (
          <HomePage
            schoolInfo={schoolInfo}
            classes={classes}
            schedules={schedules}
            meals={meals}
            announcements={announcements}
            events={events}
            selectedClassId={selectedClassId}
            onSelectClassId={setSelectedClassId}
            onNavigate={handleNavigate}
            onOpenAuth={() => setAuthModalOpen(true)}
            isSignedIn={Boolean(firebaseUser)}
          />
        )}

        {activeTab === 'schedule' && (
          <SchedulePage
            classes={classes}
            schedules={schedules}
            selectedClassId={selectedClassId}
            onSelectClassId={setSelectedClassId}
          />
        )}

        {activeTab === 'meals' && <MealsPage meals={meals} />}

        {activeTab === 'teachers' && <TeachersPage teachers={teachers} />}

        {activeTab === 'bells' && <BellsPage bells={bells} />}

        {activeTab === 'announcements' && (
          <AnnouncementsPage announcements={announcements} />
        )}

        {activeTab === 'students' && (
          <StudentsProtectedPage
            firebaseUser={firebaseUser}
            profile={profile}
            isAdmin={isAdmin}
            classes={classes}
            onOpenAuth={() => setAuthModalOpen(true)}
            onProfileRefresh={() => void syncUserAccount(firebaseUser)}
          />
        )}

        {activeTab === 'cabinet' && (
          <>
            {!firebaseUser ? (
              <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Войдите в аккаунт
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Авторизуйтесь через Google или электронную почту для доступа к личному кабинету.
                </p>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="mt-5 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  Войти в аккаунт
                </button>
              </div>
            ) : !firebaseUser.emailVerified ? (
              <EmailVerificationBanner
                user={firebaseUser}
                onRefreshed={() => void syncUserAccount(firebaseUser)}
              />
            ) : profileLoading ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Загрузка личного кабинета...
              </div>
            ) : !profile ? (
              <RoleOnboardingCard
                firebaseUser={firebaseUser}
                classes={classes}
                onProfileCreated={(created) => {
                  setProfile(created);
                  if (created.classId) setSelectedClassId(created.classId);
                  void syncUserAccount(firebaseUser);
                }}
              />
            ) : profile.role === 'teacher' ? (
              <TeacherCabinet
                profile={profile}
                classes={classes}
                schedules={schedules}
                announcements={announcements}
                onProfileRefresh={() => void syncUserAccount(firebaseUser)}
                notify={notify}
              />
            ) : (
              <StudentCabinet
                profile={profile}
                classes={classes}
                schedules={schedules}
                meals={meals}
                teachers={teachers}
                announcements={announcements}
                onProfileRefresh={() => void syncUserAccount(firebaseUser)}
                onNavigate={handleNavigate}
                notify={notify}
              />
            )}
          </>
        )}

        {activeTab === 'admin' && (
          <>
            {!firebaseUser || !firebaseUser.emailVerified || !isAdmin ? (
              <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
                <ShieldCheck className="mx-auto mb-3 h-8 w-8 text-slate-400" />
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Доступ ограничен
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Панель администратора доступна только уполномоченным администраторам школы TDS School.
                </p>
              </div>
            ) : (
              <AdminPanel
                classes={classes}
                schedules={schedules}
                meals={meals}
                bells={bells}
                teachers={teachers}
                announcements={announcements}
                events={events}
                schoolInfo={schoolInfo}
                hasFirestoreSeed={hasFirestoreSeed}
                notify={notify}
              />
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div>
            <span className="font-semibold text-slate-800">{schoolInfo.name}</span> ·{' '}
            {schoolInfo.address}
          </div>
          <div>
            {schoolInfo.phone} · {schoolInfo.email}
          </div>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={() => void syncUserAccount(auth.currentUser)}
      />

      {toast && (
        <div
          role="status"
          className={`fixed right-5 bottom-5 z-50 rounded-lg border px-4 py-3 text-xs font-medium shadow-md ${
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
