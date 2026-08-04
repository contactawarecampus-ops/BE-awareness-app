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
    title: 'HIV & Sexual Health Awareness',
    status: 'available',
    plannedLessonCount: 16,
    estimatedMinutes: 55,
    sortOrder: 1,
    passThresholdPercent: 80,
    certificateOnPass: true,
    modules: [
      {
        slug: 'm1',
        number: 1,
        title: 'Understanding HIV',
        description:
          'Understand what HIV is, how it spreads, and the myths surrounding it.',
        minutes: 15,
        reviewState: 'reviewed',
        lessons: [
          {
            slug: 'm1-l1',
            title: 'What is HIV?',
            kind: 'read',
            minutes: 4,
          },
          {
            slug: 'm1-l2',
            title: 'How HIV Spreads',
            kind: 'read+scenario',
            minutes: 5,
          },
          {
            slug: 'm1-l3',
            title: 'Myths vs Facts',
            kind: 'myth-sort',
            minutes: 4,
          },
          {
            slug: 'm1-l4',
            title: 'HIV Today',
            kind: 'read',
            minutes: 4,
          },
        ],
      },
      {
        slug: 'm2',
        number: 2,
        title: 'Prevention & Testing',
        description:
          'Prevention, testing, treatment, and how to support others with respect.',
        minutes: 16,
        reviewState: 'reviewed',
        lessons: [
          {
            slug: 'm2-l1',
            title: 'Prevention',
            kind: 'read',
            minutes: 4,
          },
          {
            slug: 'm2-l2',
            title: 'HIV Testing',
            kind: 'read+scenario',
            minutes: 4,
          },
          {
            slug: 'm2-l3',
            title: 'Treatment',
            kind: 'read',
            minutes: 4,
          },
          {
            slug: 'm2-l4',
            title: 'Supporting Others',
            kind: 'scenario',
            minutes: 4,
          },
        ],
      },
      {
        slug: 'm3',
        number: 3,
        title: 'Sexual Health & Healthy Relationships',
        description:
          'Sexual health basics, STIs, consent, and healthy relationships.',
        minutes: 14,
        reviewState: 'reviewed',
        lessons: [
          {
            slug: 'm3-l1',
            title: 'Sexual Health Basics',
            kind: 'read',
            minutes: 4,
          },
          {
            slug: 'm3-l2',
            title: 'STIs',
            kind: 'read+scenario',
            minutes: 4,
          },
          {
            slug: 'm3-l3',
            title: 'Consent',
            kind: 'scenario',
            minutes: 3,
          },
          {
            slug: 'm3-l4',
            title: 'Healthy Relationships',
            kind: 'read+scenario',
            minutes: 3,
          },
        ],
      },
      {
        slug: 'm4',
        number: 4,
        title: 'Breaking Stigma',
        description:
          'Respectful language, supporting friends, trusted information, and course recap.',
        minutes: 12,
        reviewState: 'reviewed',
        lessons: [
          {
            slug: 'm4-l1',
            title: 'Language Matters',
            kind: 'myth-sort',
            minutes: 3,
          },
          {
            slug: 'm4-l2',
            title: 'Supporting Friends',
            kind: 'scenario',
            minutes: 3,
          },
          {
            slug: 'm4-l3',
            title: 'Finding Trusted Information',
            kind: 'read',
            minutes: 3,
          },
          {
            slug: 'm4-l4',
            title: 'Course Recap',
            kind: 'read',
            minutes: 3,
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
    plannedLessonCount: 12,
    estimatedMinutes: 40,
    sortOrder: 4,
  },
  {
    slug: 'civic-sense-citizenship',
    title: 'Civic Sense & Responsible Citizenship',
    status: 'locked',
    plannedLessonCount: 10,
    estimatedMinutes: 35,
    sortOrder: 5,
  },
];
