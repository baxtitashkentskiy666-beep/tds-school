import type {
  Announcement,
  BellSlot,
  BotUser,
  MealEntry,
  ScheduleEntry,
  SchoolClass,
  SchoolInfo,
  Student,
  Teacher,
  Weekday,
} from '../types/school.ts';

export const WEEKDAYS: Weekday[] = [
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
];

export const DEFAULT_SCHOOL_INFO: SchoolInfo = {
  name: 'TDS International School',
  tagline: 'Современное образование, сильные преподаватели и цифровая школьная среда',
  address: 'г. Ташкент, ул. Академическая, 24',
  phone: '+998 (71) 200-45-00',
  email: 'info@tds-school.edu',
  workingHours: 'Пн–Сб: 08:00 – 17:30',
  description:
    'Школа TDS объединяет академическую программу с углублённым изучением математики, естественных наук, языков и информационных технологий для учеников 1–11 классов.',
};

export function buildInitialClasses(): Omit<SchoolClass, 'id'>[] {
  const homerooms: Record<string, string> = {
    '1-A': 'Смирнова Ольга',
    '1-B': 'Каримова Дилноза',
    '5-A': 'Ахмедова Нигора',
    '7-A': 'Иванова Елена',
    '7-B': 'Петров Алексей',
    '9-A': 'Соколов Дмитрий',
    '11-A': 'Волкова Наталья',
  };
  const list: Omit<SchoolClass, 'id'>[] = [];
  for (let grade = 1; grade <= 11; grade++) {
    for (const section of ['A', 'B']) {
      const name = `${grade}-${section}`;
      list.push({
        name,
        grade,
        section,
        homeroomTeacher: homerooms[name] || 'Классный руководитель TDS',
      });
    }
  }
  return list;
}

export const INITIAL_TEACHERS: Omit<Teacher, 'id'>[] = [
  {
    firstName: 'Елена',
    lastName: 'Иванова',
    subject: 'Математика',
    classesTaught: '7-A, 7-B, 9-A, 11-A',
    photoUrl: '/src/assets/images/teacher_math_female_1796980804044.jpg',
    bio: 'Старший преподаватель алгебры и геометрии, руководитель олимпиадного кружка.',
  },
  {
    firstName: 'Алексей',
    lastName: 'Петров',
    subject: 'Физика и Информатика',
    classesTaught: '7-A, 8-A, 9-A, 10-A, 11-A',
    photoUrl: '/src/assets/images/teacher_physics_male_1796980802019.jpg',
    bio: 'Преподаватель физики, алгоритмов и прикладного программирования.',
  },
  {
    firstName: 'Анна',
    lastName: 'Соколова',
    subject: 'Английский язык',
    classesTaught: '5-A, 6-A, 7-A, 7-B, 10-B',
    photoUrl: '/src/assets/images/teacher_english_female_1796980802116.jpg',
    bio: 'Сертифицированный специалист IELTS/Cambridge, куратор разговорного клуба.',
  },
  {
    firstName: 'Дмитрий',
    lastName: 'Орлов',
    subject: 'История и Обществознание',
    classesTaught: '7-A, 8-B, 9-A, 11-A, 11-B',
    photoUrl: '/src/assets/images/teacher_history_male_1796980805675.jpg',
    bio: 'Автор проектных курсов по всемирной истории и праву.',
  },
  {
    firstName: 'Нигора',
    lastName: 'Ахмедова',
    subject: 'Русский язык и Литература',
    classesTaught: '5-A, 5-B, 6-A, 7-A',
    photoUrl: '',
    bio: 'Филолог, наставник школьной редакции и литературного клуба.',
  },
  {
    firstName: 'Тимур',
    lastName: 'Рахимов',
    subject: 'Химия и Биология',
    classesTaught: '7-B, 8-A, 9-A, 10-A, 11-A',
    photoUrl: '',
    bio: 'Руководитель школьной естественнонаучной лаборатории.',
  },
];

export const INITIAL_MEALS: Omit<MealEntry, 'id'>[] = [
  {
    period: 'today',
    mealType: 'breakfast',
    timeRange: '08:00–08:25',
    menu: 'Овсяная каша с ягодами, сырники со сметаной, тёплый чай с лимоном, яблоко',
  },
  {
    period: 'today',
    mealType: 'lunch',
    timeRange: '12:45–13:30',
    menu: 'Куриный суп с лапшой, запечённое филе с гречкой и овощами на пару, салат из свежей капусты, компот',
  },
  {
    period: 'today',
    mealType: 'snack',
    timeRange: '15:30–16:00',
    menu: 'Творожная запеканка, натуральный йогурт, банан и травяной чай',
  },
  {
    period: 'tomorrow',
    mealType: 'breakfast',
    timeRange: '08:00–08:25',
    menu: 'Омлет с зеленью и тостом, сливочное масло, какао на молоке, груша',
  },
  {
    period: 'tomorrow',
    mealType: 'lunch',
    timeRange: '12:45–13:30',
    menu: 'Борщ классический, говяжьи тефтели с картофельным пюре, овощной салат, ягодный морс',
  },
  {
    period: 'tomorrow',
    mealType: 'snack',
    timeRange: '15:30–16:00',
    menu: 'Булочка с корицей, кефир, сезонные фрукты',
  },
];

export const INITIAL_BELLS: Omit<BellSlot, 'id'>[] = [
  { slotOrder: 1, title: '1-й урок', slotType: 'lesson', startTime: '08:30', endTime: '09:15', durationMinutes: 45 },
  { slotOrder: 2, title: 'Перемена', slotType: 'break', startTime: '09:15', endTime: '09:20', durationMinutes: 5 },
  { slotOrder: 3, title: '2-й урок', slotType: 'lesson', startTime: '09:20', endTime: '10:05', durationMinutes: 45 },
  { slotOrder: 4, title: 'Перемена', slotType: 'break', startTime: '10:05', endTime: '10:10', durationMinutes: 5 },
  { slotOrder: 5, title: '3-й урок', slotType: 'lesson', startTime: '10:10', endTime: '10:55', durationMinutes: 45 },
  { slotOrder: 6, title: 'Большая перемена', slotType: 'big_break', startTime: '10:55', endTime: '11:10', durationMinutes: 15 },
  { slotOrder: 7, title: '4-й урок', slotType: 'lesson', startTime: '11:10', endTime: '11:55', durationMinutes: 45 },
  { slotOrder: 8, title: 'Перемена', slotType: 'break', startTime: '11:55', endTime: '12:00', durationMinutes: 5 },
  { slotOrder: 9, title: '5-й урок', slotType: 'lesson', startTime: '12:00', endTime: '12:45', durationMinutes: 45 },
  { slotOrder: 10, title: 'Обед', slotType: 'lunch', startTime: '12:45', endTime: '13:30', durationMinutes: 45 },
  { slotOrder: 11, title: '6-й урок', slotType: 'lesson', startTime: '13:30', endTime: '14:15', durationMinutes: 45 },
  { slotOrder: 12, title: 'Перемена', slotType: 'break', startTime: '14:15', endTime: '14:25', durationMinutes: 10 },
  { slotOrder: 13, title: '7-й урок', slotType: 'lesson', startTime: '14:25', endTime: '15:10', durationMinutes: 45 },
];

export function buildInitialSchedules(classes: SchoolClass[]): Omit<ScheduleEntry, 'id'>[] {
  const entries: Omit<ScheduleEntry, 'id'>[] = [];
  const lessonTimes = [
    ['08:30', '09:15'],
    ['09:20', '10:05'],
    ['10:10', '10:55'],
    ['11:10', '11:55'],
    ['12:00', '12:45'],
  ];

  const primarySubjects: Record<Weekday, string[]> = {
    Понедельник: ['Чтение', 'Математика', 'Русский язык', 'Окружающий мир'],
    Вторник: ['Математика', 'Английский язык', 'Письмо', 'ИЗО'],
    Среда: ['Русский язык', 'Математика', 'Физкультура', 'Музыка'],
    Четверг: ['Чтение', 'Английский язык', 'Математика', 'Технология'],
    Пятница: ['Математика', 'Русский язык', 'Окружающий мир', 'Физкультура'],
    Суббота: ['Логика', 'Творческая мастерская', 'Английский клуб'],
  };

  const middleSubjects: Record<Weekday, string[]> = {
    Понедельник: ['Математика', 'Английский язык', 'История', 'Информатика', 'Физика'],
    Вторник: ['Русский язык', 'Математика', 'Биология', 'География', 'Английский язык'],
    Среда: ['Физика', 'Литература', 'Математика', 'Химия', 'Физкультура'],
    Четверг: ['Информатика', 'Английский язык', 'История', 'Математика', 'Обществознание'],
    Пятница: ['Математика', 'Физика', 'Русский язык', 'Биология', 'Английский язык'],
    Суббота: ['Проектная деятельность', 'Олимпиадная математика', 'Разговорный английский'],
  };

  const highSubjects: Record<Weekday, string[]> = {
    Понедельник: ['Алгебра', 'Физика', 'Английский язык', 'Информатика', 'История'],
    Вторник: ['Геометрия', 'Химия', 'Литература', 'Обществознание', 'Английский язык'],
    Среда: ['Информатика', 'Физика', 'Алгебра', 'Биология', 'Физкультура'],
    Четверг: ['Английский язык', 'История', 'Геометрия', 'Русский язык', 'Экономика'],
    Пятница: ['Алгебра', 'Физика', 'Химия', 'Подготовка к экзаменам', 'Английский язык'],
    Суббота: ['Практикум по программированию', 'Академическое письмо', 'Семинар'],
  };

  for (const cls of classes) {
    const bank =
      cls.grade <= 4 ? primarySubjects : cls.grade <= 8 ? middleSubjects : highSubjects;

    for (const day of WEEKDAYS) {
      const subjects = bank[day];
      subjects.forEach((subject, idx) => {
        const [startTime, endTime] = lessonTimes[idx] || ['13:30', '14:15'];
        entries.push({
          classId: cls.id,
          weekday: day,
          lessonNumber: idx + 1,
          startTime,
          endTime,
          subject,
          room: `${cls.grade}${cls.section === 'A' ? '01' : '02'}`,
          teacherName: '',
        });
      });
    }
  }

  return entries;
}

export function buildInitialStudents(classes: SchoolClass[]): Omit<Student, 'id'>[] {
  const byClassName: Record<string, Array<[string, string]>> = {
    '1-A': [
      ['Алиса', 'Морозова'],
      ['Марк', 'Соловьёв'],
      ['София', 'Ким'],
      ['Тимур', 'Азимов'],
    ],
    '5-A': [
      ['Даниил', 'Ковалёв'],
      ['Мадина', 'Юсупова'],
      ['Артём', 'Лебедев'],
      ['Полина', 'Новикова'],
    ],
    '7-A': [
      ['Амир', 'Каримов'],
      ['Виктория', 'Романова'],
      ['Кирилл', 'Захаров'],
      ['Лейла', 'Рашидова'],
      ['Максим', 'Егоров'],
      ['Ясмина', 'Турсунова'],
    ],
    '7-B': [
      ['Никита', 'Белов'],
      ['Амина', 'Саидова'],
      ['Елизавета', 'Павлова'],
      ['Рустам', 'Назаров'],
    ],
    '9-A': [
      ['Георгий', 'Фролов'],
      ['Сабина', 'Алимова'],
      ['Илья', 'Кузнецов'],
      ['Дарья', 'Мельникова'],
    ],
    '11-A': [
      ['Александр', 'Воронов'],
      ['Камила', 'Исмаилова'],
      ['Роман', 'Тихонов'],
      ['Вероника', 'Андреева'],
    ],
  };

  const students: Omit<Student, 'id'>[] = [];
  for (const cls of classes) {
    const roster = byClassName[cls.name];
    if (roster) {
      for (const [firstName, lastName] of roster) {
        students.push({ firstName, lastName, classId: cls.id });
      }
    } else {
      students.push(
        { firstName: 'Иван', lastName: 'Смирнов', classId: cls.id },
        { firstName: 'Диана', lastName: 'Мирзаева', classId: cls.id },
      );
    }
  }
  return students;
}

export function buildInitialUsers(classes: SchoolClass[], adminId: string): Omit<BotUser, 'id'>[] {
  const class7A = classes.find((c) => c.name === '7-A') || classes[0];
  const class11A = classes.find((c) => c.name === '11-A') || classes[0];
  const now = new Date().toISOString();

  const users: Omit<BotUser, 'id'>[] = [
    {
      telegramId: adminId || '100000001',
      username: 'tds_director',
      fullName: 'Администратор TDS',
      role: 'admin',
      classId: class7A?.id ?? null,
      studentAccessApproved: true,
      accessRequested: false,
      lastActiveAt: now,
      createdAt: now,
    },
    {
      telegramId: '100000002',
      username: 'e_ivanova',
      fullName: 'Елена Иванова',
      role: 'teacher',
      classId: class7A?.id ?? null,
      studentAccessApproved: true,
      accessRequested: false,
      lastActiveAt: now,
      createdAt: now,
    },
    {
      telegramId: '100000003',
      username: 'amir_7a',
      fullName: 'Амир Каримов',
      role: 'student',
      classId: class7A?.id ?? null,
      studentAccessApproved: true,
      accessRequested: false,
      lastActiveAt: now,
      createdAt: now,
    },
    {
      telegramId: '100000004',
      username: 'kamila_11a',
      fullName: 'Камила Исмаилова',
      role: 'student',
      classId: class11A?.id ?? null,
      studentAccessApproved: false,
      accessRequested: true,
      lastActiveAt: now,
      createdAt: now,
    },
  ];
  return users;
}

export function buildInitialAnnouncements(classes: SchoolClass[]): Omit<Announcement, 'id'>[] {
  const class7A = classes.find((c) => c.name === '7-A') || classes[0];
  const now = new Date().toISOString();

  return [
    {
      title: 'Неделя науки и технологий в TDS',
      body: 'С понедельника в школе стартует неделя открытых лабораторных работ и олимпиад по математике, физике и информатике. Приглашаем всех учеников 1–11 классов!',
      audience: 'all',
      targetClassId: null,
      authorName: 'Администрация TDS',
      sentCount: 4,
      createdAt: now,
    },
    {
      title: 'Экскурсия в технопарк для 7-A',
      body: 'В пятницу после 5-го урока состоится выездная экскурсия в инновационный технопарк. Сбор у главного входа в 13:15.',
      audience: 'class',
      targetClassId: class7A?.id ?? null,
      authorName: 'Елена Иванова',
      sentCount: 2,
      createdAt: now,
    },
    {
      title: 'Педагогический совет',
      body: 'Напоминание для преподавателей: педсовет по итогам четверти пройдёт в четверг в 16:00 в конференц-зале.',
      audience: 'teachers',
      targetClassId: null,
      authorName: 'Учебная часть',
      sentCount: 2,
      createdAt: now,
    },
  ];
}
