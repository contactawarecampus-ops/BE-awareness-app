export type SeedAssessmentQuestion = {
  slug: string;
  sortOrder: number;
  statement: string;
  correctIsTrue: boolean;
  feedback: string;
};

/** 20 true/false items for the HIV & Sexual Health final assessment. */
export const ASSESSMENT_QUESTIONS: SeedAssessmentQuestion[] = [
  {
    slug: 'fa-q01',
    sortOrder: 1,
    statement:
      'HIV can be transmitted by sharing food, utensils, or toilets with someone who has HIV.',
    correctIsTrue: false,
    feedback:
      'HIV is not spread through casual contact. It requires specific bodily fluids entering the bloodstream.',
  },
  {
    slug: 'fa-q02',
    sortOrder: 2,
    statement:
      'Someone living with HIV who has an undetectable viral load does not sexually transmit HIV (U=U).',
    correctIsTrue: true,
    feedback:
      'Undetectable = untransmittable. Effective treatment can prevent sexual transmission — it is not a cure.',
  },
  {
    slug: 'fa-q03',
    sortOrder: 3,
    statement: 'Mosquitoes can spread HIV from person to person.',
    correctIsTrue: false,
    feedback:
      'HIV does not survive or replicate in mosquitoes. Bites are not a transmission route.',
  },
  {
    slug: 'fa-q04',
    sortOrder: 4,
    statement:
      'Confidential HIV testing means results are not shared without your consent.',
    correctIsTrue: true,
    feedback:
      'ICTC and similar services keep results confidential unless you choose to share them.',
  },
  {
    slug: 'fa-q05',
    sortOrder: 5,
    statement:
      'Waiting for symptoms is a reliable way to know your HIV status.',
    correctIsTrue: false,
    feedback:
      'Many people have no early symptoms. Only a test can confirm HIV status.',
  },
  {
    slug: 'fa-q06',
    sortOrder: 6,
    statement: 'Many STIs can be present with no noticeable symptoms.',
    correctIsTrue: true,
    feedback:
      'Asymptomatic infections are common — that is why testing matters even when you feel fine.',
  },
  {
    slug: 'fa-q07',
    sortOrder: 7,
    statement:
      'You can tell whether someone has an STI by looking at them.',
    correctIsTrue: false,
    feedback:
      'Appearance is not a diagnosis. Testing is the only reliable way to know.',
  },
  {
    slug: 'fa-q08',
    sortOrder: 8,
    statement:
      'Layered prevention (condoms, testing, and communication) is more realistic than one perfect method alone.',
    correctIsTrue: true,
    feedback:
      'No single step is perfect. Combining safer sex, testing, and honest talk is more practical.',
  },
  {
    slug: 'fa-q09',
    sortOrder: 9,
    statement:
      'Anonymous forwards in chat groups are a reliable source of sexual health facts.',
    correctIsTrue: false,
    feedback:
      'Prefer NACO, ICTC, campus health services, and other official sources over rumours.',
  },
  {
    slug: 'fa-q10',
    sortOrder: 10,
    statement: 'Consent must be voluntary, informed, and ongoing.',
    correctIsTrue: true,
    feedback:
      'Consent is active. Silence, pressure, or fear do not equal free consent.',
  },
  {
    slug: 'fa-q11',
    sortOrder: 11,
    statement:
      'If someone said yes earlier, they cannot change their mind later.',
    correctIsTrue: false,
    feedback:
      'Consent can be withdrawn at any point. A past yes does not lock anyone in.',
  },
  {
    slug: 'fa-q12',
    sortOrder: 12,
    statement:
      'Boundaries in a relationship are personal limits that deserve respect.',
    correctIsTrue: true,
    feedback:
      'Clear boundaries protect everyone. Mocking someone’s limits is not respectful.',
  },
  {
    slug: 'fa-q13',
    sortOrder: 13,
    statement:
      'Pressure or fear during a decision still counts as valid consent.',
    correctIsTrue: false,
    feedback:
      'Consent under pressure, fear, or confusion is not freely given.',
  },
  {
    slug: 'fa-q14',
    sortOrder: 14,
    statement:
      'If a friend confides a private health concern, you should keep their confidence unless there is serious immediate danger.',
    correctIsTrue: true,
    feedback:
      'Trust is part of support. Gossip about someone’s health spreads stigma.',
  },
  {
    slug: 'fa-q15',
    sortOrder: 15,
    statement:
      'You should forward shocking health claims immediately so everyone is “aware”.',
    correctIsTrue: false,
    feedback:
      'Pause and check a reliable source first. Spreading myths fuels stigma and harm.',
  },
  {
    slug: 'fa-q16',
    sortOrder: 16,
    statement:
      'ICTC centres and the NACO helpline 1097 offer confidential HIV information and testing pathways.',
    correctIsTrue: true,
    feedback:
      'These are established, confidential routes for information and testing support in India.',
  },
  {
    slug: 'fa-q17',
    sortOrder: 17,
    statement:
      'AwareCampus diagnoses HIV and prescribes treatment for students.',
    correctIsTrue: false,
    feedback:
      'AwareCampus educates. Personal medical care belongs with health services, not the app.',
  },
  {
    slug: 'fa-q18',
    sortOrder: 18,
    statement:
      'Stigma around HIV is often fuelled by myths travelling faster than facts.',
    correctIsTrue: true,
    feedback:
      'Facts and respectful language help reduce stigma. Fear and misinformation feed it.',
  },
  {
    slug: 'fa-q19',
    sortOrder: 19,
    statement:
      'Your college receives your individual quiz and assessment answer choices.',
    correctIsTrue: false,
    feedback:
      'Colleges see completion and aggregate outcomes — not which options you picked on each question.',
  },
  {
    slug: 'fa-q20',
    sortOrder: 20,
    statement:
      'A non-judgemental response focuses on facts and practical options rather than blame.',
    correctIsTrue: true,
    feedback:
      'Curiosity and facts open doors; judgement and labels close them.',
  },
];
