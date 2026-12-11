import fs from 'fs/promises';
import path from 'path';
import firebaseConfig from '../../firebase-applet-config.json';
import { config } from '../config/config.ts';
import type {
  Announcement,
  AnnouncementCategory,
  BellSlot,
  BellSlotType,
  BotUserSession,
  MealEntry,
  MealPeriod,
  MealType,
  ScheduleEntry,
  SchoolClass,
  SchoolInfo,
  Teacher,
  Weekday,
} from '../types/school.ts';
import {
  DEFAULT_SCHOOL_INFO,
  SEED_ANNOUNCEMENTS,
  SEED_BELLS,
  SEED_MEALS,
  SEED_TEACHERS,
  buildSeedClasses,
  buildSeedSchedules,
} from './seed.ts';

interface FirestoreDocument {
  name: string;
  fields?: Record<string, Record<string, unknown>>;
}

function fromFirestoreValue(val: Record<string, unknown> | undefined): unknown {
  if (!val) return '';
  if ('stringValue' in val) return String(val.stringValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  return '';
}

function docToRecord(doc: FirestoreDocument): Record<string, unknown> {
  const id = doc.name.split('/').pop() || '';
  const out: Record<string, unknown> = { id };
  if (doc.fields) {
    for (const [k, v] of Object.entries(doc.fields)) {
      out[k] = fromFirestoreValue(v);
    }
  }
  return out;
}

async function fetchPublicCollection(collectionName: string): Promise<Record<string, unknown>[]> {
  if (!firebaseConfig.projectId || firebaseConfig.projectId === 'remixed-project-id') {
    return [];
  }
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${databaseId}/documents/${collectionName}?key=${firebaseConfig.apiKey}&pageSize=300`;
  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = (await res.json()) as { documents?: FirestoreDocument[] };
    return (data.documents || []).map(docToRecord);
  } catch {
    return [];
  }
}

const SESSION_DIR = path.resolve(process.cwd(), 'data');
const SESSION_FILE = path.join(SESSION_DIR, 'telegram-sessions.json');

interface SessionStore {
  processedUpdates: number[];
  users: Record<string, BotUserSession>;
}

let sessionCache: SessionStore | null = null;
let sessionQueue: Promise<void> = Promise.resolve();

async function loadSessionStore(): Promise<SessionStore> {
  if (sessionCache) return sessionCache;
  try {
    const raw = await fs.readFile(SESSION_FILE, 'utf8');
    sessionCache = JSON.parse(raw) as SessionStore;
    return sessionCache;
  } catch {
    sessionCache = { processedUpdates: [], users: {} };
    return sessionCache;
  }
}

async function saveSessionStore(store: SessionStore): Promise<void> {
  sessionQueue = sessionQueue.then(async () => {
    await fs.mkdir(SESSION_DIR, { recursive: true });
    await fs.writeFile(SESSION_FILE, JSON.stringify(store, null, 2), 'utf8');
  });
  await sessionQueue;
}

export const firestoreBotStore = {
  async claimProcessedUpdate(updateId: number): Promise<boolean> {
    const store = await loadSessionStore();
    if (store.processedUpdates.includes(updateId)) return false;
    store.processedUpdates.push(updateId);
    if (store.processedUpdates.length > 5000) {
      store.processedUpdates = store.processedUpdates.slice(-3000);
    }
    await saveSessionStore(store);
    return true;
  },

  async getProcessedUpdatesCount(): Promise<number> {
    const store = await loadSessionStore();
    return store.processedUpdates.length;
  },

  async upsertBotUser(input: {
    telegramId: string;
    username?: string;
    fullName: string;
  }): Promise<BotUserSession> {
    const store = await loadSessionStore();
    const isAdmin = Boolean(config.adminId && input.telegramId === config.adminId);
    let user = store.users[input.telegramId];
    if (!user) {
      user = {
        telegramId: input.telegramId,
        username: input.username || '',
        fullName: input.fullName,
        role: isAdmin ? 'admin' : 'student',
        classId: null,
        className: null,
        studentAccessApproved: isAdmin,
      };
      store.users[input.telegramId] = user;
      await saveSessionStore(store);
    } else if (isAdmin && user.role !== 'admin') {
      user.role = 'admin';
      user.studentAccessApproved = true;
      await saveSessionStore(store);
    }
    return user;
  },

  async setUserClass(telegramId: string, classId: string, className: string): Promise<BotUserSession> {
    const store = await loadSessionStore();
    const user = store.users[telegramId];
    if (!user) {
      throw new Error('Пользователь Telegram не найден');
    }
    user.classId = classId;
    user.className = className;
    await saveSessionStore(store);
    return user;
  },

  async getClasses(): Promise<SchoolClass[]> {
    const rows = await fetchPublicCollection('classes');
    if (rows.length === 0) return buildSeedClasses();
    return rows
      .map((r) => ({
        id: String(r.id),
        name: String(r.name || r.id),
        grade: Number(r.grade || 1),
        section: String(r.section || 'A'),
        homeroomTeacher: String(r.homeroomTeacher || ''),
      }))
      .sort((a, b) => a.grade - b.grade || a.section.localeCompare(b.section));
  },

  async getSchedules(classId: string, weekday: Weekday): Promise<ScheduleEntry[]> {
    const rows = await fetchPublicCollection('schedules');
    const source: ScheduleEntry[] =
      rows.length > 0
        ? rows.map((r) => ({
            id: String(r.id),
            classId: String(r.classId || ''),
            className: String(r.className || ''),
            weekday: String(r.weekday || 'Понедельник') as Weekday,
            lessonNumber: Number(r.lessonNumber || 1),
            startTime: String(r.startTime || ''),
            endTime: String(r.endTime || ''),
            subject: String(r.subject || ''),
            room: String(r.room || ''),
            teacherName: String(r.teacherName || ''),
          }))
        : buildSeedSchedules(buildSeedClasses());

    return source
      .filter((s) => s.classId === classId && s.weekday === weekday)
      .sort((a, b) => a.lessonNumber - b.lessonNumber);
  },

  async getMeals(period: MealPeriod): Promise<MealEntry[]> {
    const rows = await fetchPublicCollection('meals');
    const source: MealEntry[] =
      rows.length > 0
        ? rows.map((r) => ({
            id: String(r.id),
            period: String(r.period || 'today') as MealPeriod,
            mealType: String(r.mealType || 'breakfast') as MealType,
            timeRange: String(r.timeRange || ''),
            menu: String(r.menu || ''),
            photoUrl: String(r.photoUrl || ''),
          }))
        : SEED_MEALS;

    return source.filter((m) => m.period === period);
  },

  async getBellSchedule(): Promise<BellSlot[]> {
    const rows = await fetchPublicCollection('bellSlots');
    const source: BellSlot[] =
      rows.length > 0
        ? rows.map((r) => ({
            id: String(r.id),
            slotOrder: Number(r.slotOrder || 1),
            title: String(r.title || ''),
            slotType: String(r.slotType || 'lesson') as BellSlotType,
            startTime: String(r.startTime || ''),
            endTime: String(r.endTime || ''),
            durationMinutes: Number(r.durationMinutes || 45),
          }))
        : SEED_BELLS;

    return source.sort((a, b) => a.slotOrder - b.slotOrder);
  },

  async getTeachers(): Promise<Teacher[]> {
    const rows = await fetchPublicCollection('teachers');
    if (rows.length === 0) return SEED_TEACHERS;
    return rows.map((r) => ({
      id: String(r.id),
      firstName: String(r.firstName || ''),
      lastName: String(r.lastName || ''),
      subject: String(r.subject || ''),
      classesTaught: String(r.classesTaught || ''),
      photoUrl: String(r.photoUrl || ''),
      bio: String(r.bio || ''),
      teacherEmail: String(r.teacherEmail || ''),
    }));
  },

  async getAnnouncements(): Promise<Announcement[]> {
    const rows = await fetchPublicCollection('announcements');
    if (rows.length === 0) return SEED_ANNOUNCEMENTS;
    return rows
      .map((r) => ({
        id: String(r.id),
        title: String(r.title || ''),
        body: String(r.body || ''),
        category: String(r.category || 'news') as AnnouncementCategory,
        targetClassId: String(r.targetClassId || ''),
        targetClassName: String(r.targetClassName || ''),
        authorName: String(r.authorName || 'Администрация TDS'),
        publishedDate: String(r.publishedDate || ''),
        createdAt: String(r.createdAt || new Date().toISOString()),
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getSchoolInfo(): Promise<SchoolInfo> {
    const rows = await fetchPublicCollection('schoolInfo');
    if (rows.length === 0) return DEFAULT_SCHOOL_INFO;
    const r = rows[0];
    return {
      name: String(r.name || DEFAULT_SCHOOL_INFO.name),
      tagline: String(r.tagline || DEFAULT_SCHOOL_INFO.tagline),
      welcomeText: String(r.welcomeText || DEFAULT_SCHOOL_INFO.welcomeText),
      address: String(r.address || DEFAULT_SCHOOL_INFO.address),
      phone: String(r.phone || DEFAULT_SCHOOL_INFO.phone),
      email: String(r.email || DEFAULT_SCHOOL_INFO.email),
      workingHours: String(r.workingHours || DEFAULT_SCHOOL_INFO.workingHours),
      description: String(r.description || DEFAULT_SCHOOL_INFO.description),
    };
  },
};
