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
export type AnnouncementCategory = 'news' | 'schedule' | 'event' | 'meeting' | 'urgent';

export interface SchoolClass {
  id: string;
  name: string;
  grade: number;
  section: string;
  homeroomTeacher: string;
}

export interface ScheduleEntry {
  id: string;
  classId: string;
  className: string;
  weekday: Weekday;
  lessonNumber: number;
  startTime: string;
  endTime: string;
  subject: string;
  room: string;
  teacherName: string;
}

export interface MealEntry {
  id: string;
  period: MealPeriod;
  mealType: MealType;
  timeRange: string;
  menu: string;
  photoUrl: string;
}

export interface BellSlot {
  id: string;
  slotOrder: number;
  title: string;
  slotType: BellSlotType;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface Teacher {
  id: string;
  firstName: string;
  lastName: string;
  subject: string;
  classesTaught: string;
  photoUrl: string;
  bio: string;
  teacherEmail: string;
}

export interface Student {
  id: string;
  firstName: string;
  lastName: string;
  classId: string;
  className: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  targetClassId: string;
  targetClassName: string;
  authorName: string;
  publishedDate: string;
  createdAt: string;
}

export interface SchoolEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  description: string;
  audience: string;
}

export interface SchoolInfo {
  name: string;
  tagline: string;
  welcomeText: string;
  address: string;
  phone: string;
  email: string;
  workingHours: string;
  description: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  classId: string;
  className: string;
  taughtClasses: string;
  studentAccessApproved: boolean;
  accessRequested: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClassChangeRequest {
  id: string;
  uid: string;
  userName: string;
  currentClassId: string;
  currentClassName: string;
  requestedClassId: string;
  requestedClassName: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface InlineButton {
  text: string;
  callback_data: string;
}

export interface BotUserSession {
  telegramId: string;
  username: string;
  fullName: string;
  role: UserRole;
  classId: string | null;
  className: string | null;
  studentAccessApproved: boolean;
}

export interface WebhookStatus {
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
