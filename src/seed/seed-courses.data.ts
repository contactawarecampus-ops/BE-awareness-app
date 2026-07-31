import { CourseStatus } from '../entities/course.entity';
import { LessonKind } from '../entities/lesson.entity';

export const HIV_COURSE_SLUG = 'hiv-sexual-health';

export type SeedLesson = {
  slug: string;
  title: string;
  kind: LessonKind;
  minutes: number;
};

export type SeedModule = {
  slug: string;
  number: number;
  title: string;
  description: string;
  minutes: number;
  reviewState: 'reviewed' | 'pending';
  lessons: SeedLesson[];
};

export type SeedCourse = {
  slug: string;
  title: string;
  status: CourseStatus;
  plannedLessonCount: number | null;
  estimatedMinutes: number | null;
  sortOrder: number;
  passThresholdPercent?: number;
  certificateOnPass?: boolean;
  /** Only HIV is fully content-seeded for now */
  modules?: SeedModule[];
};

export const SEED_COURSES: SeedCourse[] = [
  {
    slug: HIV_COURSE_SLUG,
    title: 'HIV & Sexual Health',
    status: 'available',
    plannedLessonCount: 16,
    estimatedMinutes: 50,
    sortOrder: 1,
    passThresholdPercent: 70,
    certificateOnPass: true,
    modules: [
      {
        slug: 'm1',
        number: 1,
        title: 'Understanding HIV',
        description:
          "How it is and isn't transmitted, prevention, testing, treatment, and why stigma persists.",
        minutes: 12,
        reviewState: 'reviewed',
        lessons: [
          {
            slug: 'm1-l1',
            title: "How HIV is and isn't transmitted",
            kind: 'read',
            minutes: 3,
          },
          {
            slug: 'm1-l2',
            title: 'Prevention and testing awareness',
            kind: 'read+scenario',
            minutes: 4,
          },
          {
            slug: 'm1-l3',
            title: 'Treatment today, and what it means',
            kind: 'read',
            minutes: 3,
          },
          {
            slug: 'm1-l4',
            title: 'Why stigma persists',
            kind: 'myth-sort',
            minutes: 2,
          },
        ],
      },
      {
        slug: 'm2',
        number: 2,
        title: 'Sexual health & STIs',
        description:
          'Symptoms, why many infections are silent, prevention, and how to tell reliable sources apart.',
        minutes: 13,
        reviewState: 'pending',
        lessons: [
          {
            slug: 'm2-l1',
            title: 'What STIs are, and how common they are',
            kind: 'read',
            minutes: 3,
          },
          {
            slug: 'm2-l2',
            title: 'Prevention that actually works',
            kind: 'read+scenario',
            minutes: 4,
          },
          {
            slug: 'm2-l3',
            title: 'Why many STIs have no symptoms at all',
            kind: 'read',
            minutes: 4,
          },
          {
            slug: 'm2-l4',
            title: 'Telling reliable information from rumour',
            kind: 'myth-sort',
            minutes: 3,
          },
        ],
      },
      {
        slug: 'm3',
        number: 3,
        title: 'Consent & relationships',
        description:
          'Consent as voluntary, informed and ongoing — plus boundaries and respectful communication.',
        minutes: 12,
        reviewState: 'reviewed',
        lessons: [
          {
            slug: 'm3-l1',
            title: 'Consent is voluntary, informed and ongoing',
            kind: 'read',
            minutes: 3,
          },
          {
            slug: 'm3-l2',
            title: 'Consent can be withdrawn at any point',
            kind: 'scenario',
            minutes: 4,
          },
          {
            slug: 'm3-l3',
            title: 'Boundaries and respectful communication',
            kind: 'read+scenario',
            minutes: 3,
          },
          {
            slug: 'm3-l4',
            title: 'When someone needs support',
            kind: 'scenario',
            minutes: 2,
          },
        ],
      },
      {
        slug: 'm4',
        number: 4,
        title: 'Myths, stigma & support',
        description:
          "Spotting misinformation, keeping a friend's confidence, and responding supportively.",
        minutes: 11,
        reviewState: 'pending',
        lessons: [
          {
            slug: 'm4-l1',
            title: 'Common myths that still circulate',
            kind: 'myth-sort',
            minutes: 3,
          },
          {
            slug: 'm4-l2',
            title: "Keeping a friend's confidence",
            kind: 'scenario',
            minutes: 3,
          },
          {
            slug: 'm4-l3',
            title: 'Responding without judgement',
            kind: 'read',
            minutes: 3,
          },
          {
            slug: 'm4-l4',
            title: 'Where to find real help',
            kind: 'read',
            minutes: 2,
          },
        ],
      },
    ],
  },
  {
    slug: 'mental-health-wellbeing',
    title: 'Mental Health & Student Wellbeing',
    status: 'coming_soon',
    plannedLessonCount: 16,
    estimatedMinutes: 45,
    sortOrder: 2,
  },
  {
    slug: 'substance-abuse-awareness',
    title: 'Substance Abuse Awareness',
    status: 'coming_soon',
    plannedLessonCount: 16,
    estimatedMinutes: 45,
    sortOrder: 3,
  },
  {
    slug: 'anti-ragging-safe-campus',
    title: 'Anti-Ragging & Safe Campus',
    status: 'locked',
    plannedLessonCount: null,
    estimatedMinutes: null,
    sortOrder: 4,
  },
  {
    slug: 'civic-sense-citizenship',
    title: 'Civic Sense & Responsible Citizenship',
    status: 'locked',
    plannedLessonCount: null,
    estimatedMinutes: null,
    sortOrder: 5,
  },
];
