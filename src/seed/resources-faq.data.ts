export const SEED_RESOURCE_LINKS = [
  {
    slug: 'ictc-testing',
    title: 'ICTC / testing centres',
    detail: 'Free, confidential HIV testing near your city',
    url: null as string | null,
    sortOrder: 1,
  },
  {
    slug: 'naco-helpline',
    title: 'NACO helpline',
    detail: '1097 · 24×7 information and counselling',
    url: null as string | null,
    sortOrder: 2,
  },
  {
    slug: 'campus-counselling',
    title: 'Campus counselling',
    detail: 'Ask your college health centre for hours',
    url: null as string | null,
    sortOrder: 3,
  },
  {
    slug: 'medical-disclaimer',
    title: 'Medical disclaimer',
    detail: 'AwareCampus educates; it does not diagnose or treat',
    url: null as string | null,
    sortOrder: 4,
  },
];

export const SEED_FAQ_ENTRIES = [
  {
    slug: 'water-bottle',
    question: 'Can you get HIV from sharing a water bottle?',
    answer:
      'No. HIV is not transmitted by sharing food, utensils, toilets, hugging, or shaking hands.',
    category: 'HIV & testing',
    sortOrder: 1,
  },
  {
    slug: 'consent-change-mind',
    question: 'What if I said yes earlier and changed my mind?',
    answer:
      'Consent is ongoing. An earlier yes does not carry forward, and you never owe a reason to stop.',
    category: 'Consent',
    sortOrder: 2,
  },
  {
    slug: 'confidential-testing',
    question: 'Where can I get tested without my family finding out?',
    answer:
      'ICTC centres offer free, confidential testing. Results are not shared with family or your college.',
    category: 'HIV & testing',
    sortOrder: 3,
  },
];

export const ASK_CATEGORIES = [
  'HIV & testing',
  'STIs',
  'Consent',
  'Relationships',
  'Campus support',
  'Something else',
] as const;

export type AskCategory = (typeof ASK_CATEGORIES)[number];
