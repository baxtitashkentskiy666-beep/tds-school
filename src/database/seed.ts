import type {
  Announcement,
  BellSlot,
  MealEntry,
  ScheduleEntry,
  SchoolClass,
  SchoolEvent,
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
  name: 'TDS School',
  tagline: 'Академическое качество, современная цифровая среда и забота о каждом ученике',
  welcomeText:
    'Добро пожаловать на официальный портал TDS School. Здесь ученики, родители и учителя находят актуальное расписание уроков, меню столовой, график звонков, контакты преподавателей и школьные новости в реальном времени.',
  address: 'г. Ташкент, ул. Академическая, 24',
  phone: '+998 (71) 200-45-00',
  email: 'info@tds-school.edu',
  workingHours: 'Пн–Сб: 08:00 – 17:30',
  description:
    'Школа TDS объединяет углублённое изучение математики, естественных наук, английского языка и информационных технологий для учеников 1–11 классов.',
};

export function buildSeedClasses(): SchoolClass[] {
  const homerooms: Record<string, string> = {
    '1-A': 'Смирнова Ольга',
    '1-B': 'Каримова Дилноза',
    '5-A': 'Ахмедова Нигора',
    '7-A': 'Иванова Елена',
    '7-B': 'Петров Алексей',
    '9-A': 'Соколова Анна',
    '11-A': 'Орлов Дмитрий',
  };
  const list: SchoolClass[] = [];
  for (let grade = 1; grade <= 11; grade++) {
    for (const section of ['A', 'B']) {
      const name = `${grade}-${section}`;
      list.push({
        id: name,
        name,
        grade,
        section,
        homeroomTeacher: homerooms[name] || 'Классный руководитель TDS',
      });
    }
  }
  return list;
}

export const SEED_TEACHERS: Teacher[] = [
  {
    id: 'teacher_ivanova',
    firstName: 'Елена',
    lastName: 'Иванова',
    subject: 'Математика',
    classesTaught: '7-A, 7-B, 9-A, 11-A',
    photoUrl: '/src/assets/images/teacher_math_female_1796980804044.jpg',
    bio: 'Старший преподаватель алгебры и геометрии, руководитель олимпиадного кружка.',
    teacherEmail: 'e.ivanova@tds-school.edu',
  },
  {
    id: 'teacher_petrov',
    firstName: 'Алексей',
    lastName: 'Петров',
    subject: 'Физика и Информатика',
    classesTaught: '7-A, 8-A, 9-A, 10-A, 11-A',
    photoUrl: '/src/assets/images/teacher_physics_male_1796980802019.jpg',
    bio: 'Преподаватель физики, алгоритмов и прикладного программирования.',
    teacherEmail: 'a.petrov@tds-school.edu',
  },
  {
    id: 'teacher_sokolova',
    firstName: 'Анна',
    lastName: 'Соколова',
    subject: 'Английский язык',
    classesTaught: '5-A, 6-A, 7-A, 7-B, 10-B',
    photoUrl: '/src/assets/images/teacher_english_female_1796980802116.jpg',
    bio: 'Сертифицированный специалист IELTS/Cambridge, куратор разговорного клуба.',
    teacherEmail: 'a.sokolova@tds-school.edu',
  },
  {
    id: 'teacher_orlov',
    firstName: 'Дмитрий',
    lastName: 'Орлов',
    subject: 'История и Обществознание',
    classesTaught: '7-A, 8-B, 9-A, 11-A, 11-B',
    photoUrl: '/src/assets/images/teacher_history_male_1796980805675.jpg',
    bio: 'Автор проектных курсов по всемирной истории и праву.',
    teacherEmail: 'd.orlov@tds-school.edu',
  },
  {
    id: 'teacher_ahmedova',
    firstName: 'Нигора',
    lastName: 'Ахмедова',
    subject: 'Русский язык и Литература',
    classesTaught: '5-A, 5-B, 6-A, 7-A',
    photoUrl: '',
    bio: 'Филолог, наставник школьной редакции и литературного клуба.',
    teacherEmail: 'n.ahmedova@tds-school.edu',
  },
  {
    id: 'teacher_rahimov',
    firstName: 'Тимур',
    lastName: 'Рахимов',
    subject: 'Химия и Биология',
    classesTaught: '7-B, 8-A, 9-A, 10-A, 11-A',
    photoUrl: '',
    bio: 'Руководитель школьной естественнонаучной лаборатории.',
    teacherEmail: 't.rahimov@tds-school.edu',
  },
];

export const SEED_MEALS: MealEntry[] = [
  {
    id: 'today_breakfast',
    period: 'today',
    mealType: 'breakfast',
    timeRange: '08:00–08:25',
    menu: 'Овсяная каша с ягодами, сырники со сметаной, тёплый чай с лимоном, свежее яблоко',
    photoUrl: '/src/assets/images/meal_school_breakfast_1796984014526.jpg',
  },
  {
    id: 'today_lunch',
    period: 'today',
    mealType: 'lunch',
    timeRange: '12:30–13:15',
    menu: 'Запечённое куриное филе с гречкой и овощами на пару, салат из свежей капусты, ягодный компот',
    photoUrl: '/src/assets/images/meal_school_lunch_1796984012961.jpg',
  },
  {
    id: 'today_snack',
    period: 'today',
    mealType: 'snack',
    timeRange: '15:00–15:30',
    menu: 'Творожная запеканка с ягодным соусом, натуральный йогурт, яблоко и банан',
    photoUrl: '/src/assets/images/meal_school_snack_1796984014218.jpg',
  },
  {
    id: 'tomorrow_breakfast',
    period: 'tomorrow',
    mealType: 'breakfast',
    timeRange: '08:00–08:25',
    menu: 'Омлет с зеленью и тостом из цельнозернового хлеба, сливочное масло, какао на молоке, груша',
    photoUrl: '/src/assets/images/meal_school_breakfast_1796984014526.jpg',
  },
  {
    id: 'tomorrow_lunch',
    period: 'tomorrow',
    mealType: 'lunch',
    timeRange: '12:30–13:15',
    menu: 'Борщ классический, говяжьи тефтели с картофельным пюре, овощной салат, клюквенный морс',
    photoUrl: '/src/assets/images/meal_school_lunch_1796984012961.jpg',
  },
  {
    id: 'tomorrow_snack',
    period: 'tomorrow',
    mealType: 'snack',
    timeRange: '15:00–15:30',
    menu: 'Домашняя выпечка с корицей, кефир и сезонные фрукты',
    photoUrl: '/src/assets/images/meal_school_snack_1796984014218.jpg',
  },
];

export const SEED_BELLS: BellSlot[] = [
  { id: 'slot_01', slotOrder: 1, title: '1-й урок', slotType: 'lesson', startTime: '08:30', endTime: '09:15', durationMinutes: 45 },
  { id: 'slot_02', slotOrder: 2, title: 'Перемена', slotType: 'break', startTime: '09:15', endTime: '09:20', durationMinutes: 5 },
  { id: 'slot_03', slotOrder: 3, title: '2-й урок', slotType: 'lesson', startTime: '09:20', endTime: '10:05', durationMinutes: 45 },
  { id: 'slot_04', slotOrder: 4, title: 'Перемена', slotType: 'break', startTime: '10:05', endTime: '10:10', durationMinutes: 5 },
  { id: 'slot_05', slotOrder: 5, title: '3-й урок', slotType: 'lesson', startTime: '10:10', endTime: '10:55', durationMinutes: 45 },
  { id: 'slot_06', slotOrder: 6, title: 'Большая перемена', slotType: 'big_break', startTime: '10:55', endTime: '11:10', durationMinutes: 15 },
  { id: 'slot_07', slotOrder: 7, title: '4-й урок', slotType: 'lesson', startTime: '11:10', endTime: '11:55', durationMinutes: 45 },
  { id: 'slot_08', slotOrder: 8, title: 'Перемена', slotType: 'break', startTime: '11:55', endTime: '12:00', durationMinutes: 5 },
  { id: 'slot_09', slotOrder: 9, title: '5-й урок', slotType: 'lesson', startTime: '12:00', endTime: '12:45', durationMinutes: 45 },
  { id: 'slot_10', slotOrder: 10, title: 'Обед', slotType: 'lunch', startTime: '12:45', endTime: '13:30', durationMinutes: 45 },
  { id: 'slot_11', slotOrder: 11, title: '6-й урок', slotType: 'lesson', startTime: '13:30', endTime: '14:15', durationMinutes: 45 },
  { id: 'slot_12', slotOrder: 12, title: 'Перемена', slotType: 'break', startTime: '14:15', endTime: '14:25', durationMinutes: 10 },
  { id: 'slot_13', slotOrder: 13, title: '7-й урок', slotType: 'lesson', startTime: '14:25', endTime: '15:10', durationMinutes: 45 },
];

export function buildSeedSchedules(classes: SchoolClass[]): ScheduleEntry[] {
  const entries: ScheduleEntry[] = [];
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

  const teacherBySubject: Record<string, string> = {
    Математика: 'Иванова Е.',
    Алгебра: 'Иванова Е.',
    Геометрия: 'Иванова Е.',
    Физика: 'Петров А.',
    Информатика: 'Петров А.',
    'Английский язык': 'Соколова А.',
    История: 'Орлов Д.',
    Обществознание: 'Орлов Д.',
    'Русский язык': 'Ахмедова Н.',
    Литература: 'Ахмедова Н.',
    Биология: 'Рахимов Т.',
    Химия: 'Рахимов Т.',
  };

  for (const cls of classes) {
    const bank =
      cls.grade <= 4 ? primarySubjects : cls.grade <= 8 ? middleSubjects : highSubjects;

    WEEKDAYS.forEach((day, dayIdx) => {
      const subjects = bank[day];
      subjects.forEach((subject, idx) => {
        const [startTime, endTime] = lessonTimes[idx] || ['13:30', '14:15'];
        entries.push({
          id: `sch_${cls.id}_d${dayIdx + 1}_l${idx + 1}`,
          classId: cls.id,
          className: cls.name,
          weekday: day,
          lessonNumber: idx + 1,
          startTime,
          endTime,
          subject,
          room: `${cls.grade}${cls.section === 'A' ? '01' : '02'}`,
          teacherName: teacherBySubject[subject] || '',
        });
      });
    });
  }

  return entries;
}

export function buildSeedStudents(classes: SchoolClass[]): Student[] {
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

  const students: Student[] = [];
  for (const cls of classes) {
    const roster = byClassName[cls.name];
    if (roster) {
      roster.forEach(([firstName, lastName], idx) => {
        students.push({
          id: `st_${cls.id}_${idx + 1}`,
          firstName,
          lastName,
          classId: cls.id,
          className: cls.name,
        });
      });
    } else {
      students.push(
        { id: `st_${cls.id}_1`, firstName: 'Иван', lastName: 'Смирнов', classId: cls.id, className: cls.name },
        { id: `st_${cls.id}_2`, firstName: 'Диана', lastName: 'Мирзаева', classId: cls.id, className: cls.name },
      );
    }
  }
  return students;
}

export const SEED_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann_science_week',
    title: 'Неделя науки и технологий в TDS School',
    body: 'С понедельника в школе стартует неделя открытых лабораторных работ и олимпиад по математике, физике и информатике. Приглашаем всех учеников 1–11 классов.',
    category: 'news',
    targetClassId: '',
    targetClassName: '',
    authorName: 'Администрация TDS',
    publishedDate: '2026-12-11',
    createdAt: '2026-12-11T08:00:00.000Z',
  },
  {
    id: 'ann_7a_schedule',
    title: 'Обновление кабинета информатики для 7-A',
    body: 'В понедельник и четверг уроки информатики для 7-A класса проходят в обновлённой лаборатории № 305.',
    category: 'schedule',
    targetClassId: '7-A',
    targetClassName: '7-A',
    authorName: 'Учебная часть',
    publishedDate: '2026-12-11',
    createdAt: '2026-12-11T08:30:00.000Z',
  },
  {
    id: 'ann_parent_meeting',
    title: 'Общешкольное родительское собрание',
    body: 'В субботу в 11:00 состоится встреча классных руководителей с родителями по итогам полугодия и планированию зимних проектов.',
    category: 'meeting',
    targetClassId: '',
    targetClassName: '',
    authorName: 'Дирекция школы',
    publishedDate: '2026-12-10',
    createdAt: '2026-12-10T14:00:00.000Z',
  },
  {
    id: 'ann_olympiad_urgent',
    title: 'Регистрация на зимнюю олимпиаду по английскому языку',
    body: 'Ученикам 5–11 классов, желающим участвовать в олимпиаде, необходимо подать заявку преподавателю английского языка до пятницы.',
    category: 'urgent',
    targetClassId: '',
    targetClassName: '',
    authorName: 'Кафедра иностранных языков',
    publishedDate: '2026-12-09',
    createdAt: '2026-12-09T10:15:00.000Z',
  },
];

export const SEED_EVENTS: SchoolEvent[] = [
  {
    id: 'evt_science_fair',
    title: 'Школьная ярмарка научных проектов STEM',
    date: '2026-12-15',
    time: '14:00',
    location: 'Актовый зал TDS',
    description: 'Защита командных проектов по физике, робототехнике и программированию для учеников 6–11 классов.',
    audience: '6–11 классы',
  },
  {
    id: 'evt_english_club',
    title: 'Открытые дебаты English Speaking Club',
    date: '2026-12-17',
    time: '15:30',
    location: 'Библиотека, 2 этаж',
    description: 'Интерактивная дискуссия на английском языке под руководством Анны Соколовой.',
    audience: '5–11 классы',
  },
  {
    id: 'evt_winter_concert',
    title: 'Зимний академический концерт и награждение',
    date: '2026-12-22',
    time: '16:00',
    location: 'Главный холл кампуса',
    description: 'Вручение грамот победителям олимпиад и творческая программа от учеников 1–11 классов.',
    audience: 'Вся школа',
  },
];
