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
      'HIV stands for Human Immunodeficiency Virus. It is a virus that attacks the immune system — the body’s defence against infections.',
      'HIV and AIDS are not the same thing. AIDS is an advanced stage of untreated HIV, when the immune system is severely weakened. With treatment, most people living with HIV never develop AIDS.',
      'Today, people with HIV can live long, healthy lives when they start and stay on treatment.',
    ],
    callout:
      'HIV is a virus. AIDS is an advanced stage of untreated HIV. People with HIV can live long, healthy lives with treatment.',
    tryIt: {
      prompt: 'Is HIV and AIDS the same thing?',
      options: [
        {
          id: 'a',
          label: 'Yes',
          correct: false,
          feedback:
            'Not quite — HIV is the virus. AIDS is an advanced stage of untreated HIV. They are related, but not the same.',
        },
        {
          id: 'b',
          label: 'No',
          correct: true,
          feedback:
            'Correct — HIV is the virus; AIDS is a late stage of untreated HIV. Treatment prevents that progression for most people.',
        },
      ],
    },
  },
  'm1-l2': {
    body: [
      'HIV spreads only through specific body fluids in specific situations — not through everyday contact.',
      'Main routes include unprotected sex, sharing needles, mother-to-child transmission during pregnancy, birth or breastfeeding, and blood transfusion where screening is not in place.',
      'Hugging, sharing food, holding hands, toilets, and mosquito bites do not transmit HIV.',
    ],
    callout: 'HIV spreads only through specific body fluids.',
    tryIt: {
      prompt: 'Which of these can transmit HIV?',
      options: [
        {
          id: 'a',
          label: 'Hugging',
          correct: false,
          feedback: 'Hugging does not transmit HIV. Casual contact is safe.',
        },
        {
          id: 'b',
          label: 'Sharing food',
          correct: false,
          feedback: 'Sharing food does not transmit HIV.',
        },
        {
          id: 'c',
          label: 'Sharing needles',
          correct: true,
          feedback:
            'Yes — sharing needles can transmit HIV because blood can pass from one person to another.',
        },
        {
          id: 'd',
          label: 'Holding hands',
          correct: false,
          feedback: 'Holding hands does not transmit HIV.',
        },
      ],
    },
  },
  'm1-l3': {
    body: [
      'Myths about HIV still circulate — mosquito bites, public toilets, sharing food, kissing, and sweat are often blamed wrongly.',
      'Fear grows when myths travel faster than facts. Checking a reliable source before sharing a claim protects everyone.',
      'Mosquitoes do not spread HIV. Everyday contact does not either.',
    ],
    callout: 'Fear grows because of myths—not facts.',
    tryIt: {
      prompt: 'True or false: Mosquitoes can spread HIV.',
      options: [
        {
          id: 'a',
          label: 'True',
          correct: false,
          feedback:
            'False — HIV does not survive or replicate in mosquitoes. Bites are not a transmission route.',
        },
        {
          id: 'b',
          label: 'False',
          correct: true,
          feedback:
            'Correct — mosquitoes cannot spread HIV. That myth fuels unnecessary fear.',
        },
      ],
    },
  },
  'm1-l4': {
    body: [
      'HIV today is manageable. Testing, treatment, and support make a huge difference.',
      'U=U means Undetectable = Untransmittable: when treatment keeps viral load undetectable, HIV is not sexually transmitted.',
      'Living with HIV includes dignity, healthcare follow-up, and freedom from stigma — not a closed-off life.',
    ],
    callout: 'Treatment saves lives.',
    tryIt: {
      prompt: 'Can someone with HIV live a normal life?',
      options: [
        {
          id: 'a',
          label: 'Yes',
          correct: true,
          feedback:
            'Yes — with treatment, people living with HIV can study, work, and have relationships like anyone else.',
        },
        {
          id: 'b',
          label: 'No',
          correct: false,
          feedback:
            'Not true today. Treatment lets most people living with HIV lead full, healthy lives.',
        },
      ],
    },
  },
  'm2-l1': {
    body: [
      'Prevention reduces risk. It includes protection during sex, safer practices, consent, and never sharing needles.',
      'No single step is perfect alone. Combining protection, testing, and honest communication is realistic prevention.',
      'Knowledge helps you choose what fits your life — not shame.',
    ],
    callout: 'Knowledge prevents risk.',
    tryIt: {
      prompt: 'What’s the most effective approach to reducing HIV risk?',
      options: [
        {
          id: 'a',
          label: 'Ignoring the topic until something feels wrong',
          correct: false,
          feedback:
            'Waiting for symptoms is unreliable. Prevention and testing work earlier.',
        },
        {
          id: 'b',
          label:
            'Combining protection, testing awareness, and clear communication',
          correct: true,
          feedback:
            'Yes — layered prevention is practical and more effective than one perfect method alone.',
        },
      ],
    },
  },
  'm2-l2': {
    body: [
      'Testing matters because many people have no early symptoms. Feeling fine is not the same as knowing your status.',
      'Confidential testing means results are not shared without your consent. ICTC centres and similar services protect privacy.',
      'The window period is a short time after exposure when a test might not yet detect infection — follow clinic guidance on when to retest.',
    ],
    callout: 'Testing early protects everyone.',
    tryIt: {
      prompt: 'Should someone wait until symptoms appear before testing?',
      options: [
        {
          id: 'a',
          label: 'Yes',
          correct: false,
          feedback:
            'No — many infections have no early symptoms. Waiting delays care and can put others at risk.',
        },
        {
          id: 'b',
          label: 'No',
          correct: true,
          feedback:
            'Correct — test based on risk and guidance, not on whether you feel unwell.',
        },
      ],
    },
  },
  'm2-l3': {
    body: [
      'HIV can be managed with antiretroviral therapy (ART) — daily medication that suppresses the virus.',
      'Regular follow-up and sticking to treatment help people stay healthy and, when undetectable, prevent sexual transmission (U=U).',
      'Treatment is medical care, not a moral judgment.',
    ],
    callout: 'Treatment works.',
    tryIt: {
      prompt: 'Can HIV be managed?',
      options: [
        {
          id: 'a',
          label: 'Yes',
          correct: true,
          feedback:
            'Yes — ART manages HIV effectively for most people who start and stay on treatment.',
        },
        {
          id: 'b',
          label: 'No',
          correct: false,
          feedback:
            'HIV cannot always be cured yet, but it can be managed very effectively with treatment.',
        },
      ],
    },
  },
  'm2-l4': {
    body: [
      'Supporting someone living with HIV means respect, privacy, empathy, and refusing discrimination.',
      'Never share someone’s status without permission. Confidentiality builds trust.',
      'Listen first. Ask how you can help. Point to confidential services when useful — without taking over their choices.',
    ],
    callout: 'Confidentiality builds trust.',
    tryIt: {
      prompt:
        'Should someone’s HIV status be shared without permission?',
      options: [
        {
          id: 'a',
          label: 'Yes',
          correct: false,
          feedback:
            'No — sharing without consent breaks trust and can cause serious harm. Keep confidence.',
        },
        {
          id: 'b',
          label: 'No',
          correct: true,
          feedback:
            'Correct — status is private. Share only if they ask you to, or in rare cases of serious immediate danger with proper guidance.',
        },
      ],
    },
  },
  'm3-l1': {
    body: [
      'Sexual health is part of overall health — it includes information, prevention, consent, and access to care without shame.',
      'Reliable health information helps you make decisions. Rumours and fear do the opposite.',
      'Looking after sexual health is responsible, not “promiscuous”.',
    ],
    callout: 'Sexual health is health — not shame.',
    tryIt: {
      prompt: 'Which approach supports sexual health best?',
      options: [
        {
          id: 'a',
          label: 'Avoiding all information so you stay “pure”',
          correct: false,
          feedback:
            'Avoiding information increases risk. Accurate knowledge supports safer choices.',
        },
        {
          id: 'b',
          label:
            'Learning facts, practising consent, and using reliable care when needed',
          correct: true,
          feedback:
            'Yes — information, consent, and care are the foundation of sexual health.',
        },
      ],
    },
  },
  'm3-l2': {
    body: [
      'STIs (sexually transmitted infections) are common. Many are treatable, and many have no clear symptoms for a long time.',
      'Absence of symptoms is not evidence of absence of infection — testing is the only reliable way to know.',
      'Prevention, testing, and treatment reduce harm for you and partners.',
    ],
    callout:
      'Absence of symptoms is not evidence of absence of infection.',
    tryIt: {
      prompt:
        'A friend says: “I’d know if I had something.” What’s most helpful to say?',
      options: [
        {
          id: 'a',
          label:
            '“A lot of infections don’t show anything — a test is the only way to be sure.”',
          correct: true,
          feedback:
            'Yes — factual, and it points to something they can do.',
        },
        {
          id: 'b',
          label: '“You’d definitely have noticed by now.”',
          correct: false,
          feedback:
            'Not quite — many infections are silent for a long time. A test is the only way to know.',
        },
      ],
    },
  },
  'm3-l3': {
    body: [
      'Consent is voluntary, informed, and ongoing. Pressure, fear, or confusion means it is not free consent.',
      'Silence or going along is not the same as an enthusiastic yes. Anyone can change their mind at any time.',
      'Checking in is care — not awkwardness.',
    ],
    callout: 'Consent is active — not assumed.',
    tryIt: {
      prompt: 'If someone said yes earlier, can they change their mind?',
      options: [
        {
          id: 'a',
          label: 'No — a past yes always continues',
          correct: false,
          feedback:
            'Incorrect — consent can be withdrawn at any point. A past yes does not lock anyone in.',
        },
        {
          id: 'b',
          label: 'Yes — consent can be withdrawn at any time',
          correct: true,
          feedback:
            'Correct — stopping when someone changes their mind is respect, not rejection.',
        },
      ],
    },
  },
  'm3-l4': {
    body: [
      'Healthy relationships include respect, clear boundaries, honest communication, and safety.',
      'Boundaries are personal limits. Hearing them without mockery keeps everyone safer.',
      'If something feels wrong, you can pause, leave, and seek support — from friends, campus counselling, or helplines.',
    ],
    callout: 'Clear boundaries protect everyone involved.',
    tryIt: {
      prompt: 'What does a healthy response to someone’s boundary look like?',
      options: [
        {
          id: 'a',
          label: 'Pressuring them until they give in',
          correct: false,
          feedback:
            'Pressure breaks consent. Healthy responses respect limits the first time.',
        },
        {
          id: 'b',
          label: 'Listening and respecting the limit without mockery',
          correct: true,
          feedback:
            'Yes — respect and communication are the core of healthy relationships.',
        },
      ],
    },
  },
  'm4-l1': {
    body: [
      'Language shapes dignity. Phrases that blame or dehumanise people living with HIV deepen stigma.',
      'Prefer person-first, factual language: “person living with HIV” rather than labels that reduce someone to a diagnosis.',
      'Correcting harmful language kindly is a form of care.',
    ],
    callout: 'Respectful language reduces stigma.',
    tryIt: {
      prompt: 'Which phrasing is more respectful?',
      options: [
        {
          id: 'a',
          label: 'Using a slur or reducing someone to their diagnosis',
          correct: false,
          feedback:
            'That language fuels stigma. Use factual, person-first wording instead.',
        },
        {
          id: 'b',
          label: '“A person living with HIV” — factual and person-first',
          correct: true,
          feedback:
            'Yes — person-first language keeps dignity at the centre.',
        },
      ],
    },
  },
  'm4-l2': {
    body: [
      'Supporting a friend includes listening, protecting privacy, and helping them find trusted care if they want it.',
      'You do not have to fix everything. Being present and non-judgemental already helps.',
      'Mental health support — campus counselling, friends who listen, and professional helplines — matters alongside physical health.',
    ],
    callout: 'Support starts with believing and not blaming.',
    tryIt: {
      prompt:
        'A classmate tells you they are living with HIV. What’s the better first response?',
      options: [
        {
          id: 'a',
          label: 'Ask personal medical details and tell others “so they know”',
          correct: false,
          feedback:
            'That breaks confidentiality and trust. Keep their confidence.',
        },
        {
          id: 'b',
          label:
            'Thank them for trusting you, keep it private, and ask how you can support them',
          correct: true,
          feedback:
            'Yes — privacy, empathy, and asking what they need are respectful support.',
        },
      ],
    },
  },
  'm4-l3': {
    body: [
      'Trusted information usually comes from health ministries, NACO, WHO, ICTC centres, campus health services, and qualified clinicians.',
      'Anonymous forwards that only spread panic are not reliable. Ask: who wrote this, when, and what can I do next?',
      'AwareCampus educates — it does not diagnose or treat. Use local services for personal medical advice.',
    ],
    callout: 'If it only spreads panic, question the source.',
    tryIt: {
      prompt: 'Where should you check a shocking sexual-health claim first?',
      options: [
        {
          id: 'a',
          label: 'Forward it in the group chat so everyone is “aware”',
          correct: false,
          feedback:
            'Pause first. Forwarding myths spreads stigma and harm.',
        },
        {
          id: 'b',
          label:
            'A reliable source such as NACO, ICTC, campus health, or WHO guidance',
          correct: true,
          feedback:
            'Correct — official and clinical sources beat anonymous forwards.',
        },
      ],
    },
  },
  'm4-l4': {
    body: [
      'You have covered HIV basics, prevention and testing, sexual health and consent, and how to break stigma.',
      'Big ideas: facts over myths, testing over assumptions, consent over pressure, confidentiality over gossip.',
      'The final assessment checks understanding — not perfection. Take your time, and use what you learned.',
    ],
    callout: 'Facts, consent, and care — that’s the core of this course.',
    tryIt: {
      prompt: 'What is the best takeaway before the final assessment?',
      options: [
        {
          id: 'a',
          label: 'Feelings alone are enough to know someone’s HIV or STI status',
          correct: false,
          feedback:
            'Feelings and appearance are not a diagnosis. Testing and facts matter.',
        },
        {
          id: 'b',
          label:
            'Use facts, testing, consent, and respectful support — not myths or stigma',
          correct: true,
          feedback:
            'Exactly — that’s the course in one line. You’re ready to revise and take the assessment.',
        },
      ],
    },
  },
};
