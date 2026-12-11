import { Router } from 'express';
import { broadcastAnnouncement } from '../bot/handlers/announcements.ts';
import { telegramApi } from '../bot/telegramApi.ts';
import { getLastWebhookRegistration, registerWebhookOnStartup } from '../bot/webhook.ts';
import { config, isHttpsUrl, isSafeHttpUrl } from '../config/config.ts';
import { db, getStorageMode } from '../database/db.ts';
import { WEEKDAYS } from '../database/seed.ts';
import {
  getAuthConfigurationStatus,
  hashPassword,
  requireAdminAuth,
  signAdminToken,
  verifyAdminCredentials,
  verifyAdminToken,
  type AdminRequest,
} from '../middleware/adminAuth.ts';
import type {
  AnnouncementAudience,
  BellSlotType,
  MealPeriod,
  MealType,
  UserRole,
  Weekday,
} from '../types/school.ts';

export function createAuthRouter(): Router {
  const router = Router();

  router.get('/status', async (req, res) => {
    try {
      const cfg = await getAuthConfigurationStatus();
      const header = req.headers.authorization;
      let authenticated = false;
      let currentUser: string | null = null;
      if (header && header.startsWith('Bearer ')) {
        const payload = verifyAdminToken(header.slice('Bearer '.length).trim());
        if (payload) {
          authenticated = true;
          currentUser = payload.username;
        }
      }
      res.json({
        ...cfg,
        authenticated,
        currentUser,
      });
    } catch (error) {
      console.error('Auth status error:', error);
      res.status(500).json({ error: 'Не удалось проверить статус авторизации' });
    }
  });

  router.post('/setup', async (req, res) => {
    try {
      const status = await getAuthConfigurationStatus();
      if (status.configured) {
        res.status(409).json({
          error: 'Учётная запись администратора уже настроена',
        });
        return;
      }

      const username = String(req.body?.username || 'admin').trim();
      const password = String(req.body?.password || '');

      if (username.length < 3 || username.length > 40) {
        res.status(400).json({ error: 'Логин должен содержать от 3 до 40 символов' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Пароль должен содержать минимум 6 символов' });
        return;
      }

      await db.saveAdminCredential({
        username,
        passwordHash: hashPassword(password),
      });

      const token = signAdminToken(username);
      res.status(201).json({ token, username });
    } catch (error) {
      console.error('Admin setup error:', error);
      res.status(500).json({ error: 'Не удалось сохранить учётные данные' });
    }
  });

  router.post('/login', async (req, res) => {
    try {
      const username = String(req.body?.username || '').trim();
      const password = String(req.body?.password || '');
      const status = await getAuthConfigurationStatus();

      if (!status.configured) {
        res.status(400).json({ error: 'Сначала задайте пароль администратора' });
        return;
      }

      const valid = await verifyAdminCredentials(username, password);
      if (!valid) {
        res.status(401).json({ error: 'Неверный логин или пароль' });
        return;
      }

      const token = signAdminToken(username);
      res.json({ token, username });
    } catch (error) {
      console.error('Admin login error:', error);
      res.status(500).json({ error: 'Ошибка входа в панель администратора' });
    }
  });

  return router;
}

export function createAdminRouter(): Router {
  const router = Router();
  router.use(requireAdminAuth);

  router.get('/dashboard', async (_req: AdminRequest, res) => {
    try {
      const [summary, schoolInfo, processedUpdatesCount] = await Promise.all([
        db.getDashboardSummary(),
        db.getSchoolInfo(),
        db.getProcessedUpdatesCount(),
      ]);

      res.json({
        summary,
        schoolInfo,
        webhookStatus: {
          mode: getStorageMode(),
          botConfigured: Boolean(config.botToken),
          webhookUrl: config.webhookUrl,
          webhookHttpsValid: isHttpsUrl(config.webhookUrl),
          secretConfigured: Boolean(config.webhookSecret),
          lastWebhookRegistration: getLastWebhookRegistration(),
          processedUpdatesCount,
        },
      });
    } catch (error) {
      console.error('Dashboard fetch error:', error);
      res.status(500).json({ error: 'Не удалось загрузить сводку панели' });
    }
  });

  // Classes
  router.get('/classes', async (_req, res) => {
    try {
      res.json({ classes: await db.getClasses() });
    } catch (error) {
      console.error('Classes GET error:', error);
      res.status(500).json({ error: 'Ошибка загрузки классов' });
    }
  });

  router.post('/classes', async (req, res) => {
    try {
      const grade = Number(req.body?.grade);
      const section = String(req.body?.section || '').trim().toUpperCase();
      const homeroomTeacher = String(req.body?.homeroomTeacher || '').trim();
      const name = String(req.body?.name || `${grade}-${section}`).trim();

      if (!Number.isInteger(grade) || grade < 1 || grade > 11 || !section) {
        res.status(400).json({ error: 'Укажите параллель (1–11) и букву класса' });
        return;
      }

      const created = await db.createClass({ name, grade, section, homeroomTeacher });
      res.status(201).json({ classItem: created });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Не удалось создать класс',
      });
    }
  });

  router.delete('/classes/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Некорректный ID класса' });
        return;
      }
      await db.deleteClass(id);
      res.json({ ok: true });
    } catch (error) {
      console.error('Class DELETE error:', error);
      res.status(500).json({ error: 'Не удалось удалить класс' });
    }
  });

  // Schedules
  router.get('/schedules', async (req, res) => {
    try {
      const classId = req.query.classId ? Number(req.query.classId) : undefined;
      const weekday = req.query.weekday ? (String(req.query.weekday) as Weekday) : undefined;
      res.json({ schedules: await db.getSchedules(classId, weekday) });
    } catch (error) {
      console.error('Schedules GET error:', error);
      res.status(500).json({ error: 'Ошибка загрузки расписания' });
    }
  });

  router.post('/schedules', async (req, res) => {
    try {
      const classId = Number(req.body?.classId);
      const weekday = String(req.body?.weekday || '') as Weekday;
      const lessonNumber = Number(req.body?.lessonNumber || 1);
      const startTime = String(req.body?.startTime || '').trim();
      const endTime = String(req.body?.endTime || '').trim();
      const subject = String(req.body?.subject || '').trim();
      const room = String(req.body?.room || '').trim();
      const teacherName = String(req.body?.teacherName || '').trim();

      if (!Number.isInteger(classId) || !WEEKDAYS.includes(weekday) || !startTime || !endTime || !subject) {
        res.status(400).json({ error: 'Заполните класс, день недели, время и предмет' });
        return;
      }

      const created = await db.createScheduleEntry({
        classId,
        weekday,
        lessonNumber,
        startTime,
        endTime,
        subject,
        room,
        teacherName,
      });
      res.status(201).json({ schedule: created });
    } catch (error) {
      console.error('Schedule POST error:', error);
      res.status(500).json({ error: 'Не удалось добавить урок' });
    }
  });

  router.put('/schedules/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const updated = await db.updateScheduleEntry(id, {
        classId: req.body?.classId !== undefined ? Number(req.body.classId) : undefined,
        weekday: req.body?.weekday,
        lessonNumber: req.body?.lessonNumber !== undefined ? Number(req.body.lessonNumber) : undefined,
        startTime: req.body?.startTime,
        endTime: req.body?.endTime,
        subject: req.body?.subject,
        room: req.body?.room,
        teacherName: req.body?.teacherName,
      });
      res.json({ schedule: updated });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Не удалось обновить урок',
      });
    }
  });

  router.delete('/schedules/:id', async (req, res) => {
    try {
      await db.deleteScheduleEntry(Number(req.params.id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Schedule DELETE error:', error);
      res.status(500).json({ error: 'Не удалось удалить урок' });
    }
  });

  // Meals
  router.get('/meals', async (_req, res) => {
    try {
      res.json({ meals: await db.getMeals() });
    } catch (error) {
      console.error('Meals GET error:', error);
      res.status(500).json({ error: 'Ошибка загрузки меню питания' });
    }
  });

  router.put('/meals', async (req, res) => {
    try {
      const period = String(req.body?.period || '') as MealPeriod;
      const mealType = String(req.body?.mealType || '') as MealType;
      const timeRange = String(req.body?.timeRange || '').trim();
      const menu = String(req.body?.menu || '').trim();

      if (
        !['today', 'tomorrow'].includes(period) ||
        !['breakfast', 'lunch', 'snack'].includes(mealType) ||
        !timeRange ||
        !menu
      ) {
        res.status(400).json({ error: 'Укажите период, приём пищи, время и состав меню' });
        return;
      }

      const updated = await db.upsertMeal({ period, mealType, timeRange, menu });
      res.json({ meal: updated });
    } catch (error) {
      console.error('Meals PUT error:', error);
      res.status(500).json({ error: 'Не удалось обновить меню' });
    }
  });

  // Bell Schedule
  router.get('/bells', async (_req, res) => {
    try {
      res.json({ bells: await db.getBellSchedule() });
    } catch (error) {
      console.error('Bells GET error:', error);
      res.status(500).json({ error: 'Ошибка загрузки времени звонков' });
    }
  });

  router.post('/bells', async (req, res) => {
    try {
      const slotOrder = Number(req.body?.slotOrder || 1);
      const title = String(req.body?.title || '').trim();
      const slotType = String(req.body?.slotType || 'lesson') as BellSlotType;
      const startTime = String(req.body?.startTime || '').trim();
      const endTime = String(req.body?.endTime || '').trim();
      const durationMinutes = Number(req.body?.durationMinutes || 45);

      if (!title || !startTime || !endTime) {
        res.status(400).json({ error: 'Заполните название и время начала/окончания' });
        return;
      }

      const created = await db.createBellSlot({
        slotOrder,
        title,
        slotType,
        startTime,
        endTime,
        durationMinutes,
      });
      res.status(201).json({ bell: created });
    } catch (error) {
      console.error('Bells POST error:', error);
      res.status(500).json({ error: 'Не удалось добавить слот' });
    }
  });

  router.put('/bells/:id', async (req, res) => {
    try {
      const updated = await db.updateBellSlot(Number(req.params.id), {
        slotOrder: req.body?.slotOrder !== undefined ? Number(req.body.slotOrder) : undefined,
        title: req.body?.title,
        slotType: req.body?.slotType,
        startTime: req.body?.startTime,
        endTime: req.body?.endTime,
        durationMinutes:
          req.body?.durationMinutes !== undefined ? Number(req.body.durationMinutes) : undefined,
      });
      res.json({ bell: updated });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Не удалось обновить слот',
      });
    }
  });

  router.delete('/bells/:id', async (req, res) => {
    try {
      await db.deleteBellSlot(Number(req.params.id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Bells DELETE error:', error);
      res.status(500).json({ error: 'Не удалось удалить слот' });
    }
  });

  // Teachers
  router.get('/teachers', async (_req, res) => {
    try {
      res.json({ teachers: await db.getTeachers() });
    } catch (error) {
      console.error('Teachers GET error:', error);
      res.status(500).json({ error: 'Ошибка загрузки учителей' });
    }
  });

  router.post('/teachers', async (req, res) => {
    try {
      const firstName = String(req.body?.firstName || '').trim();
      const lastName = String(req.body?.lastName || '').trim();
      const subject = String(req.body?.subject || '').trim();
      const classesTaught = String(req.body?.classesTaught || '').trim();
      const photoUrl = String(req.body?.photoUrl || '').trim();
      const bio = String(req.body?.bio || '').trim();

      if (!firstName || !lastName || !subject) {
        res.status(400).json({ error: 'Укажите имя, фамилию и предмет учителя' });
        return;
      }
      if (photoUrl && !isSafeHttpUrl(photoUrl)) {
        res.status(400).json({ error: 'Некорректная ссылка на фотографию (разрешены http/https)' });
        return;
      }

      const created = await db.createTeacher({
        firstName,
        lastName,
        subject,
        classesTaught,
        photoUrl,
        bio,
      });
      res.status(201).json({ teacher: created });
    } catch (error) {
      console.error('Teachers POST error:', error);
      res.status(500).json({ error: 'Не удалось добавить учителя' });
    }
  });

  router.put('/teachers/:id', async (req, res) => {
    try {
      const photoUrl = req.body?.photoUrl !== undefined ? String(req.body.photoUrl).trim() : undefined;
      if (photoUrl && !isSafeHttpUrl(photoUrl)) {
        res.status(400).json({ error: 'Некорректная ссылка на фотографию' });
        return;
      }

      const updated = await db.updateTeacher(Number(req.params.id), {
        firstName: req.body?.firstName,
        lastName: req.body?.lastName,
        subject: req.body?.subject,
        classesTaught: req.body?.classesTaught,
        photoUrl,
        bio: req.body?.bio,
      });
      res.json({ teacher: updated });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Не удалось обновить данные учителя',
      });
    }
  });

  router.delete('/teachers/:id', async (req, res) => {
    try {
      await db.deleteTeacher(Number(req.params.id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Teachers DELETE error:', error);
      res.status(500).json({ error: 'Не удалось удалить учителя' });
    }
  });

  // Students
  router.get('/students', async (req, res) => {
    try {
      const classId = req.query.classId ? Number(req.query.classId) : undefined;
      res.json({ students: await db.getStudents(classId) });
    } catch (error) {
      console.error('Students GET error:', error);
      res.status(500).json({ error: 'Ошибка загрузки учеников' });
    }
  });

  router.post('/students', async (req, res) => {
    try {
      const firstName = String(req.body?.firstName || '').trim();
      const lastName = String(req.body?.lastName || '').trim();
      const classId = Number(req.body?.classId);

      if (!firstName || !lastName || !Number.isInteger(classId)) {
        res.status(400).json({ error: 'Укажите имя, фамилию и класс ученика' });
        return;
      }

      const created = await db.createStudent({ firstName, lastName, classId });
      res.status(201).json({ student: created });
    } catch (error) {
      console.error('Students POST error:', error);
      res.status(500).json({ error: 'Не удалось добавить ученика' });
    }
  });

  router.put('/students/:id', async (req, res) => {
    try {
      const updated = await db.updateStudent(Number(req.params.id), {
        firstName: req.body?.firstName,
        lastName: req.body?.lastName,
        classId: req.body?.classId !== undefined ? Number(req.body.classId) : undefined,
      });
      res.json({ student: updated });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Не удалось обновить данные ученика',
      });
    }
  });

  router.delete('/students/:id', async (req, res) => {
    try {
      await db.deleteStudent(Number(req.params.id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Students DELETE error:', error);
      res.status(500).json({ error: 'Не удалось удалить ученика' });
    }
  });

  // Announcements & Broadcast
  router.get('/announcements', async (_req, res) => {
    try {
      res.json({ announcements: await db.getAnnouncements() });
    } catch (error) {
      console.error('Announcements GET error:', error);
      res.status(500).json({ error: 'Ошибка загрузки объявлений' });
    }
  });

  router.post('/announcements', async (req, res) => {
    try {
      const title = String(req.body?.title || '').trim();
      const body = String(req.body?.body || '').trim();
      const audience = String(req.body?.audience || 'all') as AnnouncementAudience;
      const targetClassId =
        audience === 'class' && req.body?.targetClassId
          ? Number(req.body.targetClassId)
          : null;
      const authorName = String(req.body?.authorName || 'Администрация TDS').trim();
      const sendNotification = Boolean(req.body?.sendNotification ?? true);

      if (!title || !body || !['all', 'class', 'teachers'].includes(audience)) {
        res.status(400).json({ error: 'Укажите заголовок, текст и аудиторию объявления' });
        return;
      }
      if (audience === 'class' && !targetClassId) {
        res.status(400).json({ error: 'Выберите класс для целевого объявления' });
        return;
      }

      const targetClass = targetClassId ? await db.getClassById(targetClassId) : null;
      const tempAnnouncement = {
        id: 0,
        title,
        body,
        audience,
        targetClassId,
        authorName,
        sentCount: 0,
        createdAt: new Date().toISOString(),
      };

      const sentCount = sendNotification
        ? await broadcastAnnouncement(tempAnnouncement, targetClass?.name)
        : 0;

      const created = await db.createAnnouncement({
        title,
        body,
        audience,
        targetClassId,
        authorName,
        sentCount,
      });
      res.status(201).json({ announcement: created, sentCount });
    } catch (error) {
      console.error('Announcements POST error:', error);
      res.status(500).json({ error: 'Не удалось опубликовать объявление' });
    }
  });

  router.delete('/announcements/:id', async (req, res) => {
    try {
      await db.deleteAnnouncement(Number(req.params.id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Announcements DELETE error:', error);
      res.status(500).json({ error: 'Не удалось удалить объявление' });
    }
  });

  // Users & Roles
  router.get('/users', async (_req, res) => {
    try {
      res.json({ users: await db.getUsers() });
    } catch (error) {
      console.error('Users GET error:', error);
      res.status(500).json({ error: 'Ошибка загрузки пользователей' });
    }
  });

  router.patch('/users/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const role = req.body?.role as UserRole | undefined;
      if (role && !['student', 'teacher', 'admin'].includes(role)) {
        res.status(400).json({ error: 'Недопустимая роль пользователя' });
        return;
      }

      const updated = await db.updateUser(id, {
        role,
        classId:
          req.body?.classId === null
            ? null
            : req.body?.classId !== undefined
              ? Number(req.body.classId)
              : undefined,
        studentAccessApproved:
          req.body?.studentAccessApproved !== undefined
            ? Boolean(req.body.studentAccessApproved)
            : undefined,
        accessRequested:
          req.body?.accessRequested !== undefined
            ? Boolean(req.body.accessRequested)
            : undefined,
      });
      res.json({ user: updated });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Не удалось обновить пользователя',
      });
    }
  });

  // School Info & Webhook controls
  router.put('/school-info', async (req, res) => {
    try {
      const info = {
        name: String(req.body?.name || '').trim(),
        tagline: String(req.body?.tagline || '').trim(),
        address: String(req.body?.address || '').trim(),
        phone: String(req.body?.phone || '').trim(),
        email: String(req.body?.email || '').trim(),
        workingHours: String(req.body?.workingHours || '').trim(),
        description: String(req.body?.description || '').trim(),
      };
      if (!info.name) {
        res.status(400).json({ error: 'Название школы обязательно' });
        return;
      }
      res.json({ schoolInfo: await db.updateSchoolInfo(info) });
    } catch (error) {
      console.error('School info PUT error:', error);
      res.status(500).json({ error: 'Не удалось обновить информацию о школе' });
    }
  });

  router.post('/webhook/register', async (_req, res) => {
    try {
      const reg = await registerWebhookOnStartup();
      const telegramInfo = config.botToken ? await telegramApi.getWebhookInfo() : null;
      res.json({ registration: reg, telegramInfo });
    } catch (error) {
      console.error('Webhook register error:', error);
      res.status(500).json({ error: 'Ошибка проверки Webhook' });
    }
  });

  return router;
}
