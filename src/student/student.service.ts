import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { toPublicStudent } from '../auth/mappers/public-student.mapper';
import { CollegeCourseAccessService } from '../college/college-course-access.service';
import {
  resolveCourseLocked,
  resolveCourseVisible,
} from '../college/college-course-enablement';
import { AssessmentAttempt } from '../entities/assessment-attempt.entity';
import { Certificate } from '../entities/certificate.entity';
import { CollegeCourseSetting } from '../entities/college-course-setting.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { Lesson } from '../entities/lesson.entity';
import { LessonProgress } from '../entities/lesson-progress.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { PasswordResetToken } from '../entities/password-reset-token.entity';
import { Student } from '../entities/student.entity';
import { StudentInvitation } from '../entities/student-invitation.entity';
import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';
import { bootstrapInitialProgress } from './bootstrap-initial-progress';
import {
  buildStudentInitials,
  computeOverallPercent,
  isAssessmentUnlocked,
} from './dashboard.utils';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { normalizeCertificateCode } from './certificate-code.util';
import {
  CachedCourseCurriculum,
  StudentContentCacheService,
} from './student-content-cache.service';

@Injectable()
export class StudentService {
  constructor(
    @InjectRepository(Student)
    private readonly students: Repository<Student>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(CourseModule)
    private readonly modules: Repository<CourseModule>,
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    @InjectRepository(LessonProgress)
    private readonly lessonProgress: Repository<LessonProgress>,
    @InjectRepository(ModuleProgress)
    private readonly moduleProgress: Repository<ModuleProgress>,
    @InjectRepository(AssessmentAttempt)
    private readonly assessmentAttempts: Repository<AssessmentAttempt>,
    @InjectRepository(Certificate)
    private readonly certificates: Repository<Certificate>,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokens: Repository<PasswordResetToken>,
    @InjectRepository(StudentInvitation)
    private readonly invitations: Repository<StudentInvitation>,
    @InjectRepository(CollegeCourseSetting)
    private readonly courseSettings: Repository<CollegeCourseSetting>,
    private readonly contentCache: StudentContentCacheService,
    private readonly courseAccess: CollegeCourseAccessService,
  ) {}

  /**
   * Awareness Hub catalogue. FE may title the screen "Awareness Hub";
   * backend resource name remains "courses".
   *
   * Soft hide: available courses that are not Visible are omitted unless the
   * student is already enrolled. Locked programmes stay listed (when Visible
   * or enrolled) with action "locked".
   */
  async listCourses(studentId: string) {
    const student = await this.students.findOne({ where: { id: studentId } });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const [courses, enrollments, settings] = await Promise.all([
      this.courses.find({
        order: { sortOrder: 'ASC' },
      }),
      this.enrollments.find({
        where: { studentId },
      }),
      student.collegeId
        ? this.courseSettings.find({ where: { collegeId: student.collegeId } })
        : Promise.resolve([] as CollegeCourseSetting[]),
    ]);

    const enrolledIds = new Set(enrollments.map((e) => e.courseId));
    const settingsByCourseId = new Map(
      settings.map((row) => [row.courseId, row]),
    );

    const listed = courses.filter((course) => {
      if (course.status !== 'available') return true;
      if (enrolledIds.has(course.id)) return true;
      return resolveCourseVisible(
        course.slug,
        settingsByCourseId.get(course.id),
      );
    });

    return {
      courses: listed.map((course) => {
        const setting = settingsByCourseId.get(course.id);
        const locked =
          course.status === 'available' &&
          resolveCourseLocked(course.slug, setting);
        let action: 'start_program' | 'coming_soon' | 'locked';
        if (course.status !== 'available') {
          action = 'coming_soon';
        } else if (locked) {
          action = 'locked';
        } else {
          action = 'start_program';
        }
        return {
          id: course.id,
          slug: course.slug,
          title: course.title,
          status: course.status,
          lessonCount: course.plannedLessonCount,
          estimatedMinutes: course.estimatedMinutes,
          action,
          enrolled: enrolledIds.has(course.id),
          isDefault: course.slug === HIV_COURSE_SLUG,
        };
      }),
    };
  }

  async getProfile(studentId: string) {
    const student = await this.students.findOne({
      where: { id: studentId },
      relations: ['college'],
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return {
      ...toPublicStudent(student),
      emailEditable: false,
      privacyNever: [
        'HIV status',
        'Medical records',
        'Test results',
        'Sexual history',
        'Contact lists',
        'Photos',
        'Live location',
      ],
    };
  }

  async updateProfile(studentId: string, dto: UpdateProfileDto) {
    const student = await this.students.findOne({
      where: { id: studentId },
      relations: ['college'],
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    if (dto.firstName !== undefined) {
      student.firstName = dto.firstName;
    }
    if (dto.lastName !== undefined) {
      student.lastName = dto.lastName;
    }
    if (dto.language !== undefined) {
      student.language = dto.language;
    }
    if (dto.department !== undefined) {
      student.department = dto.department;
    }
    if (dto.year !== undefined) {
      student.year = dto.year;
    }

    const saved = await this.students.save(student);
    return toPublicStudent(saved);
  }

  async updatePreferences(studentId: string, dto: UpdatePreferencesDto) {
    const student = await this.students.findOne({
      where: { id: studentId },
      relations: ['college'],
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    if (dto.language !== undefined) {
      student.language = dto.language;
    }
    if (dto.department !== undefined) {
      student.department = dto.department;
    }
    if (dto.year !== undefined) {
      student.year = dto.year;
    }
    if (
      dto.privacyContractAccepted === true &&
      !student.privacyContractAcceptedAt
    ) {
      student.privacyContractAcceptedAt = new Date();
    }

    const hasLanguage = Boolean(student.language);
    const hasPrivacyContract = Boolean(student.privacyContractAcceptedAt);
    if (
      hasLanguage &&
      hasPrivacyContract &&
      !student.onboardingCompletedAt &&
      dto.language !== undefined
    ) {
      // Completing the language step (after privacy contract) finishes onboarding
      student.onboardingCompletedAt = new Date();
    }

    const saved = await this.students.save(student);
    return toPublicStudent(saved);
  }

  async getDashboard(studentId: string) {
    const student = await this.students.findOne({
      where: { id: studentId },
      relations: ['college'],
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const enrollment = await this.enrollments.findOne({
      where: { studentId },
      relations: ['course'],
      order: { enrolledAt: 'DESC' },
    });
    if (!enrollment) {
      throw new NotFoundException('No active course enrollment');
    }

    const course = enrollment.course;
    await this.courseAccess.assertLearningAllowed(studentId, course.id);

    // Curriculum graph is static — cache it (no lesson bodies).
    const curriculum = await this.getCourseCurriculum(course.id);

    // Cheap bootstrap: one EXISTS using cached first-module id (skip for returning students).
    await this.ensureInitialProgress(studentId, curriculum);

    const allLessons = curriculum.modules.flatMap((m) => m.lessons);
    const lessonIds = allLessons.map((l) => l.id);
    const moduleIds = curriculum.modules.map((m) => m.id);

    const [lessonProgRows, moduleProgRows, hasPassed, certificate] =
      await Promise.all([
        lessonIds.length
          ? this.lessonProgress.find({
              where: { studentId, lessonId: In(lessonIds) },
            })
          : Promise.resolve([] as LessonProgress[]),
        moduleIds.length
          ? this.moduleProgress.find({
              where: { studentId, moduleId: In(moduleIds) },
            })
          : Promise.resolve([] as ModuleProgress[]),
        this.assessmentAttempts.exist({
          where: { studentId, courseId: course.id, passed: true },
        }),
        this.certificates.findOne({
          where: { studentId, courseId: course.id },
          select: ['code'],
        }),
      ]);
    const hasCertificate = Boolean(certificate);
    const courseComplete = hasPassed || hasCertificate;
    const safeCertificateCode = normalizeCertificateCode(certificate?.code);

    const lessonProgByLessonId = new Map(
      lessonProgRows.map((row) => [row.lessonId, row]),
    );
    const moduleProgByModuleId = new Map(
      moduleProgRows.map((row) => [row.moduleId, row]),
    );

    const modulesDto = curriculum.modules.map((mod) => {
      const mp = moduleProgByModuleId.get(mod.id);
      const lessonsTotal = mod.lessons.length;
      const lessonsDto = mod.lessons.map((lesson) => {
        const lp = lessonProgByLessonId.get(lesson.id);
        return {
          id: lesson.slug,
          title: lesson.title,
          kind: lesson.kind,
          minutes: lesson.minutes,
          status: lp?.status ?? 'locked',
        };
      });

      const lessonsDone =
        mp?.lessonsDone ?? lessonsDto.filter((l) => l.status === 'done').length;

      // Heal: all lessons done → module complete (no separate module quiz)
      let status = mp?.status ?? 'locked';
      if (
        lessonsDone >= lessonsTotal &&
        lessonsTotal > 0 &&
        status === 'in_progress'
      ) {
        status = 'complete';
        if (mp) {
          mp.status = 'complete';
          mp.lessonsDone = lessonsDone;
          void this.moduleProgress.save(mp);
        }
      }

      return {
        id: mod.slug,
        number: mod.number,
        title: mod.title,
        description: mod.description,
        minutes: mod.minutes,
        reviewState: mod.reviewState,
        status,
        lessonsDone,
        lessonsTotal,
        quizScore: mp?.quizScore ?? null,
        lessons: lessonsDto,
      };
    });

    const lessonsDone = modulesDto.reduce((sum, m) => sum + m.lessonsDone, 0);
    const lessonsTotal = allLessons.length;
    const modulesDone = modulesDto.filter(
      (m) => m.status === 'complete',
    ).length;
    const overallPercent = computeOverallPercent(
      modulesDone,
      modulesDto.length,
      courseComplete,
    );

    const currentLesson = allLessons.find((lesson) => {
      const lp = lessonProgByLessonId.get(lesson.id);
      return lp?.status === 'current';
    });

    let resume: {
      moduleId: string;
      moduleNumber: number;
      lessonId: string;
      lessonNumber: number;
      lessonsTotal: number;
      title: string;
      progressPercent: number;
      minutesRemaining: number;
    } | null = null;

    if (currentLesson) {
      const parent = curriculum.modules.find((m) =>
        m.lessons.some((l) => l.id === currentLesson.id),
      )!;
      const lp = lessonProgByLessonId.get(currentLesson.id)!;
      const lessonNumber =
        parent.lessons.findIndex((l) => l.id === currentLesson.id) + 1;

      resume = {
        moduleId: parent.slug,
        moduleNumber: parent.number,
        lessonId: currentLesson.slug,
        lessonNumber,
        lessonsTotal: parent.lessons.length,
        title: currentLesson.title,
        progressPercent: lp.progressPercent,
        minutesRemaining: lp.minutesRemaining ?? currentLesson.minutes,
      };
    }

    const assessmentUnlocked = isAssessmentUnlocked(
      modulesDto.map((m) => m.status),
    );

    return {
      student: {
        id: student.id,
        firstName: student.firstName,
        lastName: student.lastName,
        initials: buildStudentInitials(student.firstName, student.lastName),
        email: student.email,
        department: student.department,
        year: student.year,
      },
      college: {
        id: student.college.id,
        name: student.college.name,
        emailDomain: student.college.emailDomain,
      },
      course: {
        id: course.id,
        title: course.title,
        estimatedMinutes: course.estimatedMinutes,
        passThresholdPercent: course.passThresholdPercent,
        certificateOnPass: course.certificateOnPass,
      },
      resume,
      modules: modulesDto,
      assessment: {
        locked: !assessmentUnlocked,
        unlocksAfter: 'all_modules' as const,
        passThresholdPercent: course.passThresholdPercent,
        message: assessmentUnlocked
          ? 'Final assessment is unlocked'
          : 'Final assessment unlocks after all lessons',
        detail: assessmentUnlocked
          ? `You need ${course.passThresholdPercent}% to earn your certificate.`
          : `Complete all lessons to unlock the final assessment. You need ${course.passThresholdPercent}% to earn your certificate.`,
      },
      certificate: {
        // Only mark earned when a valid AC-YYYY-###### code exists for this student/course.
        earned: Boolean(safeCertificateCode),
        code: safeCertificateCode,
      },
      progress: {
        overallPercent,
        lessonsDone,
        lessonsTotal,
      },
      catalogue: {
        modules: curriculum.modules.length,
        lessons: lessonsTotal,
        estimatedMinutes: course.estimatedMinutes,
        certificateOnPass: course.certificateOnPass,
      },
    };
  }

  private async getCourseCurriculum(
    courseId: string,
  ): Promise<CachedCourseCurriculum> {
    return this.contentCache.getOrSetCourseCurriculum(courseId, async () => {
      const modules = await this.modules.find({
        where: { courseId },
        order: { number: 'ASC' },
        select: [
          'id',
          'slug',
          'number',
          'title',
          'description',
          'minutes',
          'reviewState',
        ],
      });

      const moduleIds = modules.map((m) => m.id);
      const lessonRows =
        moduleIds.length === 0
          ? []
          : await this.lessons.find({
              where: { moduleId: In(moduleIds) },
              select: [
                'id',
                'slug',
                'title',
                'kind',
                'minutes',
                'sortOrder',
                'moduleId',
              ],
              order: { sortOrder: 'ASC' },
            });

      const lessonsByModule = new Map<string, typeof lessonRows>();
      for (const lesson of lessonRows) {
        const list = lessonsByModule.get(lesson.moduleId) ?? [];
        list.push(lesson);
        lessonsByModule.set(lesson.moduleId, list);
      }

      const cachedModules = modules.map((mod) => {
        const modLessons = lessonsByModule.get(mod.id) ?? [];
        return {
          id: mod.id,
          slug: mod.slug,
          number: mod.number,
          title: mod.title,
          description: mod.description,
          minutes: mod.minutes,
          reviewState: mod.reviewState,
          lessons: modLessons.map((lesson) => ({
            id: lesson.id,
            slug: lesson.slug,
            title: lesson.title,
            kind: lesson.kind,
            minutes: lesson.minutes,
            sortOrder: lesson.sortOrder,
          })),
        };
      });

      const firstModule = cachedModules[0] ?? null;
      const firstLesson = firstModule?.lessons[0] ?? null;

      return {
        courseId,
        modules: cachedModules,
        firstModuleId: firstModule?.id ?? null,
        firstLessonId: firstLesson?.id ?? null,
      };
    });
  }

  /**
   * Returning students: single EXISTS. New enrollees: insert first module/lesson
   * using cached ids (no extra curriculum queries on the read path).
   */
  private async ensureInitialProgress(
    studentId: string,
    curriculum: CachedCourseCurriculum,
  ): Promise<void> {
    if (!curriculum.firstModuleId || !curriculum.firstLessonId) {
      return;
    }

    const alreadyStarted = await this.moduleProgress.exist({
      where: { studentId, moduleId: curriculum.firstModuleId },
    });
    if (alreadyStarted) {
      return;
    }

    // Fall back to shared helper for insert + unique-violation race handling.
    await bootstrapInitialProgress(
      {
        modules: this.modules,
        lessons: this.lessons,
        moduleProgress: this.moduleProgress,
        lessonProgress: this.lessonProgress,
      },
      studentId,
      curriculum.courseId,
    );
  }

  /**
   * GDPR-style portable export of everything we store for this student.
   * Never includes password hashes or raw assessment answers (answers are not stored).
   */
  async exportData(studentId: string) {
    const student = await this.students.findOne({
      where: { id: studentId },
      relations: ['college'],
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const [enrollments, lessonRows, moduleRows, attempts, certificates] =
      await Promise.all([
        this.enrollments.find({
          where: { studentId },
          relations: ['course'],
          order: { enrolledAt: 'ASC' },
        }),
        this.lessonProgress.find({
          where: { studentId },
          relations: ['lesson'],
          order: { updatedAt: 'ASC' },
        }),
        this.moduleProgress.find({
          where: { studentId },
          relations: ['module'],
          order: { updatedAt: 'ASC' },
        }),
        this.assessmentAttempts.find({
          where: { studentId },
          relations: ['course'],
          order: { updatedAt: 'ASC' },
        }),
        this.certificates.find({
          where: { studentId },
          relations: ['course'],
          order: { issuedAt: 'ASC' },
        }),
      ]);

    const exportedAt = new Date().toISOString();

    return {
      exportedAt,
      format: 'awarecampus.student.v1' as const,
      notice:
        'This file contains account, progress, and certificate records. AwareCampus does not store health status, test results, or individual quiz answers.',
      profile: {
        ...toPublicStudent(student),
        privacyPolicyAcceptedAt:
          student.privacyPolicyAcceptedAt?.toISOString() ?? null,
        privacyContractAcceptedAt:
          student.privacyContractAcceptedAt?.toISOString() ?? null,
        onboardingCompletedAt:
          student.onboardingCompletedAt?.toISOString() ?? null,
        createdAt: student.createdAt.toISOString(),
        updatedAt: student.updatedAt.toISOString(),
      },
      enrollments: enrollments.map((row) => ({
        courseSlug: row.course?.slug ?? null,
        courseTitle: row.course?.title ?? null,
        enrolledAt: row.enrolledAt.toISOString(),
      })),
      lessonProgress: lessonRows.map((row) => ({
        lessonSlug: row.lesson?.slug ?? null,
        lessonTitle: row.lesson?.title ?? null,
        status: row.status,
        completedAt: row.completedAt?.toISOString() ?? null,
        updatedAt: row.updatedAt.toISOString(),
      })),
      moduleProgress: moduleRows.map((row) => ({
        moduleNumber: row.module?.number ?? null,
        moduleTitle: row.module?.title ?? null,
        status: row.status,
        updatedAt: row.updatedAt.toISOString(),
      })),
      assessmentAttempts: attempts.map((row) => ({
        courseSlug: row.course?.slug ?? null,
        courseTitle: row.course?.title ?? null,
        correctCount: row.correctCount,
        total: row.total,
        percent: row.percent,
        passed: row.passed,
        updatedAt: row.updatedAt.toISOString(),
      })),
      certificates: certificates.map((row) => ({
        code: row.code,
        courseSlug: row.course?.slug ?? null,
        courseTitle: row.course?.title ?? null,
        scorePercent: row.scorePercent,
        modulesCompleted: row.modulesCompleted,
        modulesTotal: row.modulesTotal,
        issuedAt: row.issuedAt.toISOString(),
      })),
    };
  }

  /** Permanently delete the student and cascaded progress / cert / token rows. */
  async deleteAccount(studentId: string) {
    const student = await this.students.findOne({ where: { id: studentId } });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    await this.invitations.update(
      { linkedStudentId: studentId },
      { linkedStudentId: null },
    );
    await this.resetTokens.delete({ studentId });
    // Progress / enrollments / attempts / certificates cascade via FK onDelete.
    await this.students.delete({ id: studentId });

    return {
      deleted: true as const,
      message:
        'Your account and associated learning data have been permanently deleted.',
    };
  }
}
