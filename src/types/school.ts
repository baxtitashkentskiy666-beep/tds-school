export type UserRole = 'student' | 'teacher' | 'admin';

export type Weekday =
  | 'Понедельник'
  | 'Вторник'
  | 'Среда'
  | 'Четверг'
  | 'Пятница'
  | 'Суббота';

export type MealPeriod = 'today' | 'tomorrow';
export type MealType = 'breakfast' | 'lunch' | 'snack';
export type BellSlotType = 'lesson' | 'break' | 'big_break' | 'lunch';
export type AnnouncementAudience = 'all' | 'class' | 'teachers';

export interface SchoolClass {
  id: number;
  name: string;
  grade: number;
  section: string;
  homeroomTeacher: string;
}

export interface BotUser {
  id: number;
  telegramId: string;
  username: string;
  fullName: string;
  role: UserRole;
  classId: number | null;
  className?: string | null;
  studentAccessApproved: boolean;
  accessRequested: boolean;
  lastActiveAt: string;
  createdAt: string;
}

export interface ScheduleEntry {
  id: number;
  classId: number;
  className?: string;
  weekday: Weekday;
  lessonNumber: number;
  startTime: string;
  endTime: string;
  subject: string;
  room: string;
  teacherName: string;
}

export interface MealEntry {
  id: number;
  period: MealPeriod;
  mealType: MealType;
  timeRange: string;
  menu: string;
}

export interface BellSlot {
  id: number;
  slotOrder: number;
  title: string;
  slotType: BellSlotType;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface Teacher {
  id: number;
  firstName: string;
  lastName: string;
  subject: string;
  classesTaught: string;
  photoUrl: string;
  bio: string;
}

export interface Student {
  id: number;
  firstName: string;
  lastName: string;
  classId: number;
  className?: string;
}

export interface Announcement {
  id: number;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  targetClassId: number | null;
  targetClassName?: string | null;
  authorName: string;
  sentCount: number;
  createdAt: string;
}

export interface SchoolInfo {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  workingHours: string;
  description: string;
}

export interface AdminCredential {
  username: string;
  passwordHash: string;
}

export interface WebhookStatus {
  mode: 'postgresql' | 'local';
  botConfigured: boolean;
  webhookUrl: string;
  webhookHttpsValid: boolean;
  secretConfigured: boolean;
  lastWebhookRegistration: {
    ok: boolean;
    message: string;
    checkedAt: string | null;
  };
  processedUpdatesCount: number;
}

export interface InlineButton {
  text: string;
  callback_data: string;
}

export interface SimulatorBotResponse {
  messages: Array<{
    id: string;
    text: string;
    photoUrl?: string;
    buttons?: InlineButton[][];
    timestamp: string;
  }>;
  user: BotUser;
}

export interface DashboardSummary {
  classesCount: number;
  studentsCount: number;
  teachersCount: number;
  announcementsCount: number;
  usersCount: number;
  pendingAccessRequestsCount: number;
  storageMode: 'postgresql' | 'local';
}
