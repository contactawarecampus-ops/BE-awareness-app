import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { toPublicStudent } from '../auth/mappers/public-student.mapper';
import { AssessmentAttempt } from '../entities/assessment-attempt.entity';
import { Certificate } from '../entities/certificate.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { Lesson } from '../entities/lesson.entity';
import { LessonProgress } from '../entities/lesson-progress.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { Student } from '../entities/student.entity';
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
  ) {}

  /**
   * Awareness Hub catalogue. FE may title the screen "Awareness Hub";
   * backend resource name remains "courses".
   */
  async listCourses(studentId: string) {
    const courses = await this.courses.find({
      order: { sortOrder: 'ASC' },
    });

    const enrollments = await this.enrollments.find({
      where: { studentId },
    });
    const enrolledIds = new Set(enrollments.map((e) => e.courseId));

    return {
      courses: courses.map((course) => ({
        id: course.id,
        slug: course.slug,
        title: course.title,
        status: course.status,
        lessonCount: course.plannedLessonCount,
        estimatedMinutes: course.estimatedMinutes,
        action:
          course.status === 'available'
            ? ('start_program' as const)
            : ('coming_soon' as const),
        enrolled: enrolledIds.has(course.id),
        isDefault: course.slug === HIV_COURSE_SLUG,
      })),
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
        'Test results',
        'Sexual history',
        'Medical records',
        'Contacts or photos',
        'Location',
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
    // Heal accounts enrolled before bootstrap existed
    await bootstrapInitialProgress(
      {
        modules: this.modules,
        lessons: this.lessons,
        moduleProgress: this.moduleProgress,
        lessonProgress: this.lessonProgress,
      },
      studentId,
      course.id,
    );

    const modules = await this.modules.find({
      where: { courseId: course.id },
      relations: ['lessons'],
      order: { number: 'ASC' },
    });

    for (const mod of modules) {
      mod.lessons = (mod.lessons ?? []).sort(
        (a, b) => a.sortOrder - b.sortOrder,
      );
    }

    const allLessons = modules.flatMap((m) => m.lessons);
    const lessonIds = allLessons.map((l) => l.id);
    const moduleIds = modules.map((m) => m.id);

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

    const modulesDto = modules.map((mod) => {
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
      const parent = modules.find((m) => m.id === currentLesson.moduleId)!;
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
        modules: modules.length,
        lessons: lessonsTotal,
        estimatedMinutes: course.estimatedMinutes,
        certificateOnPass: course.certificateOnPass,
      },
    };
  }
}
