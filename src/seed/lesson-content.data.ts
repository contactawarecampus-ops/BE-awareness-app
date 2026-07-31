import { LessonTryIt } from '../entities/lesson.entity';

/** Rich content keyed by lesson slug — kept separate from catalogue metadata. */
export const LESSON_CONTENT_BY_SLUG: Record<
  string,
  {
    body: string[];
    callout: string | null;
    tryIt: LessonTryIt | null;
  }
> = {
  'm1-l1': {
    body: [
      'HIV is a virus that attacks the immune system. It is not spread by casual contact — sharing food, toilets, hugs, or mosquito bites.',
      'Knowing what does and does not transmit HIV reduces fear and stigma, and helps people make informed choices.',
    ],
    callout: 'Casual contact does not transmit HIV.',
    tryIt: null,
  },
  'm1-l2': {
    body: [
      'Prevention includes safer sex practices, not sharing needles, and knowing your status through testing.',
      'Testing centres such as ICTCs offer confidential services. Early knowledge protects you and others.',
    ],
    callout: 'Testing is confidential — and the only way to know for sure.',
    tryIt: null,
  },
  'm1-l3': {
    body: [
      'Treatment today can suppress the virus so that people with HIV live long, healthy lives.',
      'When viral load is undetectable, HIV is not sexually transmitted — often summarised as U=U (undetectable = untransmittable).',
    ],
    callout: 'Treatment changes what an HIV diagnosis means.',
    tryIt: null,
  },
  'm1-l4': {
    body: [
      'Stigma persists because myths travel faster than facts — and because fear is easier than understanding.',
      'Sorting myth from fact is a skill: check the source, ask what evidence exists, and avoid shaming language.',
    ],
    callout: 'Stigma is learned — and it can be unlearned.',
    tryIt: null,
  },
  'm2-l1': {
    body: [
      'STIs (sexually transmitted infections) are common among sexually active people worldwide, including young adults.',
      'Many people never realise how widespread they are because symptoms are often mild or absent.',
    ],
    callout: 'Common does not mean shameful — it means worth knowing about.',
    tryIt: null,
  },
  'm2-l2': {
    body: [
      'Prevention that works includes condoms, mutual testing, vaccination where available (e.g. HPV), and honest communication.',
      'No single step is perfect alone. Layered prevention is realistic prevention.',
    ],
    callout: 'Prevention is practical, not perfectionist.',
    tryIt: null,
  },
  'm2-l3': {
    body: [
      'Many sexually transmitted infections are asymptomatic — they cause no noticeable signs for long periods. Someone can feel completely well and still have an infection.',
      'This is why "I feel fine" is not the same as "I don\'t have anything", and why testing — not appearance or symptoms — is the only reliable way to know. Testing awareness, rather than fear, is the point of this lesson.',
    ],
    callout: 'Absence of symptoms is not evidence of absence of infection.',
    tryIt: {
      prompt: 'A friend says: "I\'d know if I had something." What\'s most helpful to say?',
      options: [
        {
          id: 'a',
          label:
            '"A lot of infections don\'t show anything — a test is the only way to be sure."',
          correct: true,
          feedback: 'Yes — factual, and it points to something they can do.',
        },
        {
          id: 'b',
          label: '"You\'d definitely have noticed by now."',
          correct: false,
          feedback:
            'Not quite — many infections are silent for a long time. A test is the only way to know.',
        },
      ],
    },
  },
  'm2-l4': {
    body: [
      'Rumour spreads on chat groups and social media. Reliable information usually comes from health ministries, NACO, WHO, or campus health centres.',
      'Ask: Who wrote this? When? Is it selling fear — or offering a next step you can take?',
    ],
    callout: 'If it only spreads panic, question the source.',
    tryIt: null,
  },
  'm3-l1': {
    body: [
      'Consent is voluntary, informed, and ongoing. Pressure, fear, or confusion means it is not free consent.',
      'Silence or going along is not the same as an enthusiastic yes.',
    ],
    callout: 'Consent is active — not assumed.',
    tryIt: null,
  },
  'm3-l2': {
    body: [
      'Consent can be withdrawn at any point. An earlier yes does not lock anyone into continuing.',
      'Stopping when someone changes their mind is respect, not rejection.',
    ],
    callout: 'A past yes does not carry forward forever.',
    tryIt: null,
  },
  'm3-l3': {
    body: [
      'Boundaries are personal limits. Communicating them clearly — and hearing someone else’s — keeps relationships safer.',
      'Respectful communication includes listening without interrupting and not mocking someone’s limits.',
    ],
    callout: 'Clear boundaries protect everyone involved.',
    tryIt: null,
  },
  'm3-l4': {
    body: [
      'If someone needs support after a difficult experience, listen without judgement and point them to campus counselling or trusted helplines.',
      'You do not have to fix everything — being present and confidential already helps.',
    ],
    callout: 'Support starts with believing and not blaming.',
    tryIt: null,
  },
  'm4-l1': {
    body: [
      'Myths about HIV and sexuality still circulate in hostels and group chats. Naming them reduces their power.',
      'Practice: pause before forwarding — and correct kindly when you can.',
    ],
    callout: 'Correcting a myth is a form of care.',
    tryIt: null,
  },
  'm4-l2': {
    body: [
      'If a friend confides in you, keep their confidence unless there is immediate danger of serious harm.',
      'Gossip about someone’s health or private life is a form of stigma.',
    ],
    callout: 'Trust is part of support.',
    tryIt: null,
  },
  'm4-l3': {
    body: [
      'Responding without judgement means focusing on facts and options — not labels or shame.',
      'Tone matters as much as content. Curiosity beats accusation.',
    ],
    callout: 'Judgement closes doors; curiosity opens them.',
    tryIt: null,
  },
  'm4-l4': {
    body: [
      'Real help includes ICTC testing centres, the NACO helpline 1097, and your campus health or counselling centre.',
      'AwareCampus educates — it does not diagnose or treat. Use local services for personal medical advice.',
    ],
    callout: 'Help is available — and it can stay confidential.',
    tryIt: null,
  },
};
