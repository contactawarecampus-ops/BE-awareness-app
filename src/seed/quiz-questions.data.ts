export type SeedQuizQuestion = {
  slug: string;
  sortOrder: number;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  notQuite: string;
};

/** 5 questions per HIV module (m1–m4). */
export const QUIZ_QUESTIONS_BY_MODULE: Record<string, SeedQuizQuestion[]> = {
  m1: [
    {
      slug: 'm1-q1',
      sortOrder: 1,
      prompt: 'Which of these can transmit HIV?',
      options: [
        { id: 'a', label: 'Sharing a water bottle' },
        { id: 'b', label: 'Unprotected sex with an infected partner' },
        { id: 'c', label: 'A mosquito bite' },
        { id: 'd', label: 'Hugging someone living with HIV' },
      ],
      correctOptionId: 'b',
      notQuite:
        'HIV is not spread by casual contact, mosquitoes, or sharing food. Sexual transmission and blood exposure are the main routes.',
    },
    {
      slug: 'm1-q2',
      sortOrder: 2,
      prompt: 'What does confidential HIV testing mean?',
      options: [
        { id: 'a', label: 'Your college gets a copy of the result' },
        { id: 'b', label: 'Your family is automatically informed' },
        { id: 'c', label: 'Results are not shared without your consent' },
        { id: 'd', label: 'Results are posted on a notice board' },
      ],
      correctOptionId: 'c',
      notQuite:
        'ICTC and similar services keep results confidential. They are not shared with family or college without your consent.',
    },
    {
      slug: 'm1-q3',
      sortOrder: 3,
      prompt: 'What does U=U mean for someone on effective HIV treatment?',
      options: [
        { id: 'a', label: 'They can never date anyone' },
        {
          id: 'b',
          label:
            'Undetectable viral load means HIV is not sexually transmitted',
        },
        { id: 'c', label: 'Treatment is optional once you feel well' },
        { id: 'd', label: 'HIV has been cured completely' },
      ],
      correctOptionId: 'b',
      notQuite:
        'U=U means undetectable = untransmittable: effective treatment can prevent sexual transmission. It is not the same as a cure.',
    },
    {
      slug: 'm1-q4',
      sortOrder: 4,
      prompt: 'Why does stigma around HIV persist?',
      options: [
        { id: 'a', label: 'Because myths travel faster than facts' },
        { id: 'b', label: 'Because HIV only affects one community' },
        { id: 'c', label: 'Because testing is illegal' },
        { id: 'd', label: 'Because treatment does not exist' },
      ],
      correctOptionId: 'a',
      notQuite:
        'Stigma is fuelled by misinformation and fear. Facts and respectful language help reduce it.',
    },
    {
      slug: 'm1-q5',
      sortOrder: 5,
      prompt: 'What is the most reliable way to know your HIV status?',
      options: [
        { id: 'a', label: 'Waiting for symptoms' },
        { id: 'b', label: 'Asking friends how you look' },
        { id: 'c', label: 'Getting tested' },
        { id: 'd', label: 'Checking social media advice' },
      ],
      correctOptionId: 'c',
      notQuite:
        'Only a test can confirm HIV status. Symptoms alone are not reliable.',
    },
  ],
  m2: [
    {
      slug: 'm2-q1',
      sortOrder: 1,
      prompt:
        'Which of these is the only reliable way to know if you have an STI?',
      options: [
        { id: 'a', label: 'Checking for visible symptoms' },
        { id: 'b', label: 'Asking your partner if they feel unwell' },
        { id: 'c', label: 'Getting tested' },
        { id: 'd', label: 'Waiting to see if anything develops' },
      ],
      correctOptionId: 'c',
      notQuite:
        'Many STIs are asymptomatic, so neither partner may feel anything unusual. Testing is the only way to know for certain.',
    },
    {
      slug: 'm2-q2',
      sortOrder: 2,
      prompt: 'Why can someone have an STI and feel completely fine?',
      options: [
        { id: 'a', label: 'Because STIs are not real' },
        { id: 'b', label: 'Because many infections are asymptomatic' },
        { id: 'c', label: 'Because only older adults get STIs' },
        { id: 'd', label: 'Because vitamins prevent all infections' },
      ],
      correctOptionId: 'b',
      notQuite:
        'Absence of symptoms does not mean absence of infection. That is why testing matters.',
    },
    {
      slug: 'm2-q3',
      sortOrder: 3,
      prompt: 'Which prevention approach is most realistic?',
      options: [
        { id: 'a', label: 'Relying on one perfect method alone' },
        {
          id: 'b',
          label: 'Layered prevention (condoms, testing, communication)',
        },
        { id: 'c', label: 'Ignoring the topic until marriage' },
        { id: 'd', label: 'Trusting appearance alone' },
      ],
      correctOptionId: 'b',
      notQuite:
        'No single step is perfect. Combining safer sex, testing, and honest communication is more realistic.',
    },
    {
      slug: 'm2-q4',
      sortOrder: 4,
      prompt: 'Where should you look for reliable sexual health information?',
      options: [
        { id: 'a', label: 'Anonymous forward messages in chat groups' },
        { id: 'b', label: 'Health ministry / NACO / campus health services' },
        { id: 'c', label: 'Any viral social media reel' },
        { id: 'd', label: 'Rumour from a hostel corridor' },
      ],
      correctOptionId: 'b',
      notQuite:
        'Prefer official health sources and campus services over rumours and unaudited social posts.',
    },
    {
      slug: 'm2-q5',
      sortOrder: 5,
      prompt:
        'A friend says they would “definitely know” if they had an STI. What is most helpful?',
      options: [
        { id: 'a', label: 'Agree — symptoms always appear quickly' },
        {
          id: 'b',
          label:
            'Explain many infections show no signs and a test is the way to know',
        },
        { id: 'c', label: 'Shame them for asking' },
        { id: 'd', label: 'Tell them to wait a year and see' },
      ],
      correctOptionId: 'b',
      notQuite:
        'Supportive, factual advice points people toward testing rather than fear or delay.',
    },
  ],
  m3: [
    {
      slug: 'm3-q1',
      sortOrder: 1,
      prompt: 'Consent must be:',
      options: [
        { id: 'a', label: 'Assumed if someone does not say no' },
        { id: 'b', label: 'Voluntary, informed, and ongoing' },
        { id: 'c', label: 'Valid forever after one yes' },
        { id: 'd', label: 'Unnecessary in a relationship' },
      ],
      correctOptionId: 'b',
      notQuite:
        'Consent is active and ongoing. Silence or pressure is not free consent.',
    },
    {
      slug: 'm3-q2',
      sortOrder: 2,
      prompt: 'If someone said yes earlier, can they change their mind?',
      options: [
        { id: 'a', label: 'No — a past yes locks them in' },
        { id: 'b', label: 'Yes — consent can be withdrawn at any point' },
        { id: 'c', label: 'Only if they give a written reason' },
        { id: 'd', label: 'Only after 24 hours' },
      ],
      correctOptionId: 'b',
      notQuite:
        'A past yes does not carry forward forever. Stopping when someone changes their mind is respect.',
    },
    {
      slug: 'm3-q3',
      sortOrder: 3,
      prompt: 'Boundaries in relationships are:',
      options: [
        { id: 'a', label: 'Personal limits that deserve respect' },
        { id: 'b', label: 'A sign someone does not care' },
        { id: 'c', label: 'Only for strangers' },
        { id: 'd', label: 'Optional if you are dating' },
      ],
      correctOptionId: 'a',
      notQuite:
        'Clear boundaries protect everyone. Mocking someone’s limits is not respectful communication.',
    },
    {
      slug: 'm3-q4',
      sortOrder: 4,
      prompt:
        'If a friend needs support after a difficult experience, you should:',
      options: [
        { id: 'a', label: 'Gossip so others can “help”' },
        {
          id: 'b',
          label: 'Listen without judgement and point to real support',
        },
        { id: 'c', label: 'Blame them for what happened' },
        { id: 'd', label: 'Ignore them until they forget' },
      ],
      correctOptionId: 'b',
      notQuite:
        'Support starts with believing and not blaming. Confidential listening and referrals help.',
    },
    {
      slug: 'm3-q5',
      sortOrder: 5,
      prompt: 'Pressure or fear during a decision means:',
      options: [
        { id: 'a', label: 'Consent is still valid' },
        { id: 'b', label: 'Consent is not freely given' },
        { id: 'c', label: 'Only the other person decides' },
        { id: 'd', label: 'It is too late to stop' },
      ],
      correctOptionId: 'b',
      notQuite:
        'Consent under pressure, fear, or confusion is not free consent.',
    },
  ],
  m4: [
    {
      slug: 'm4-q1',
      sortOrder: 1,
      prompt: 'What should you do before forwarding a shocking health claim?',
      options: [
        { id: 'a', label: 'Forward first, verify later' },
        { id: 'b', label: 'Pause and check a reliable source' },
        { id: 'c', label: 'Add more fear to get attention' },
        { id: 'd', label: 'Tag everyone in your class' },
      ],
      correctOptionId: 'b',
      notQuite:
        'Correcting myths and checking sources reduces stigma and harm.',
    },
    {
      slug: 'm4-q2',
      sortOrder: 2,
      prompt: 'If a friend confides a private health concern, you should:',
      options: [
        {
          id: 'a',
          label:
            'Keep their confidence unless there is serious immediate danger',
        },
        { id: 'b', label: 'Tell the hostel group for “awareness”' },
        { id: 'c', label: 'Post anonymously online' },
        { id: 'd', label: 'Joke about it later' },
      ],
      correctOptionId: 'a',
      notQuite:
        'Trust is part of support. Gossip about someone’s health is a form of stigma.',
    },
    {
      slug: 'm4-q3',
      sortOrder: 3,
      prompt: 'A non-judgemental response focuses on:',
      options: [
        { id: 'a', label: 'Labels and blame' },
        { id: 'b', label: 'Facts and practical options' },
        { id: 'c', label: 'Public shaming' },
        { id: 'd', label: 'Ignoring the person' },
      ],
      correctOptionId: 'b',
      notQuite: 'Curiosity and facts open doors; judgement closes them.',
    },
    {
      slug: 'm4-q4',
      sortOrder: 4,
      prompt:
        'Where can someone find confidential HIV testing support in India?',
      options: [
        { id: 'a', label: 'ICTC centres and the NACO helpline 1097' },
        { id: 'b', label: 'Random social media DMs' },
        { id: 'c', label: 'Public notice boards with names' },
        { id: 'd', label: 'Asking strangers to diagnose them' },
      ],
      correctOptionId: 'a',
      notQuite:
        'ICTCs and 1097 offer confidential information and pathways to testing.',
    },
    {
      slug: 'm4-q5',
      sortOrder: 5,
      prompt: 'AwareCampus education is meant to:',
      options: [
        { id: 'a', label: 'Diagnose and prescribe treatment' },
        { id: 'b', label: 'Educate — not diagnose or treat' },
        { id: 'c', label: 'Replace campus counselling' },
        { id: 'd', label: 'Share your answers with your college' },
      ],
      correctOptionId: 'b',
      notQuite:
        'AwareCampus educates. Personal medical advice belongs with health services, not the app.',
    },
  ],
};
