import fs from 'fs/promises';
import path from 'path';
import { Pool } from 'pg';
import { config } from '../config/config.ts';
import type {
  AdminCredential,
  Announcement,
  AnnouncementAudience,
  BellSlot,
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
  Weekday,
} from '../types/school.ts';
import {
  DEFAULT_SCHOOL_INFO,
  INITIAL_BELLS,
  INITIAL_MEALS,
  INITIAL_TEACHERS,
  buildInitialAnnouncements,
  buildInitialClasses,
  buildInitialSchedules,
  buildInitialStudents,
  buildInitialUsers,
} from './seed.ts';

interface LocalStore {
  nextIds: {
    classes: number;
    botUsers: number;
    schedules: number;
    meals: number;
    bells: number;
    teachers: number;
    students: number;
    announcements: number;
  };
  classes: SchoolClass[];
  botUsers: BotUser[];
  schedules: ScheduleEntry[];
  meals: MealEntry[];
  bellSchedule: BellSlot[];
  teachers: Teacher[];
  students: Student[];
  announcements: Announcement[];
  processedUpdates: number[];
  schoolInfo: SchoolInfo;
  adminCredential: AdminCredential | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LOCAL_DB_FILE = path.join(DATA_DIR, 'school-db.json');

let pgPool: Pool | null = null;
let initPromise: Promise<void> | null = null;
let storageMode: 'postgresql' | 'local' = config.databaseUrl ? 'postgresql' : 'local';
let localStoreCache: LocalStore | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function buildSeededLocalStore(): LocalStore {
  let classSeq = 1;
  const classes: SchoolClass[] = buildInitialClasses().map((item) => ({
    ...item,
    id: classSeq++,
  }));

  let schedSeq = 1;
  const schedules: ScheduleEntry[] = buildInitialSchedules(classes).map((item) => ({
    ...item,
    id: schedSeq++,
  }));

  let mealSeq = 1;
  const meals: MealEntry[] = INITIAL_MEALS.map((item) => ({
    ...item,
    id: mealSeq++,
  }));

  let bellSeq = 1;
  const bellSchedule: BellSlot[] = INITIAL_BELLS.map((item) => ({
    ...item,
    id: bellSeq++,
  }));

  let teacherSeq = 1;
  const teachers: Teacher[] = INITIAL_TEACHERS.map((item) => ({
    ...item,
    id: teacherSeq++,
  }));

  let studentSeq = 1;
  const students: Student[] = buildInitialStudents(classes).map((item) => ({
    ...item,
    id: studentSeq++,
  }));

  let userSeq = 1;
  const botUsers: BotUser[] = buildInitialUsers(classes, config.adminId).map((item) => ({
    ...item,
    id: userSeq++,
  }));

  let annSeq = 1;
  const announcements: Announcement[] = buildInitialAnnouncements(classes).map((item) => ({
    ...item,
    id: annSeq++,
  }));

  return {
    nextIds: {
      classes: classSeq,
      botUsers: userSeq,
      schedules: schedSeq,
      meals: mealSeq,
      bells: bellSeq,
      teachers: teacherSeq,
      students: studentSeq,
      announcements: annSeq,
    },
    classes,
    botUsers,
    schedules,
    meals,
    bellSchedule,
    teachers,
    students,
    announcements,
    processedUpdates: [],
    schoolInfo: { ...DEFAULT_SCHOOL_INFO },
    adminCredential: null,
  };
}

async function persistLocalStore(store: LocalStore): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpFile = `${LOCAL_DB_FILE}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(store, null, 2), 'utf8');
    await fs.rename(tmpFile, LOCAL_DB_FILE);
  });
  await writeQueue;
}

async function loadLocalStore(): Promise<LocalStore> {
  if (localStoreCache) return localStoreCache;
  try {
    const raw = await fs.readFile(LOCAL_DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as LocalStore;
    localStoreCache = parsed;
    return parsed;
  } catch {
    const fresh = buildSeededLocalStore();
    localStoreCache = fresh;
    await persistLocalStore(fresh);
    return fresh;
  }
}

async function ensurePostgresSchemaAndSeed(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS classes (
      id SERIAL PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      grade INTEGER NOT NULL,
      section TEXT NOT NULL,
      homeroom_teacher TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS bot_users (
      id SERIAL PRIMARY KEY,
      telegram_id TEXT UNIQUE NOT NULL,
      username TEXT NOT NULL DEFAULT '',
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student',
      class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
      student_access_approved BOOLEAN NOT NULL DEFAULT FALSE,
      access_requested BOOLEAN NOT NULL DEFAULT FALSE,
      last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id SERIAL PRIMARY KEY,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      weekday TEXT NOT NULL,
      lesson_number INTEGER NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      subject TEXT NOT NULL,
      room TEXT NOT NULL DEFAULT '',
      teacher_name TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS meals (
      id SERIAL PRIMARY KEY,
      period TEXT NOT NULL,
      meal_type TEXT NOT NULL,
      time_range TEXT NOT NULL,
      menu TEXT NOT NULL,
      UNIQUE (period, meal_type)
    );

    CREATE TABLE IF NOT EXISTS bell_schedule (
      id SERIAL PRIMARY KEY,
      slot_order INTEGER NOT NULL,
      title TEXT NOT NULL,
      slot_type TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teachers (
      id SERIAL PRIMARY KEY,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      subject TEXT NOT NULL,
      classes_taught TEXT NOT NULL,
      photo_url TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS students (
      id SERIAL PRIMARY KEY,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      audience TEXT NOT NULL,
      target_class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL DEFAULT 'Администрация TDS',
      sent_count INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS processed_updates (
      update_id BIGINT PRIMARY KEY,
      processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS school_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const countRes = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM classes');
  if (Number(countRes.rows[0]?.count || '0') === 0) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const insertedClasses: SchoolClass[] = [];
      for (const item of buildInitialClasses()) {
        const res = await client.query<{
          id: number;
          name: string;
          grade: number;
          section: string;
          homeroom_teacher: string;
        }>(
          'INSERT INTO classes (name, grade, section, homeroom_teacher) VALUES ($1, $2, $3, $4) RETURNING id, name, grade, section, homeroom_teacher',
          [item.name, item.grade, item.section, item.homeroomTeacher],
        );
        const row = res.rows[0];
        insertedClasses.push({
          id: row.id,
          name: row.name,
          grade: row.grade,
          section: row.section,
          homeroomTeacher: row.homeroom_teacher,
        });
      }

      for (const s of buildInitialSchedules(insertedClasses)) {
        await client.query(
          'INSERT INTO schedules (class_id, weekday, lesson_number, start_time, end_time, subject, room, teacher_name) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
          [s.classId, s.weekday, s.lessonNumber, s.startTime, s.endTime, s.subject, s.room, s.teacherName],
        );
      }

      for (const m of INITIAL_MEALS) {
        await client.query(
          'INSERT INTO meals (period, meal_type, time_range, menu) VALUES ($1, $2, $3, $4) ON CONFLICT (period, meal_type) DO NOTHING',
          [m.period, m.mealType, m.timeRange, m.menu],
        );
      }

      for (const b of INITIAL_BELLS) {
        await client.query(
          'INSERT INTO bell_schedule (slot_order, title, slot_type, start_time, end_time, duration_minutes) VALUES ($1, $2, $3, $4, $5, $6)',
          [b.slotOrder, b.title, b.slotType, b.startTime, b.endTime, b.durationMinutes],
        );
      }

      for (const t of INITIAL_TEACHERS) {
        await client.query(
          'INSERT INTO teachers (first_name, last_name, subject, classes_taught, photo_url, bio) VALUES ($1, $2, $3, $4, $5, $6)',
          [t.firstName, t.lastName, t.subject, t.classesTaught, t.photoUrl, t.bio],
        );
      }

      for (const st of buildInitialStudents(insertedClasses)) {
        await client.query(
          'INSERT INTO students (first_name, last_name, class_id) VALUES ($1, $2, $3)',
          [st.firstName, st.lastName, st.classId],
        );
      }

      for (const u of buildInitialUsers(insertedClasses, config.adminId)) {
        await client.query(
          'INSERT INTO bot_users (telegram_id, username, full_name, role, class_id, student_access_approved, access_requested) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (telegram_id) DO NOTHING',
          [u.telegramId, u.username, u.fullName, u.role, u.classId, u.studentAccessApproved, u.accessRequested],
        );
      }

      for (const a of buildInitialAnnouncements(insertedClasses)) {
        await client.query(
          'INSERT INTO announcements (title, body, audience, target_class_id, author_name, sent_count) VALUES ($1, $2, $3, $4, $5, $6)',
          [a.title, a.body, a.audience, a.targetClassId, a.authorName, a.sentCount],
        );
      }

      await client.query(
        'INSERT INTO school_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING',
        ['school_info', JSON.stringify(DEFAULT_SCHOOL_INFO)],
      );

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}

export async function initDatabase(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (config.databaseUrl) {
      try {
        const useSsl =
          !config.databaseUrl.includes('localhost') &&
          !config.databaseUrl.includes('127.0.0.1') &&
          !config.databaseUrl.includes('sslmode=disable');

        pgPool = new Pool({
          connectionString: config.databaseUrl,
          ssl: useSsl ? { rejectUnauthorized: false } : false,
          max: 10,
          connectionTimeoutMillis: 10000,
        });
        pgPool.on('error', (err) => {
          console.error('Unexpected PostgreSQL pool error:', err);
        });
        await ensurePostgresSchemaAndSeed(pgPool);
        storageMode = 'postgresql';
        return;
      } catch (err) {
        console.warn('PostgreSQL unavailable, falling back to local persistent storage:', err);
        pgPool = null;
        storageMode = 'local';
      }
    }
    storageMode = 'local';
    await loadLocalStore();
  })();
  return initPromise;
}

export function getStorageMode(): 'postgresql' | 'local' {
  return storageMode;
}

function mapPgUser(row: Record<string, unknown>): BotUser {
  return {
    id: Number(row.id),
    telegramId: String(row.telegram_id),
    username: String(row.username || ''),
    fullName: String(row.full_name),
    role: row.role as UserRole,
    classId: row.class_id !== null && row.class_id !== undefined ? Number(row.class_id) : null,
    className: row.class_name ? String(row.class_name) : null,
    studentAccessApproved: Boolean(row.student_access_approved),
    accessRequested: Boolean(row.access_requested),
    lastActiveAt: row.last_active_at ? new Date(String(row.last_active_at)).toISOString() : new Date().toISOString(),
    createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
  };
}

export const db = {
  async getDashboardSummary(): Promise<DashboardSummary> {
    await initDatabase();
    if (pgPool) {
      const [c, s, t, a, u, p] = await Promise.all([
        pgPool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM classes'),
        pgPool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM students'),
        pgPool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM teachers'),
        pgPool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM announcements'),
        pgPool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM bot_users'),
        pgPool.query<{ count: string }>(
          'SELECT COUNT(*)::text AS count FROM bot_users WHERE access_requested = TRUE AND student_access_approved = FALSE',
        ),
      ]);
      return {
        classesCount: Number(c.rows[0].count),
        studentsCount: Number(s.rows[0].count),
        teachersCount: Number(t.rows[0].count),
        announcementsCount: Number(a.rows[0].count),
        usersCount: Number(u.rows[0].count),
        pendingAccessRequestsCount: Number(p.rows[0].count),
        storageMode,
      };
    }
    const store = await loadLocalStore();
    return {
      classesCount: store.classes.length,
      studentsCount: store.students.length,
      teachersCount: store.teachers.length,
      announcementsCount: store.announcements.length,
      usersCount: store.botUsers.length,
      pendingAccessRequestsCount: store.botUsers.filter(
        (u) => u.accessRequested && !u.studentAccessApproved,
      ).length,
      storageMode,
    };
  },

  async claimProcessedUpdate(updateId: number): Promise<boolean> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query(
        'INSERT INTO processed_updates (update_id) VALUES ($1) ON CONFLICT (update_id) DO NOTHING RETURNING update_id',
        [updateId],
      );
      return (res.rowCount || 0) > 0;
    }
    const store = await loadLocalStore();
    if (store.processedUpdates.includes(updateId)) {
      return false;
    }
    store.processedUpdates.push(updateId);
    if (store.processedUpdates.length > 5000) {
      store.processedUpdates = store.processedUpdates.slice(-3000);
    }
    await persistLocalStore(store);
    return true;
  },

  async getProcessedUpdatesCount(): Promise<number> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM processed_updates');
      return Number(res.rows[0]?.count || '0');
    }
    const store = await loadLocalStore();
    return store.processedUpdates.length;
  },

  // --- Classes ---
  async getClasses(): Promise<SchoolClass[]> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query<{
        id: number;
        name: string;
        grade: number;
        section: string;
        homeroom_teacher: string;
      }>('SELECT id, name, grade, section, homeroom_teacher FROM classes ORDER BY grade ASC, section ASC, name ASC');
      return res.rows.map((r) => ({
        id: r.id,
        name: r.name,
        grade: r.grade,
        section: r.section,
        homeroomTeacher: r.homeroom_teacher,
      }));
    }
    const store = await loadLocalStore();
    return [...store.classes].sort((a, b) => a.grade - b.grade || a.section.localeCompare(b.section));
  },

  async getClassById(id: number): Promise<SchoolClass | null> {
    const classes = await this.getClasses();
    return classes.find((c) => c.id === id) || null;
  },

  async createClass(input: Omit<SchoolClass, 'id'>): Promise<SchoolClass> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query<{
        id: number;
        name: string;
        grade: number;
        section: string;
        homeroom_teacher: string;
      }>(
        'INSERT INTO classes (name, grade, section, homeroom_teacher) VALUES ($1, $2, $3, $4) RETURNING id, name, grade, section, homeroom_teacher',
        [input.name.trim(), input.grade, input.section.trim(), input.homeroomTeacher.trim()],
      );
      const r = res.rows[0];
      return { id: r.id, name: r.name, grade: r.grade, section: r.section, homeroomTeacher: r.homeroom_teacher };
    }
    const store = await loadLocalStore();
    const exists = store.classes.some((c) => c.name.toLowerCase() === input.name.trim().toLowerCase());
    if (exists) {
      throw new Error('Класс с таким названием уже существует');
    }
    const created: SchoolClass = {
      id: store.nextIds.classes++,
      name: input.name.trim(),
      grade: input.grade,
      section: input.section.trim(),
      homeroomTeacher: input.homeroomTeacher.trim(),
    };
    store.classes.push(created);
    await persistLocalStore(store);
    return created;
  },

  async deleteClass(id: number): Promise<void> {
    await initDatabase();
    if (pgPool) {
      await pgPool.query('DELETE FROM classes WHERE id = $1', [id]);
      return;
    }
    const store = await loadLocalStore();
    store.classes = store.classes.filter((c) => c.id !== id);
    store.schedules = store.schedules.filter((s) => s.classId !== id);
    store.students = store.students.filter((st) => st.classId !== id);
    store.botUsers = store.botUsers.map((u) => (u.classId === id ? { ...u, classId: null } : u));
    store.announcements = store.announcements.map((a) =>
      a.targetClassId === id ? { ...a, targetClassId: null } : a,
    );
    await persistLocalStore(store);
  },

  // --- Bot Users ---
  async getUsers(): Promise<BotUser[]> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query(`
        SELECT u.*, c.name AS class_name
        FROM bot_users u
        LEFT JOIN classes c ON c.id = u.class_id
        ORDER BY u.access_requested DESC, u.id ASC
      `);
      return res.rows.map((r) => mapPgUser(r));
    }
    const store = await loadLocalStore();
    const classMap = new Map(store.classes.map((c) => [c.id, c.name]));
    return store.botUsers
      .map((u) => ({
        ...u,
        className: u.classId ? classMap.get(u.classId) || null : null,
      }))
      .sort((a, b) => Number(b.accessRequested) - Number(a.accessRequested) || a.id - b.id);
  },

  async upsertBotUser(input: {
    telegramId: string;
    username?: string;
    fullName: string;
  }): Promise<BotUser> {
    await initDatabase();
    const isConfiguredAdmin = Boolean(config.adminId && input.telegramId === config.adminId);
    const now = new Date().toISOString();

    if (pgPool) {
      const existing = await pgPool.query('SELECT id FROM bot_users WHERE telegram_id = $1', [input.telegramId]);
      if ((existing.rowCount || 0) === 0) {
        await pgPool.query(
          `INSERT INTO bot_users (telegram_id, username, full_name, role, student_access_approved, last_active_at)
           VALUES ($1, $2, $3, $4, $5, NOW())`,
          [
            input.telegramId,
            input.username || '',
            input.fullName,
            isConfiguredAdmin ? 'admin' : 'student',
            isConfiguredAdmin,
          ],
        );
      } else {
        await pgPool.query(
          `UPDATE bot_users
           SET username = COALESCE(NULLIF($2, ''), username),
               full_name = COALESCE(NULLIF($3, ''), full_name),
               role = CASE WHEN $4 THEN 'admin' ELSE role END,
               student_access_approved = CASE WHEN $4 THEN TRUE ELSE student_access_approved END,
               last_active_at = NOW()
           WHERE telegram_id = $1`,
          [input.telegramId, input.username || '', input.fullName, isConfiguredAdmin],
        );
      }
      const res = await pgPool.query(
        `SELECT u.*, c.name AS class_name
         FROM bot_users u
         LEFT JOIN classes c ON c.id = u.class_id
         WHERE u.telegram_id = $1`,
        [input.telegramId],
      );
      return mapPgUser(res.rows[0]);
    }

    const store = await loadLocalStore();
    let user = store.botUsers.find((u) => u.telegramId === input.telegramId);
    if (!user) {
      user = {
        id: store.nextIds.botUsers++,
        telegramId: input.telegramId,
        username: input.username || '',
        fullName: input.fullName,
        role: isConfiguredAdmin ? 'admin' : 'student',
        classId: null,
        studentAccessApproved: isConfiguredAdmin,
        accessRequested: false,
        lastActiveAt: now,
        createdAt: now,
      };
      store.botUsers.push(user);
    } else {
      if (input.username) user.username = input.username;
      if (input.fullName) user.fullName = input.fullName;
      if (isConfiguredAdmin) {
        user.role = 'admin';
        user.studentAccessApproved = true;
      }
      user.lastActiveAt = now;
    }
    await persistLocalStore(store);
    const cls = user.classId ? store.classes.find((c) => c.id === user!.classId) : null;
    return { ...user, className: cls?.name || null };
  },

  async setUserClass(telegramId: string, classId: number): Promise<BotUser> {
    await initDatabase();
    if (pgPool) {
      await pgPool.query(
        'UPDATE bot_users SET class_id = $2, last_active_at = NOW() WHERE telegram_id = $1',
        [telegramId, classId],
      );
      const res = await pgPool.query(
        `SELECT u.*, c.name AS class_name FROM bot_users u LEFT JOIN classes c ON c.id = u.class_id WHERE u.telegram_id = $1`,
        [telegramId],
      );
      return mapPgUser(res.rows[0]);
    }
    const store = await loadLocalStore();
    const user = store.botUsers.find((u) => u.telegramId === telegramId);
    if (!user) throw new Error('Пользователь не найден');
    user.classId = classId;
    user.lastActiveAt = new Date().toISOString();
    await persistLocalStore(store);
    const cls = store.classes.find((c) => c.id === classId);
    return { ...user, className: cls?.name || null };
  },

  async requestStudentAccess(telegramId: string): Promise<BotUser> {
    await initDatabase();
    if (pgPool) {
      await pgPool.query(
        'UPDATE bot_users SET access_requested = TRUE, last_active_at = NOW() WHERE telegram_id = $1',
        [telegramId],
      );
      const res = await pgPool.query(
        `SELECT u.*, c.name AS class_name FROM bot_users u LEFT JOIN classes c ON c.id = u.class_id WHERE u.telegram_id = $1`,
        [telegramId],
      );
      return mapPgUser(res.rows[0]);
    }
    const store = await loadLocalStore();
    const user = store.botUsers.find((u) => u.telegramId === telegramId);
    if (!user) throw new Error('Пользователь не найден');
    user.accessRequested = true;
    user.lastActiveAt = new Date().toISOString();
    await persistLocalStore(store);
    const cls = user.classId ? store.classes.find((c) => c.id === user.classId) : null;
    return { ...user, className: cls?.name || null };
  },

  async updateUser(
    id: number,
    patch: Partial<{ role: UserRole; classId: number | null; studentAccessApproved: boolean; accessRequested: boolean }>,
  ): Promise<BotUser> {
    await initDatabase();
    if (pgPool) {
      const currentRes = await pgPool.query('SELECT * FROM bot_users WHERE id = $1', [id]);
      if ((currentRes.rowCount || 0) === 0) throw new Error('Пользователь не найден');
      const current = currentRes.rows[0];
      const nextRole = patch.role ?? current.role;
      const nextClassId = patch.classId !== undefined ? patch.classId : current.class_id;
      const nextApproved =
        patch.studentAccessApproved !== undefined
          ? patch.studentAccessApproved
          : current.student_access_approved;
      const nextRequested =
        patch.accessRequested !== undefined
          ? patch.accessRequested
          : nextApproved
            ? false
            : current.access_requested;

      await pgPool.query(
        'UPDATE bot_users SET role = $2, class_id = $3, student_access_approved = $4, access_requested = $5 WHERE id = $1',
        [id, nextRole, nextClassId, nextApproved, nextRequested],
      );
      const res = await pgPool.query(
        `SELECT u.*, c.name AS class_name FROM bot_users u LEFT JOIN classes c ON c.id = u.class_id WHERE u.id = $1`,
        [id],
      );
      return mapPgUser(res.rows[0]);
    }
    const store = await loadLocalStore();
    const user = store.botUsers.find((u) => u.id === id);
    if (!user) throw new Error('Пользователь не найден');
    if (patch.role !== undefined) user.role = patch.role;
    if (patch.classId !== undefined) user.classId = patch.classId;
    if (patch.studentAccessApproved !== undefined) {
      user.studentAccessApproved = patch.studentAccessApproved;
      if (patch.studentAccessApproved) user.accessRequested = false;
    }
    if (patch.accessRequested !== undefined) user.accessRequested = patch.accessRequested;
    await persistLocalStore(store);
    const cls = user.classId ? store.classes.find((c) => c.id === user.classId) : null;
    return { ...user, className: cls?.name || null };
  },

  // --- Schedules ---
  async getSchedules(classId?: number, weekday?: Weekday): Promise<ScheduleEntry[]> {
    await initDatabase();
    if (pgPool) {
      const conditions: string[] = [];
      const values: unknown[] = [];
      if (classId !== undefined) {
        values.push(classId);
        conditions.push(`s.class_id = $${values.length}`);
      }
      if (weekday !== undefined) {
        values.push(weekday);
        conditions.push(`s.weekday = $${values.length}`);
      }
      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const res = await pgPool.query(
        `SELECT s.*, c.name AS class_name
         FROM schedules s
         JOIN classes c ON c.id = s.class_id
         ${whereClause}
         ORDER BY s.class_id ASC, s.lesson_number ASC, s.start_time ASC`,
        values,
      );
      return res.rows.map((r) => ({
        id: Number(r.id),
        classId: Number(r.class_id),
        className: String(r.class_name),
        weekday: r.weekday as Weekday,
        lessonNumber: Number(r.lesson_number),
        startTime: String(r.start_time),
        endTime: String(r.end_time),
        subject: String(r.subject),
        room: String(r.room || ''),
        teacherName: String(r.teacher_name || ''),
      }));
    }
    const store = await loadLocalStore();
    const classMap = new Map(store.classes.map((c) => [c.id, c.name]));
    return store.schedules
      .filter((s) => (classId === undefined || s.classId === classId) && (weekday === undefined || s.weekday === weekday))
      .map((s) => ({ ...s, className: classMap.get(s.classId) || '' }))
      .sort((a, b) => a.lessonNumber - b.lessonNumber || a.startTime.localeCompare(b.startTime));
  },

  async createScheduleEntry(input: Omit<ScheduleEntry, 'id' | 'className'>): Promise<ScheduleEntry> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query(
        `INSERT INTO schedules (class_id, weekday, lesson_number, start_time, end_time, subject, room, teacher_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          input.classId,
          input.weekday,
          input.lessonNumber,
          input.startTime,
          input.endTime,
          input.subject,
          input.room || '',
          input.teacherName || '',
        ],
      );
      const r = res.rows[0];
      return {
        id: Number(r.id),
        classId: Number(r.class_id),
        weekday: r.weekday as Weekday,
        lessonNumber: Number(r.lesson_number),
        startTime: String(r.start_time),
        endTime: String(r.end_time),
        subject: String(r.subject),
        room: String(r.room || ''),
        teacherName: String(r.teacher_name || ''),
      };
    }
    const store = await loadLocalStore();
    const created: ScheduleEntry = { ...input, id: store.nextIds.schedules++ };
    store.schedules.push(created);
    await persistLocalStore(store);
    return created;
  },

  async updateScheduleEntry(id: number, patch: Partial<Omit<ScheduleEntry, 'id' | 'className'>>): Promise<ScheduleEntry> {
    await initDatabase();
    if (pgPool) {
      const existing = await pgPool.query('SELECT * FROM schedules WHERE id = $1', [id]);
      if ((existing.rowCount || 0) === 0) throw new Error('Запись расписания не найдена');
      const cur = existing.rows[0];
      const res = await pgPool.query(
        `UPDATE schedules
         SET class_id = $2, weekday = $3, lesson_number = $4, start_time = $5, end_time = $6, subject = $7, room = $8, teacher_name = $9
         WHERE id = $1
         RETURNING *`,
        [
          id,
          patch.classId ?? cur.class_id,
          patch.weekday ?? cur.weekday,
          patch.lessonNumber ?? cur.lesson_number,
          patch.startTime ?? cur.start_time,
          patch.endTime ?? cur.end_time,
          patch.subject ?? cur.subject,
          patch.room ?? cur.room,
          patch.teacherName ?? cur.teacher_name,
        ],
      );
      const r = res.rows[0];
      return {
        id: Number(r.id),
        classId: Number(r.class_id),
        weekday: r.weekday as Weekday,
        lessonNumber: Number(r.lesson_number),
        startTime: String(r.start_time),
        endTime: String(r.end_time),
        subject: String(r.subject),
        room: String(r.room || ''),
        teacherName: String(r.teacher_name || ''),
      };
    }
    const store = await loadLocalStore();
    const item = store.schedules.find((s) => s.id === id);
    if (!item) throw new Error('Запись расписания не найдена');
    Object.assign(item, patch);
    await persistLocalStore(store);
    return item;
  },

  async deleteScheduleEntry(id: number): Promise<void> {
    await initDatabase();
    if (pgPool) {
      await pgPool.query('DELETE FROM schedules WHERE id = $1', [id]);
      return;
    }
    const store = await loadLocalStore();
    store.schedules = store.schedules.filter((s) => s.id !== id);
    await persistLocalStore(store);
  },

  // --- Meals ---
  async getMeals(period?: MealPeriod): Promise<MealEntry[]> {
    await initDatabase();
    if (pgPool) {
      const res = period
        ? await pgPool.query('SELECT * FROM meals WHERE period = $1 ORDER BY id ASC', [period])
        : await pgPool.query('SELECT * FROM meals ORDER BY period ASC, id ASC');
      return res.rows.map((r) => ({
        id: Number(r.id),
        period: r.period as MealPeriod,
        mealType: r.meal_type as MealType,
        timeRange: String(r.time_range),
        menu: String(r.menu),
      }));
    }
    const store = await loadLocalStore();
    return store.meals.filter((m) => !period || m.period === period);
  },

  async upsertMeal(input: Omit<MealEntry, 'id'>): Promise<MealEntry> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query(
        `INSERT INTO meals (period, meal_type, time_range, menu)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (period, meal_type)
         DO UPDATE SET time_range = EXCLUDED.time_range, menu = EXCLUDED.menu
         RETURNING *`,
        [input.period, input.mealType, input.timeRange, input.menu],
      );
      const r = res.rows[0];
      return {
        id: Number(r.id),
        period: r.period as MealPeriod,
        mealType: r.meal_type as MealType,
        timeRange: String(r.time_range),
        menu: String(r.menu),
      };
    }
    const store = await loadLocalStore();
    const existing = store.meals.find(
      (m) => m.period === input.period && m.mealType === input.mealType,
    );
    if (existing) {
      existing.timeRange = input.timeRange;
      existing.menu = input.menu;
      await persistLocalStore(store);
      return existing;
    }
    const created: MealEntry = { id: store.nextIds.meals++, ...input };
    store.meals.push(created);
    await persistLocalStore(store);
    return created;
  },

  // --- Bell Schedule ---
  async getBellSchedule(): Promise<BellSlot[]> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query('SELECT * FROM bell_schedule ORDER BY slot_order ASC, start_time ASC');
      return res.rows.map((r) => ({
        id: Number(r.id),
        slotOrder: Number(r.slot_order),
        title: String(r.title),
        slotType: r.slot_type,
        startTime: String(r.start_time),
        endTime: String(r.end_time),
        durationMinutes: Number(r.duration_minutes),
      }));
    }
    const store = await loadLocalStore();
    return [...store.bellSchedule].sort((a, b) => a.slotOrder - b.slotOrder);
  },

  async createBellSlot(input: Omit<BellSlot, 'id'>): Promise<BellSlot> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query(
        `INSERT INTO bell_schedule (slot_order, title, slot_type, start_time, end_time, duration_minutes)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [input.slotOrder, input.title, input.slotType, input.startTime, input.endTime, input.durationMinutes],
      );
      const r = res.rows[0];
      return {
        id: Number(r.id),
        slotOrder: Number(r.slot_order),
        title: String(r.title),
        slotType: r.slot_type,
        startTime: String(r.start_time),
        endTime: String(r.end_time),
        durationMinutes: Number(r.duration_minutes),
      };
    }
    const store = await loadLocalStore();
    const created: BellSlot = { id: store.nextIds.bells++, ...input };
    store.bellSchedule.push(created);
    await persistLocalStore(store);
    return created;
  },

  async updateBellSlot(id: number, patch: Partial<Omit<BellSlot, 'id'>>): Promise<BellSlot> {
    await initDatabase();
    if (pgPool) {
      const curRes = await pgPool.query('SELECT * FROM bell_schedule WHERE id = $1', [id]);
      if ((curRes.rowCount || 0) === 0) throw new Error('Слот звонков не найден');
      const cur = curRes.rows[0];
      const res = await pgPool.query(
        `UPDATE bell_schedule
         SET slot_order = $2, title = $3, slot_type = $4, start_time = $5, end_time = $6, duration_minutes = $7
         WHERE id = $1 RETURNING *`,
        [
          id,
          patch.slotOrder ?? cur.slot_order,
          patch.title ?? cur.title,
          patch.slotType ?? cur.slot_type,
          patch.startTime ?? cur.start_time,
          patch.endTime ?? cur.end_time,
          patch.durationMinutes ?? cur.duration_minutes,
        ],
      );
      const r = res.rows[0];
      return {
        id: Number(r.id),
        slotOrder: Number(r.slot_order),
        title: String(r.title),
        slotType: r.slot_type,
        startTime: String(r.start_time),
        endTime: String(r.end_time),
        durationMinutes: Number(r.duration_minutes),
      };
    }
    const store = await loadLocalStore();
    const item = store.bellSchedule.find((b) => b.id === id);
    if (!item) throw new Error('Слот звонков не найден');
    Object.assign(item, patch);
    await persistLocalStore(store);
    return item;
  },

  async deleteBellSlot(id: number): Promise<void> {
    await initDatabase();
    if (pgPool) {
      await pgPool.query('DELETE FROM bell_schedule WHERE id = $1', [id]);
      return;
    }
    const store = await loadLocalStore();
    store.bellSchedule = store.bellSchedule.filter((b) => b.id !== id);
    await persistLocalStore(store);
  },

  // --- Teachers ---
  async getTeachers(): Promise<Teacher[]> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query('SELECT * FROM teachers ORDER BY last_name ASC, first_name ASC');
      return res.rows.map((r) => ({
        id: Number(r.id),
        firstName: String(r.first_name),
        lastName: String(r.last_name),
        subject: String(r.subject),
        classesTaught: String(r.classes_taught),
        photoUrl: String(r.photo_url || ''),
        bio: String(r.bio || ''),
      }));
    }
    const store = await loadLocalStore();
    return [...store.teachers].sort((a, b) => a.lastName.localeCompare(b.lastName));
  },

  async createTeacher(input: Omit<Teacher, 'id'>): Promise<Teacher> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query(
        `INSERT INTO teachers (first_name, last_name, subject, classes_taught, photo_url, bio)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [input.firstName, input.lastName, input.subject, input.classesTaught, input.photoUrl || '', input.bio || ''],
      );
      const r = res.rows[0];
      return {
        id: Number(r.id),
        firstName: String(r.first_name),
        lastName: String(r.last_name),
        subject: String(r.subject),
        classesTaught: String(r.classes_taught),
        photoUrl: String(r.photo_url || ''),
        bio: String(r.bio || ''),
      };
    }
    const store = await loadLocalStore();
    const created: Teacher = { id: store.nextIds.teachers++, ...input };
    store.teachers.push(created);
    await persistLocalStore(store);
    return created;
  },

  async updateTeacher(id: number, patch: Partial<Omit<Teacher, 'id'>>): Promise<Teacher> {
    await initDatabase();
    if (pgPool) {
      const curRes = await pgPool.query('SELECT * FROM teachers WHERE id = $1', [id]);
      if ((curRes.rowCount || 0) === 0) throw new Error('Учитель не найден');
      const cur = curRes.rows[0];
      const res = await pgPool.query(
        `UPDATE teachers
         SET first_name = $2, last_name = $3, subject = $4, classes_taught = $5, photo_url = $6, bio = $7
         WHERE id = $1 RETURNING *`,
        [
          id,
          patch.firstName ?? cur.first_name,
          patch.lastName ?? cur.last_name,
          patch.subject ?? cur.subject,
          patch.classesTaught ?? cur.classes_taught,
          patch.photoUrl ?? cur.photo_url,
          patch.bio ?? cur.bio,
        ],
      );
      const r = res.rows[0];
      return {
        id: Number(r.id),
        firstName: String(r.first_name),
        lastName: String(r.last_name),
        subject: String(r.subject),
        classesTaught: String(r.classes_taught),
        photoUrl: String(r.photo_url || ''),
        bio: String(r.bio || ''),
      };
    }
    const store = await loadLocalStore();
    const item = store.teachers.find((t) => t.id === id);
    if (!item) throw new Error('Учитель не найден');
    Object.assign(item, patch);
    await persistLocalStore(store);
    return item;
  },

  async deleteTeacher(id: number): Promise<void> {
    await initDatabase();
    if (pgPool) {
      await pgPool.query('DELETE FROM teachers WHERE id = $1', [id]);
      return;
    }
    const store = await loadLocalStore();
    store.teachers = store.teachers.filter((t) => t.id !== id);
    await persistLocalStore(store);
  },

  // --- Students (strictly firstName, lastName, classId) ---
  async getStudents(classId?: number): Promise<Student[]> {
    await initDatabase();
    if (pgPool) {
      const res = classId !== undefined
        ? await pgPool.query(
            `SELECT s.id, s.first_name, s.last_name, s.class_id, c.name AS class_name
             FROM students s JOIN classes c ON c.id = s.class_id
             WHERE s.class_id = $1
             ORDER BY s.last_name ASC, s.first_name ASC`,
            [classId],
          )
        : await pgPool.query(
            `SELECT s.id, s.first_name, s.last_name, s.class_id, c.name AS class_name
             FROM students s JOIN classes c ON c.id = s.class_id
             ORDER BY c.grade ASC, c.section ASC, s.last_name ASC, s.first_name ASC`,
          );
      return res.rows.map((r) => ({
        id: Number(r.id),
        firstName: String(r.first_name),
        lastName: String(r.last_name),
        classId: Number(r.class_id),
        className: String(r.class_name),
      }));
    }
    const store = await loadLocalStore();
    const classMap = new Map(store.classes.map((c) => [c.id, c.name]));
    return store.students
      .filter((s) => classId === undefined || s.classId === classId)
      .map((s) => ({ ...s, className: classMap.get(s.classId) || '' }))
      .sort((a, b) => a.lastName.localeCompare(b.lastName));
  },

  async createStudent(input: Omit<Student, 'id' | 'className'>): Promise<Student> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query(
        'INSERT INTO students (first_name, last_name, class_id) VALUES ($1, $2, $3) RETURNING *',
        [input.firstName, input.lastName, input.classId],
      );
      const r = res.rows[0];
      return {
        id: Number(r.id),
        firstName: String(r.first_name),
        lastName: String(r.last_name),
        classId: Number(r.class_id),
      };
    }
    const store = await loadLocalStore();
    const created: Student = { id: store.nextIds.students++, ...input };
    store.students.push(created);
    await persistLocalStore(store);
    return created;
  },

  async updateStudent(id: number, patch: Partial<Omit<Student, 'id' | 'className'>>): Promise<Student> {
    await initDatabase();
    if (pgPool) {
      const curRes = await pgPool.query('SELECT * FROM students WHERE id = $1', [id]);
      if ((curRes.rowCount || 0) === 0) throw new Error('Ученик не найден');
      const cur = curRes.rows[0];
      const res = await pgPool.query(
        'UPDATE students SET first_name = $2, last_name = $3, class_id = $4 WHERE id = $1 RETURNING *',
        [id, patch.firstName ?? cur.first_name, patch.lastName ?? cur.last_name, patch.classId ?? cur.class_id],
      );
      const r = res.rows[0];
      return {
        id: Number(r.id),
        firstName: String(r.first_name),
        lastName: String(r.last_name),
        classId: Number(r.class_id),
      };
    }
    const store = await loadLocalStore();
    const item = store.students.find((s) => s.id === id);
    if (!item) throw new Error('Ученик не найден');
    Object.assign(item, patch);
    await persistLocalStore(store);
    return item;
  },

  async deleteStudent(id: number): Promise<void> {
    await initDatabase();
    if (pgPool) {
      await pgPool.query('DELETE FROM students WHERE id = $1', [id]);
      return;
    }
    const store = await loadLocalStore();
    store.students = store.students.filter((s) => s.id !== id);
    await persistLocalStore(store);
  },

  // --- Announcements ---
  async getAnnouncements(filters?: { audience?: AnnouncementAudience; classId?: number | null }): Promise<Announcement[]> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query(`
        SELECT a.*, c.name AS target_class_name
        FROM announcements a
        LEFT JOIN classes c ON c.id = a.target_class_id
        ORDER BY a.created_at DESC, a.id DESC
      `);
      const list: Announcement[] = res.rows.map((r) => ({
        id: Number(r.id),
        title: String(r.title),
        body: String(r.body),
        audience: r.audience as AnnouncementAudience,
        targetClassId: r.target_class_id !== null ? Number(r.target_class_id) : null,
        targetClassName: r.target_class_name ? String(r.target_class_name) : null,
        authorName: String(r.author_name),
        sentCount: Number(r.sent_count),
        createdAt: new Date(String(r.created_at)).toISOString(),
      }));
      if (!filters) return list;
      return list.filter((a) => {
        if (filters.audience && a.audience !== filters.audience) return false;
        if (filters.classId !== undefined && a.targetClassId !== filters.classId) return false;
        return true;
      });
    }
    const store = await loadLocalStore();
    const classMap = new Map(store.classes.map((c) => [c.id, c.name]));
    return store.announcements
      .map((a) => ({
        ...a,
        targetClassName: a.targetClassId ? classMap.get(a.targetClassId) || null : null,
      }))
      .filter((a) => {
        if (!filters) return true;
        if (filters.audience && a.audience !== filters.audience) return false;
        if (filters.classId !== undefined && a.targetClassId !== filters.classId) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
  },

  async createAnnouncement(input: Omit<Announcement, 'id' | 'createdAt' | 'targetClassName'>): Promise<Announcement> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query(
        `INSERT INTO announcements (title, body, audience, target_class_id, author_name, sent_count)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [
          input.title,
          input.body,
          input.audience,
          input.targetClassId ?? null,
          input.authorName,
          input.sentCount,
        ],
      );
      const r = res.rows[0];
      return {
        id: Number(r.id),
        title: String(r.title),
        body: String(r.body),
        audience: r.audience as AnnouncementAudience,
        targetClassId: r.target_class_id !== null ? Number(r.target_class_id) : null,
        authorName: String(r.author_name),
        sentCount: Number(r.sent_count),
        createdAt: new Date(String(r.created_at)).toISOString(),
      };
    }
    const store = await loadLocalStore();
    const created: Announcement = {
      ...input,
      id: store.nextIds.announcements++,
      createdAt: new Date().toISOString(),
    };
    store.announcements.unshift(created);
    await persistLocalStore(store);
    return created;
  },

  async deleteAnnouncement(id: number): Promise<void> {
    await initDatabase();
    if (pgPool) {
      await pgPool.query('DELETE FROM announcements WHERE id = $1', [id]);
      return;
    }
    const store = await loadLocalStore();
    store.announcements = store.announcements.filter((a) => a.id !== id);
    await persistLocalStore(store);
  },

  // --- School Info & Admin Credentials ---
  async getSchoolInfo(): Promise<SchoolInfo> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query<{ value: string }>(
        "SELECT value FROM school_settings WHERE key = 'school_info'",
      );
      if (res.rows[0]?.value) {
        return JSON.parse(res.rows[0].value) as SchoolInfo;
      }
      return { ...DEFAULT_SCHOOL_INFO };
    }
    const store = await loadLocalStore();
    return store.schoolInfo;
  },

  async updateSchoolInfo(info: SchoolInfo): Promise<SchoolInfo> {
    await initDatabase();
    if (pgPool) {
      await pgPool.query(
        `INSERT INTO school_settings (key, value) VALUES ('school_info', $1)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [JSON.stringify(info)],
      );
      return info;
    }
    const store = await loadLocalStore();
    store.schoolInfo = info;
    await persistLocalStore(store);
    return info;
  },

  async getAdminCredential(): Promise<AdminCredential | null> {
    await initDatabase();
    if (pgPool) {
      const res = await pgPool.query<{ value: string }>(
        "SELECT value FROM school_settings WHERE key = 'admin_credential'",
      );
      if (res.rows[0]?.value) {
        return JSON.parse(res.rows[0].value) as AdminCredential;
      }
      return null;
    }
    const store = await loadLocalStore();
    return store.adminCredential;
  },

  async saveAdminCredential(cred: AdminCredential): Promise<void> {
    await initDatabase();
    if (pgPool) {
      await pgPool.query(
        `INSERT INTO school_settings (key, value) VALUES ('admin_credential', $1)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [JSON.stringify(cred)],
      );
      return;
    }
    const store = await loadLocalStore();
    store.adminCredential = cred;
    await persistLocalStore(store);
  },
};
