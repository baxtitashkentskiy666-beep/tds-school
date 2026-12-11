import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_SCHOOL_INFO,
  SEED_ANNOUNCEMENTS,
  SEED_BELLS,
  SEED_EVENTS,
  SEED_MEALS,
  SEED_TEACHERS,
  buildSeedClasses,
  buildSeedSchedules,
  buildSeedStudents,
} from '../database/seed.ts';
import type {
  Announcement,
  BellSlot,
  ClassChangeRequest,
  MealEntry,
  ScheduleEntry,
  SchoolClass,
  SchoolEvent,
  SchoolInfo,
  Student,
  Teacher,
  UserProfile,
  UserRole,
} from '../types/school.ts';
import { OperationType, db, handleFirestoreError } from './firebase.ts';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val) {
    return val;
  }
  return new Date().toISOString();
}

export function createSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function isSafePhotoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface PublicSchoolData {
  classes: SchoolClass[];
  schedules: ScheduleEntry[];
  meals: MealEntry[];
  bells: BellSlot[];
  teachers: Teacher[];
  announcements: Announcement[];
  events: SchoolEvent[];
  schoolInfo: SchoolInfo;
  hasFirestoreSeed: boolean;
}

export async function fetchPublicSchoolData(): Promise<PublicSchoolData> {
  const defaultClasses = buildSeedClasses();

  const [
    classesSnap,
    schedulesSnap,
    mealsSnap,
    bellsSnap,
    teachersSnap,
    announcementsSnap,
    eventsSnap,
    schoolInfoSnap,
  ] = await Promise.all([
    getDocs(query(collection(db, 'classes'), limit(50))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'classes'),
    ),
    getDocs(query(collection(db, 'schedules'), limit(600))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'schedules'),
    ),
    getDocs(query(collection(db, 'meals'), limit(20))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'meals'),
    ),
    getDocs(query(collection(db, 'bellSlots'), limit(40))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'bellSlots'),
    ),
    getDocs(query(collection(db, 'teachers'), limit(100))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'teachers'),
    ),
    getDocs(
      query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(60)),
    ).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'announcements'),
    ),
    getDocs(query(collection(db, 'events'), limit(40))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'events'),
    ),
    getDocs(query(collection(db, 'schoolInfo'), limit(5))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'schoolInfo'),
    ),
  ]);

  const hasFirestoreSeed = !classesSnap.empty || !schoolInfoSnap.empty;

  const classes: SchoolClass[] = classesSnap.empty
    ? defaultClasses
    : classesSnap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SchoolClass, 'id'>),
        }))
        .sort((a, b) => a.grade - b.grade || a.section.localeCompare(b.section));

  const schedules: ScheduleEntry[] = schedulesSnap.empty
    ? buildSeedSchedules(defaultClasses)
    : schedulesSnap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ScheduleEntry, 'id'>),
        }))
        .sort((a, b) => a.lessonNumber - b.lessonNumber);

  const meals: MealEntry[] = mealsSnap.empty
    ? SEED_MEALS
    : mealsSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<MealEntry, 'id'>),
      }));

  const bells: BellSlot[] = bellsSnap.empty
    ? SEED_BELLS
    : bellsSnap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BellSlot, 'id'>),
        }))
        .sort((a, b) => a.slotOrder - b.slotOrder);

  const teachers: Teacher[] = teachersSnap.empty
    ? SEED_TEACHERS
    : teachersSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Teacher, 'id'>),
      }));

  const announcements: Announcement[] = announcementsSnap.empty
    ? SEED_ANNOUNCEMENTS
    : announcementsSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || ''),
          body: String(data.body || ''),
          category: data.category as Announcement['category'],
          targetClassId: String(data.targetClassId || ''),
          targetClassName: String(data.targetClassName || ''),
          authorName: String(data.authorName || ''),
          publishedDate: String(data.publishedDate || ''),
          createdAt: toIsoString(data.createdAt),
        };
      });

  const events: SchoolEvent[] = eventsSnap.empty
    ? SEED_EVENTS
    : eventsSnap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SchoolEvent, 'id'>),
        }))
        .sort((a, b) => a.date.localeCompare(b.date));

  const schoolInfo: SchoolInfo = schoolInfoSnap.empty
    ? DEFAULT_SCHOOL_INFO
    : (schoolInfoSnap.docs[0].data() as SchoolInfo);

  return {
    classes,
    schedules,
    meals,
    bells,
    teachers,
    announcements,
    events,
    schoolInfo,
    hasFirestoreSeed,
  };
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid || uid),
      displayName: String(data.displayName || ''),
      email: String(data.email || ''),
      role: (data.role as UserRole) || 'student',
      classId: String(data.classId || ''),
      className: String(data.className || ''),
      taughtClasses: String(data.taughtClasses || ''),
      studentAccessApproved: Boolean(data.studentAccessApproved),
      accessRequested: Boolean(data.accessRequested),
      createdAt: toIsoString(data.createdAt),
      updatedAt: toIsoString(data.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function checkIsAdminRecord(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function createInitialUserProfile(input: {
  uid: string;
  displayName: string;
  email: string;
  role: 'student' | 'teacher';
  classId?: string;
  className?: string;
  taughtClasses?: string;
}): Promise<UserProfile> {
  const path = `users/${input.uid}`;
  try {
    await setDoc(doc(db, 'users', input.uid), {
      uid: input.uid,
      displayName: input.displayName.trim().slice(0, 120) || 'Пользователь TDS',
      email: input.email.trim().slice(0, 160),
      role: input.role,
      classId: input.role === 'student' ? (input.classId || '').trim() : '',
      className: input.role === 'student' ? (input.className || '').trim() : '',
      taughtClasses: input.role === 'teacher' ? (input.taughtClasses || '').trim() : '',
      studentAccessApproved: false,
      accessRequested: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const created = await fetchUserProfile(input.uid);
    if (!created) throw new Error('Не удалось загрузить профиль пользователя');
    return created;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function elevateBootstrapAdmin(uid: string, email: string): Promise<void> {
  try {
    await setDoc(doc(db, 'admins', uid), {
      uid,
      email,
      grantedAt: serverTimestamp(),
    });
    const existing = await getDoc(doc(db, 'users', uid));
    if (existing.exists()) {
      await updateDoc(doc(db, 'users', uid), {
        role: 'admin',
        studentAccessApproved: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${uid}`);
  }
}

export async function setInitialStudentClass(
  uid: string,
  classId: string,
  className: string,
  displayName: string,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      classId,
      className,
      displayName: displayName.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateOwnProfileDetails(
  uid: string,
  displayName: string,
  taughtClasses: string,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: displayName.trim().slice(0, 120),
      taughtClasses: taughtClasses.trim().slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function requestStudentRosterAccess(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      accessRequested: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitClassChangeRequest(input: {
  uid: string;
  userName: string;
  currentClassId: string;
  currentClassName: string;
  requestedClassId: string;
  requestedClassName: string;
  reason: string;
}): Promise<void> {
  const id = createSafeDocId('req');
  const path = `classChangeRequests/${id}`;
  try {
    await setDoc(doc(db, 'classChangeRequests', id), {
      uid: input.uid,
      userName: input.userName.trim().slice(0, 120),
      currentClassId: input.currentClassId,
      currentClassName: input.currentClassName,
      requestedClassId: input.requestedClassId,
      requestedClassName: input.requestedClassName,
      reason: input.reason.trim().slice(0, 400),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchOwnClassChangeRequests(uid: string): Promise<ClassChangeRequest[]> {
  const path = 'classChangeRequests';
  try {
    const q = query(
      collection(db, path),
      where('uid', '==', uid),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: String(data.uid || ''),
          userName: String(data.userName || ''),
          currentClassId: String(data.currentClassId || ''),
          currentClassName: String(data.currentClassName || ''),
          requestedClassId: String(data.requestedClassId || ''),
          requestedClassName: String(data.requestedClassName || ''),
          reason: String(data.reason || ''),
          status: (data.status as ClassChangeRequest['status']) || 'pending',
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAuthorizedStudents(
  role: UserRole,
  classId?: string,
): Promise<Student[]> {
  const path = 'students';
  try {
    const q =
      role === 'student' && classId
        ? query(collection(db, path), where('classId', '==', classId), limit(120))
        : query(collection(db, path), limit(400));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Student, 'id'>),
      }))
      .sort((a, b) => a.className.localeCompare(b.className) || a.lastName.localeCompare(b.lastName));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAdminAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(300)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || ''),
        email: String(data.email || ''),
        role: (data.role as UserRole) || 'student',
        classId: String(data.classId || ''),
        className: String(data.className || ''),
        taughtClasses: String(data.taughtClasses || ''),
        studentAccessApproved: Boolean(data.studentAccessApproved),
        accessRequested: Boolean(data.accessRequested),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAdminClassChangeRequests(): Promise<ClassChangeRequest[]> {
  const path = 'classChangeRequests';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: String(data.uid || ''),
          userName: String(data.userName || ''),
          currentClassId: String(data.currentClassId || ''),
          currentClassName: String(data.currentClassName || ''),
          requestedClassId: String(data.requestedClassId || ''),
          requestedClassName: String(data.requestedClassName || ''),
          reason: String(data.reason || ''),
          status: (data.status as ClassChangeRequest['status']) || 'pending',
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// Admin write helpers
export async function adminUpsertClass(item: SchoolClass): Promise<void> {
  const id = item.id || item.name.replace(/[^a-zA-Z0-9_-]/g, '_');
  const path = `classes/${id}`;
  try {
    await setDoc(doc(db, 'classes', id), {
      name: item.name.trim(),
      grade: Number(item.grade),
      section: item.section.trim(),
      homeroomTeacher: item.homeroomTeacher.trim(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminDeleteDoc(collectionName: string, id: string): Promise<void> {
  const path = `${collectionName}/${id}`;
  try {
    await deleteDoc(doc(db, collectionName, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function adminUpsertSchedule(entry: ScheduleEntry): Promise<void> {
  const id = entry.id || createSafeDocId('sch');
  const path = `schedules/${id}`;
  try {
    await setDoc(doc(db, 'schedules', id), {
      classId: entry.classId,
      className: entry.className,
      weekday: entry.weekday,
      lessonNumber: Number(entry.lessonNumber),
      startTime: entry.startTime.trim(),
      endTime: entry.endTime.trim(),
      subject: entry.subject.trim(),
      room: entry.room.trim(),
      teacherName: entry.teacherName.trim(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminUpsertMeal(meal: MealEntry): Promise<void> {
  const id = meal.id || `${meal.period}_${meal.mealType}`;
  const path = `meals/${id}`;
  try {
    await setDoc(doc(db, 'meals', id), {
      period: meal.period,
      mealType: meal.mealType,
      timeRange: meal.timeRange.trim(),
      menu: meal.menu.trim(),
      photoUrl: isSafePhotoUrl(meal.photoUrl) ? meal.photoUrl.trim() : '',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminUpsertBellSlot(slot: BellSlot): Promise<void> {
  const id = slot.id || createSafeDocId('slot');
  const path = `bellSlots/${id}`;
  try {
    await setDoc(doc(db, 'bellSlots', id), {
      slotOrder: Number(slot.slotOrder),
      title: slot.title.trim(),
      slotType: slot.slotType,
      startTime: slot.startTime.trim(),
      endTime: slot.endTime.trim(),
      durationMinutes: Number(slot.durationMinutes),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminUpsertTeacher(teacher: Teacher): Promise<void> {
  const id = teacher.id || createSafeDocId('teacher');
  const path = `teachers/${id}`;
  try {
    await setDoc(doc(db, 'teachers', id), {
      firstName: teacher.firstName.trim(),
      lastName: teacher.lastName.trim(),
      subject: teacher.subject.trim(),
      classesTaught: teacher.classesTaught.trim(),
      photoUrl: isSafePhotoUrl(teacher.photoUrl) ? teacher.photoUrl.trim() : '',
      bio: teacher.bio.trim(),
      teacherEmail: teacher.teacherEmail.trim(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminUpsertStudent(student: Student): Promise<void> {
  const id = student.id || createSafeDocId('st');
  const path = `students/${id}`;
  try {
    await setDoc(doc(db, 'students', id), {
      firstName: student.firstName.trim(),
      lastName: student.lastName.trim(),
      classId: student.classId,
      className: student.className,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminCreateAnnouncement(
  ann: Omit<Announcement, 'id' | 'createdAt'>,
): Promise<void> {
  const id = createSafeDocId('ann');
  const path = `announcements/${id}`;
  try {
    await setDoc(doc(db, 'announcements', id), {
      title: ann.title.trim(),
      body: ann.body.trim(),
      category: ann.category,
      targetClassId: ann.targetClassId,
      targetClassName: ann.targetClassName,
      authorName: ann.authorName.trim(),
      publishedDate: ann.publishedDate,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function adminUpdateAnnouncement(
  id: string,
  ann: Omit<Announcement, 'id' | 'createdAt'>,
): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await updateDoc(doc(db, 'announcements', id), {
      title: ann.title.trim(),
      body: ann.body.trim(),
      category: ann.category,
      targetClassId: ann.targetClassId,
      targetClassName: ann.targetClassName,
      authorName: ann.authorName.trim(),
      publishedDate: ann.publishedDate,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpsertEvent(event: SchoolEvent): Promise<void> {
  const id = event.id || createSafeDocId('evt');
  const path = `events/${id}`;
  try {
    await setDoc(doc(db, 'events', id), {
      title: event.title.trim(),
      date: event.date.trim(),
      time: event.time.trim(),
      location: event.location.trim(),
      description: event.description.trim(),
      audience: event.audience.trim(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminSaveSchoolInfo(info: SchoolInfo): Promise<void> {
  const path = 'schoolInfo/main';
  try {
    await setDoc(doc(db, 'schoolInfo', 'main'), {
      name: info.name.trim(),
      tagline: info.tagline.trim(),
      welcomeText: info.welcomeText.trim(),
      address: info.address.trim(),
      phone: info.phone.trim(),
      email: info.email.trim(),
      workingHours: info.workingHours.trim(),
      description: info.description.trim(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminUpdateUserRoleAndAccess(input: {
  uid: string;
  email: string;
  role: UserRole;
  classId: string;
  className: string;
  taughtClasses: string;
  studentAccessApproved: boolean;
}): Promise<void> {
  const path = `users/${input.uid}`;
  try {
    if (input.role === 'admin') {
      await setDoc(doc(db, 'admins', input.uid), {
        uid: input.uid,
        email: input.email,
        grantedAt: serverTimestamp(),
      });
    } else {
      const adminSnap = await getDoc(doc(db, 'admins', input.uid));
      if (adminSnap.exists()) {
        await deleteDoc(doc(db, 'admins', input.uid));
      }
    }

    await updateDoc(doc(db, 'users', input.uid), {
      role: input.role,
      classId: input.classId,
      className: input.className,
      taughtClasses: input.taughtClasses,
      studentAccessApproved: input.studentAccessApproved,
      accessRequested: false,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminReviewClassChangeRequest(
  request: ClassChangeRequest,
  decision: 'approved' | 'rejected',
): Promise<void> {
  const path = `classChangeRequests/${request.id}`;
  try {
    await updateDoc(doc(db, 'classChangeRequests', request.id), {
      status: decision,
    });
    if (decision === 'approved') {
      await updateDoc(doc(db, 'users', request.uid), {
        classId: request.requestedClassId,
        className: request.requestedClassName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function seedAllSchoolCollections(): Promise<void> {
  const classes = buildSeedClasses();
  const schedules = buildSeedSchedules(classes);
  const students = buildSeedStudents(classes);

  type BatchOp = (batch: ReturnType<typeof writeBatch>) => void;
  const ops: BatchOp[] = [];

  ops.push((b) =>
    b.set(doc(db, 'schoolInfo', 'main'), {
      ...DEFAULT_SCHOOL_INFO,
    }),
  );

  for (const cls of classes) {
    ops.push((b) =>
      b.set(doc(db, 'classes', cls.id), {
        name: cls.name,
        grade: cls.grade,
        section: cls.section,
        homeroomTeacher: cls.homeroomTeacher,
      }),
    );
  }

  for (const meal of SEED_MEALS) {
    ops.push((b) =>
      b.set(doc(db, 'meals', meal.id), {
        period: meal.period,
        mealType: meal.mealType,
        timeRange: meal.timeRange,
        menu: meal.menu,
        photoUrl: meal.photoUrl,
      }),
    );
  }

  for (const slot of SEED_BELLS) {
    ops.push((b) =>
      b.set(doc(db, 'bellSlots', slot.id), {
        slotOrder: slot.slotOrder,
        title: slot.title,
        slotType: slot.slotType,
        startTime: slot.startTime,
        endTime: slot.endTime,
        durationMinutes: slot.durationMinutes,
      }),
    );
  }

  for (const t of SEED_TEACHERS) {
    ops.push((b) =>
      b.set(doc(db, 'teachers', t.id), {
        firstName: t.firstName,
        lastName: t.lastName,
        subject: t.subject,
        classesTaught: t.classesTaught,
        photoUrl: t.photoUrl,
        bio: t.bio,
        teacherEmail: t.teacherEmail,
      }),
    );
  }

  for (const st of students) {
    ops.push((b) =>
      b.set(doc(db, 'students', st.id), {
        firstName: st.firstName,
        lastName: st.lastName,
        classId: st.classId,
        className: st.className,
      }),
    );
  }

  for (const evt of SEED_EVENTS) {
    ops.push((b) =>
      b.set(doc(db, 'events', evt.id), {
        title: evt.title,
        date: evt.date,
        time: evt.time,
        location: evt.location,
        description: evt.description,
        audience: evt.audience,
      }),
    );
  }

  for (const sch of schedules) {
    ops.push((b) =>
      b.set(doc(db, 'schedules', sch.id), {
        classId: sch.classId,
        className: sch.className,
        weekday: sch.weekday,
        lessonNumber: sch.lessonNumber,
        startTime: sch.startTime,
        endTime: sch.endTime,
        subject: sch.subject,
        room: sch.room,
        teacherName: sch.teacherName,
      }),
    );
  }

  // Announcements use serverTimestamp() for createdAt (cannot be updated if already exists unless rule allows; check existing first)
  const existingAnn = await getDocs(query(collection(db, 'announcements'), limit(5)));
  if (existingAnn.empty) {
    for (const ann of SEED_ANNOUNCEMENTS) {
      ops.push((b) =>
        b.set(doc(db, 'announcements', ann.id), {
          title: ann.title,
          body: ann.body,
          category: ann.category,
          targetClassId: ann.targetClassId,
          targetClassName: ann.targetClassName,
          authorName: ann.authorName,
          publishedDate: ann.publishedDate,
          createdAt: serverTimestamp(),
        }),
      );
    }
  }

  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      const slice = ops.slice(i, i + CHUNK_SIZE);
      for (const apply of slice) {
        apply(batch);
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
  }
}

export function subscribePublicSchoolData(
  onUpdate: (patch: Partial<PublicSchoolData>) => void,
  onError?: (err: unknown) => void,
): () => void {
  const defaultClasses = buildSeedClasses();
  const defaultSchedules = buildSeedSchedules(defaultClasses);

  const reportErr = (opPath: string) => (err: unknown) => {
    if (onError) {
      onError(err);
    } else {
      handleFirestoreError(err, OperationType.LIST, opPath);
    }
  };

  const unsubs = [
    onSnapshot(
      query(collection(db, 'classes'), limit(50)),
      (snap) => {
        const classes = snap.empty
          ? defaultClasses
          : snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<SchoolClass, 'id'>) }))
              .sort((a, b) => a.grade - b.grade || a.section.localeCompare(b.section));
        onUpdate({ classes, hasFirestoreSeed: !snap.empty });
      },
      reportErr('classes'),
    ),
    onSnapshot(
      query(collection(db, 'schedules'), limit(600)),
      (snap) => {
        const schedules = snap.empty
          ? defaultSchedules
          : snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<ScheduleEntry, 'id'>) }))
              .sort((a, b) => a.lessonNumber - b.lessonNumber);
        onUpdate({ schedules });
      },
      reportErr('schedules'),
    ),
    onSnapshot(
      query(collection(db, 'meals'), limit(20)),
      (snap) => {
        const meals = snap.empty
          ? SEED_MEALS
          : snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MealEntry, 'id'>) }));
        onUpdate({ meals });
      },
      reportErr('meals'),
    ),
    onSnapshot(
      query(collection(db, 'bellSlots'), limit(40)),
      (snap) => {
        const bells = snap.empty
          ? SEED_BELLS
          : snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<BellSlot, 'id'>) }))
              .sort((a, b) => a.slotOrder - b.slotOrder);
        onUpdate({ bells });
      },
      reportErr('bellSlots'),
    ),
    onSnapshot(
      query(collection(db, 'teachers'), limit(100)),
      (snap) => {
        const teachers = snap.empty
          ? SEED_TEACHERS
          : snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Teacher, 'id'>) }));
        onUpdate({ teachers });
      },
      reportErr('teachers'),
    ),
    onSnapshot(
      query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(60)),
      (snap) => {
        const announcements = snap.empty
          ? SEED_ANNOUNCEMENTS
          : snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                title: String(data.title || ''),
                body: String(data.body || ''),
                category: data.category as Announcement['category'],
                targetClassId: String(data.targetClassId || ''),
                targetClassName: String(data.targetClassName || ''),
                authorName: String(data.authorName || ''),
                publishedDate: String(data.publishedDate || ''),
                createdAt: toIsoString(data.createdAt),
              };
            });
        onUpdate({ announcements });
      },
      reportErr('announcements'),
    ),
    onSnapshot(
      query(collection(db, 'events'), limit(40)),
      (snap) => {
        const events = snap.empty
          ? SEED_EVENTS
          : snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<SchoolEvent, 'id'>) }))
              .sort((a, b) => a.date.localeCompare(b.date));
        onUpdate({ events });
      },
      reportErr('events'),
    ),
    onSnapshot(
      query(collection(db, 'schoolInfo'), limit(5)),
      (snap) => {
        const schoolInfo = snap.empty
          ? DEFAULT_SCHOOL_INFO
          : (snap.docs[0].data() as SchoolInfo);
        onUpdate({ schoolInfo });
      },
      reportErr('schoolInfo'),
    ),
  ];

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

