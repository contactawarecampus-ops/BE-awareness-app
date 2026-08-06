import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import {
  INDEPENDENT_COLLEGE_DOMAIN,
  INDEPENDENT_COLLEGE_NAME,
} from '../common/constants/independent-college';
import { College } from '../entities/college.entity';
import { CollegeStaff } from '../entities/college-staff.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { Lesson } from '../entities/lesson.entity';
import { LessonProgress } from '../entities/lesson-progress.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { AssessmentQuestion } from '../entities/assessment-question.entity';
import { FaqEntry } from '../entities/faq-entry.entity';
import { QuizQuestion } from '../entities/quiz-question.entity';
import { ResourceLink } from '../entities/resource-link.entity';
import { Student } from '../entities/student.entity';
import { HIV_COURSE_SLUG, SEED_COURSES, SeedCourse } from './seed-courses.data';
import { ASSESSMENT_QUESTIONS } from './assessment-questions.data';
import { LESSON_CONTENT_BY_SLUG } from './lesson-content.data';
import { QUIZ_QUESTIONS_BY_MODULE } from './quiz-questions.data';
import { SEED_FAQ_ENTRIES, SEED_RESOURCE_LINKS } from './resources-faq.data';
import { isLocalDbHost } from '../database/db-host.util';

export const DEMO_STUDENT_EMAIL = 'student@democollege.edu';
export const DEMO_STUDENT_PASSWORD = 'Student@123';
export const DEMO_STAFF_EMAIL = 'dean@democollege.edu';
export const DEMO_STAFF_PASSWORD = 'Staff@123';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(College)
    private readonly colleges: Repository<College>,
    @InjectRepository(CollegeStaff)
    private readonly staff: Repository<CollegeStaff>,
    @InjectRepository(Student)
    private readonly students: Repository<Student>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(CourseModule)
    private readonly modules: Repository<CourseModule>,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(LessonProgress)
    private readonly lessonProgress: Repository<LessonProgress>,
    @InjectRepository(ModuleProgress)
    private readonly moduleProgress: Repository<ModuleProgress>,
    @InjectRepository(QuizQuestion)
    private readonly quizQuestions: Repository<QuizQuestion>,
    @InjectRepository(AssessmentQuestion)
    private readonly assessmentQuestions: Repository<AssessmentQuestion>,
    @InjectRepository(ResourceLink)
    private readonly resourceLinks: Repository<ResourceLink>,
    @InjectRepository(FaqEntry)
    private readonly faqEntries: Repository<FaqEntry>,
  ) {}

  async onModuleInit() {
    if (
      process.env.NODE_ENV === 'test' ||
      process.env.NODE_ENV === 'production'
    ) {
      return;
    }
    const enabled = this.config.get<string>('SEED_ON_BOOT', 'false') === 'true';
    if (!enabled) {
      return;
    }

    const host = this.config.get<string>('DB_HOST', 'localhost');
    const forceRemote =
      this.config.get<string>('SEED_ON_BOOT_FORCE', 'false') === 'true';
    if (!isLocalDbHost(host) && !forceRemote) {
      this.logger.warn(
        `SEED_ON_BOOT ignored for non-local DB_HOST (${host}). Set SEED_ON_BOOT_FORCE=true only if you intentionally want to seed a remote DB.`,
      );
      return;
    }

    await this.seed();
  }

  async seed() {
    this.logger.log('Seeding AwareCampus courses catalogue + demo student…');

    const college = await this.ensureCollege();
    await this.ensureIndependentCollege();
    const courseBySlug = await this.ensureCoursesCatalogue();
    const hivCourse = courseBySlug.get(HIV_COURSE_SLUG)!;
    const { lessonBySlug, moduleBySlug, createdContent } =
      await this.ensureHivContent(hivCourse.id);
    await this.ensureAssessmentQuestions(hivCourse.id);
    await this.ensureResourceLinks();
    await this.ensureFaqEntries();

    const student = await this.ensureDemoStudent(college.id);
    await this.ensureEnrollment(student.id, hivCourse.id);
    await this.ensureDemoStaff(college.id);

    if (createdContent) {
      await this.seedDemoProgress(student.id, lessonBySlug, moduleBySlug);
    }

    this.logger.log(
      `Seed ready. Courses: ${SEED_COURSES.length}. Demo student: ${DEMO_STUDENT_EMAIL}. Demo staff: ${DEMO_STAFF_EMAIL}`,
    );
  }

  private async ensureCollege(): Promise<College> {
    const existing = await this.colleges.findOne({
      where: { emailDomain: 'democollege.edu' },
    });
    if (existing) {
      existing.isIndependentPool = false;
      if (!existing.active) {
        existing.active = true;
        existing.activatedAt = existing.activatedAt ?? new Date();
      }
      return this.colleges.save(existing);
    }
    return this.colleges.save(
      this.colleges.create({
        name: 'Demo College of Karnataka',
        emailDomain: 'democollege.edu',
        active: true,
        isIndependentPool: false,
        activatedAt: new Date(),
        registrationMessage: null,
      }),
    );
  }

  private async ensureIndependentCollege(): Promise<College> {
    const existing = await this.colleges.findOne({
      where: [
        { emailDomain: INDEPENDENT_COLLEGE_DOMAIN },
        { isIndependentPool: true },
      ],
    });
    if (existing) {
      existing.name = INDEPENDENT_COLLEGE_NAME;
      existing.emailDomain = INDEPENDENT_COLLEGE_DOMAIN;
      existing.active = true;
      existing.isIndependentPool = true;
      existing.activatedAt = existing.activatedAt ?? new Date();
      return this.colleges.save(existing);
    }
    return this.colleges.save(
      this.colleges.create({
        name: INDEPENDENT_COLLEGE_NAME,
        emailDomain: INDEPENDENT_COLLEGE_DOMAIN,
        active: true,
        isIndependentPool: true,
        activatedAt: new Date(),
        registrationMessage: null,
      }),
    );
  }

  private async ensureDemoStaff(collegeId: string): Promise<CollegeStaff> {
    const existing = await this.staff.findOne({
      where: { email: DEMO_STAFF_EMAIL },
    });
    const passwordHash = await bcrypt.hash(DEMO_STAFF_PASSWORD, 12);
    if (existing) {
      existing.passwordHash = passwordHash;
      existing.collegeId = collegeId;
      existing.firstName = existing.firstName || 'Priya';
      existing.lastName = existing.lastName || 'Sharma';
      return this.staff.save(existing);
    }
    return this.staff.save(
      this.staff.create({
        firstName: 'Priya',
        lastName: 'Sharma',
        email: DEMO_STAFF_EMAIL,
        passwordHash,
        collegeId,
      }),
    );
  }

  private async ensureCoursesCatalogue(): Promise<Map<string, Course>> {
    const map = new Map<string, Course>();

    for (const seed of SEED_COURSES) {
      const course = await this.upsertCourse(seed);
      map.set(course.slug, course);
    }

    return map;
  }

  private async upsertCourse(seed: SeedCourse): Promise<Course> {
    const existing = await this.courses.findOne({
      where: { slug: seed.slug },
    });

    if (existing) {
      existing.title = seed.title;
      existing.status = seed.status;
      existing.plannedLessonCount = seed.plannedLessonCount;
      existing.estimatedMinutes = seed.estimatedMinutes;
      existing.sortOrder = seed.sortOrder;
      existing.passThresholdPercent = seed.passThresholdPercent ?? 70;
      existing.certificateOnPass = seed.certificateOnPass ?? true;
      return this.courses.save(existing);
    }

    return this.courses.save(
      this.courses.create({
        slug: seed.slug,
        title: seed.title,
        status: seed.status,
        plannedLessonCount: seed.plannedLessonCount,
        estimatedMinutes: seed.estimatedMinutes,
        sortOrder: seed.sortOrder,
        passThresholdPercent: seed.passThresholdPercent ?? 70,
        certificateOnPass: seed.certificateOnPass ?? true,
      }),
    );
  }

  private async ensureHivContent(courseId: string) {
    const hivSeed = SEED_COURSES.find((c) => c.slug === HIV_COURSE_SLUG)!;
    const existingModules = await this.modules.count({ where: { courseId } });
    const lessonBySlug = new Map<string, Lesson>();
    const moduleBySlug = new Map<string, CourseModule>();

    if (existingModules > 0) {
      const modules = await this.modules.find({
        where: { courseId },
        relations: ['lessons'],
      });
      const seedMods = hivSeed.modules ?? [];
      for (const seedMod of seedMods) {
        let mod = modules.find((m) => m.slug === seedMod.slug);
        if (!mod) {
          continue;
        }
        mod.title = seedMod.title;
        mod.description = seedMod.description;
        mod.minutes = seedMod.minutes;
        mod.reviewState = seedMod.reviewState;
        mod.number = seedMod.number;
        mod = await this.modules.save(mod);
        moduleBySlug.set(mod.slug, mod);

        for (let i = 0; i < seedMod.lessons.length; i++) {
          const seedLesson = seedMod.lessons[i];
          const content = LESSON_CONTENT_BY_SLUG[seedLesson.slug];
          let lesson = (mod.lessons ?? []).find(
            (l) => l.slug === seedLesson.slug,
          );
          if (!lesson) {
            continue;
          }
          lesson.title = seedLesson.title;
          lesson.kind = seedLesson.kind;
          lesson.minutes = seedLesson.minutes;
          lesson.sortOrder = i + 1;
          if (content) {
            lesson.body = content.body;
            lesson.callout = content.callout;
            lesson.tryIt = content.tryIt;
          }
          lesson = await this.lessons.save(lesson);
          lessonBySlug.set(lesson.slug, lesson);
        }
      }
      return { lessonBySlug, moduleBySlug, createdContent: false };
    }

    for (const seedMod of hivSeed.modules ?? []) {
      const mod = await this.modules.save(
        this.modules.create({
          slug: seedMod.slug,
          number: seedMod.number,
          title: seedMod.title,
          description: seedMod.description,
          minutes: seedMod.minutes,
          reviewState: seedMod.reviewState,
          courseId,
        }),
      );
      moduleBySlug.set(mod.slug, mod);

      for (let i = 0; i < seedMod.lessons.length; i++) {
        const seedLesson = seedMod.lessons[i];
        const content = LESSON_CONTENT_BY_SLUG[seedLesson.slug];
        const lesson = await this.lessons.save(
          this.lessons.create({
            slug: seedLesson.slug,
            title: seedLesson.title,
            kind: seedLesson.kind,
            minutes: seedLesson.minutes,
            sortOrder: i + 1,
            moduleId: mod.id,
            body: content?.body ?? [
              `${seedLesson.title}. Full lesson content will appear here.`,
            ],
            callout: content?.callout ?? null,
            tryIt: content?.tryIt ?? null,
          }),
        );
        lessonBySlug.set(lesson.slug, lesson);
      }
    }

    return { lessonBySlug, moduleBySlug, createdContent: true };
  }

  /** Upsert 5 questions per HIV module — safe to re-run. */
  private async ensureQuizQuestions(moduleBySlug: Map<string, CourseModule>) {
    for (const [moduleSlug, questions] of Object.entries(
      QUIZ_QUESTIONS_BY_MODULE,
    )) {
      const mod = moduleBySlug.get(moduleSlug);
      if (!mod) {
        continue;
      }
      for (const seed of questions) {
        const existing = await this.quizQuestions.findOne({
          where: { slug: seed.slug },
        });
        if (existing) {
          existing.prompt = seed.prompt;
          existing.options = seed.options;
          existing.correctOptionId = seed.correctOptionId;
          existing.notQuite = seed.notQuite;
          existing.sortOrder = seed.sortOrder;
          existing.moduleId = mod.id;
          await this.quizQuestions.save(existing);
          continue;
        }
        await this.quizQuestions.save(
          this.quizQuestions.create({
            slug: seed.slug,
            sortOrder: seed.sortOrder,
            prompt: seed.prompt,
            options: seed.options,
            correctOptionId: seed.correctOptionId,
            notQuite: seed.notQuite,
            moduleId: mod.id,
          }),
        );
      }
    }
  }

  /** Upsert 20 true/false final assessment questions — safe to re-run. */
  private async ensureAssessmentQuestions(courseId: string) {
    for (const seed of ASSESSMENT_QUESTIONS) {
      const existing = await this.assessmentQuestions.findOne({
        where: { slug: seed.slug },
      });
      if (existing) {
        existing.statement = seed.statement;
        existing.correctIsTrue = seed.correctIsTrue;
        existing.feedback = seed.feedback;
        existing.sortOrder = seed.sortOrder;
        existing.courseId = courseId;
        await this.assessmentQuestions.save(existing);
        continue;
      }
      await this.assessmentQuestions.save(
        this.assessmentQuestions.create({
          slug: seed.slug,
          sortOrder: seed.sortOrder,
          statement: seed.statement,
          correctIsTrue: seed.correctIsTrue,
          feedback: seed.feedback,
          courseId,
        }),
      );
    }
  }

  private async ensureResourceLinks() {
    for (const seed of SEED_RESOURCE_LINKS) {
      const existing = await this.resourceLinks.findOne({
        where: { slug: seed.slug },
      });
      if (existing) {
        existing.title = seed.title;
        existing.detail = seed.detail;
        existing.url = seed.url;
        existing.sortOrder = seed.sortOrder;
        existing.published = true;
        await this.resourceLinks.save(existing);
        continue;
      }
      await this.resourceLinks.save(
        this.resourceLinks.create({
          slug: seed.slug,
          title: seed.title,
          detail: seed.detail,
          url: seed.url,
          sortOrder: seed.sortOrder,
          published: true,
        }),
      );
    }
  }

  private async ensureFaqEntries() {
    for (const seed of SEED_FAQ_ENTRIES) {
      const existing = await this.faqEntries.findOne({
        where: { slug: seed.slug },
      });
      if (existing) {
        existing.question = seed.question;
        existing.answer = seed.answer;
        existing.category = seed.category;
        existing.sortOrder = seed.sortOrder;
        existing.published = true;
        await this.faqEntries.save(existing);
        continue;
      }
      await this.faqEntries.save(
        this.faqEntries.create({
          slug: seed.slug,
          question: seed.question,
          answer: seed.answer,
          category: seed.category,
          sortOrder: seed.sortOrder,
          published: true,
        }),
      );
    }
  }

  private async ensureDemoStudent(collegeId: string): Promise<Student> {
    const existing = await this.students.findOne({
      where: { email: DEMO_STUDENT_EMAIL },
    });
    if (existing) {
      return existing;
    }

    const passwordHash = await bcrypt.hash(DEMO_STUDENT_PASSWORD, 10);
    return this.students.save(
      this.students.create({
        firstName: 'Ananya',
        lastName: 'Rao',
        email: DEMO_STUDENT_EMAIL,
        passwordHash,
        department: 'B.Sc Nursing',
        year: 'Year 2',
        language: 'en',
        privacyPolicyAcceptedAt: new Date(),
        privacyContractAcceptedAt: new Date(),
        onboardingCompletedAt: new Date(),
        collegeId,
      }),
    );
  }

  private async ensureEnrollment(studentId: string, courseId: string) {
    const existing = await this.enrollments.findOne({
      where: { studentId, courseId },
    });
    if (existing) {
      return existing;
    }
    return this.enrollments.save(
      this.enrollments.create({ studentId, courseId }),
    );
  }

  private async seedDemoProgress(
    studentId: string,
    lessonBySlug: Map<string, Lesson>,
    moduleBySlug: Map<string, CourseModule>,
  ) {
    const existing = await this.moduleProgress.count({ where: { studentId } });
    if (existing > 0) {
      return;
    }

    await this.moduleProgress.save([
      this.moduleProgress.create({
        studentId,
        moduleId: moduleBySlug.get('m1')!.id,
        status: 'complete',
        lessonsDone: 4,
        quizScore: null,
      }),
      this.moduleProgress.create({
        studentId,
        moduleId: moduleBySlug.get('m2')!.id,
        status: 'in_progress',
        lessonsDone: 2,
        quizScore: null,
      }),
      this.moduleProgress.create({
        studentId,
        moduleId: moduleBySlug.get('m3')!.id,
        status: 'locked',
        lessonsDone: 0,
        quizScore: null,
      }),
      this.moduleProgress.create({
        studentId,
        moduleId: moduleBySlug.get('m4')!.id,
        status: 'locked',
        lessonsDone: 0,
        quizScore: null,
      }),
    ]);

    for (const slug of ['m1-l1', 'm1-l2', 'm1-l3', 'm1-l4', 'm2-l1', 'm2-l2']) {
      await this.lessonProgress.save(
        this.lessonProgress.create({
          studentId,
          lessonId: lessonBySlug.get(slug)!.id,
          status: 'done',
          progressPercent: 100,
          minutesRemaining: 0,
          completedAt: new Date(),
        }),
      );
    }

    await this.lessonProgress.save(
      this.lessonProgress.create({
        studentId,
        lessonId: lessonBySlug.get('m2-l3')!.id,
        status: 'current',
        progressPercent: 58,
        minutesRemaining: 4,
        completedAt: null,
      }),
    );

    for (const slug of [
      'm2-l4',
      'm3-l1',
      'm3-l2',
      'm3-l3',
      'm3-l4',
      'm4-l1',
      'm4-l2',
      'm4-l3',
      'm4-l4',
    ]) {
      await this.lessonProgress.save(
        this.lessonProgress.create({
          studentId,
          lessonId: lessonBySlug.get(slug)!.id,
          status: 'locked',
          progressPercent: 0,
          minutesRemaining: null,
          completedAt: null,
        }),
      );
    }
  }
}
