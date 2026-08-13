import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { CollegeCourseAccessService } from '../college/college-course-access.service';
import { AssessmentAttempt } from '../entities/assessment-attempt.entity';
import { AssessmentQuestion } from '../entities/assessment-question.entity';
import { Certificate } from '../entities/certificate.entity';
import { Course } from '../entities/course.entity';
import { CourseModule } from '../entities/course-module.entity';
import { Enrollment } from '../entities/enrollment.entity';
import { ModuleProgress } from '../entities/module-progress.entity';
import { Student } from '../entities/student.entity';
import { HIV_COURSE_SLUG } from '../seed/seed-courses.data';
import {
  allocateCertificateCode,
  isCertificateUniqueViolation,
  normalizeCertificateCode,
} from './certificate-code.util';
import { isAssessmentUnlocked } from './dashboard.utils';
import { SubmitAssessmentDto } from './dto/submit-assessment.dto';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

@Injectable()
export class StudentAssessmentService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Student)
    private readonly students: Repository<Student>,
    @InjectRepository(Enrollment)
    private readonly enrollments: Repository<Enrollment>,
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(CourseModule)
    private readonly modules: Repository<CourseModule>,
    @InjectRepository(ModuleProgress)
    private readonly moduleProgress: Repository<ModuleProgress>,
    @InjectRepository(AssessmentQuestion)
    private readonly questions: Repository<AssessmentQuestion>,
    @InjectRepository(AssessmentAttempt)
    private readonly attempts: Repository<AssessmentAttempt>,
    @InjectRepository(Certificate)
    private readonly certificates: Repository<Certificate>,
    private readonly courseAccess: CollegeCourseAccessService,
  ) {}

  async getAssessment(studentId: string) {
    const { course, modulesTotal } =
      await this.assertAssessmentAccess(studentId);

    const rows = await this.questions.find({
      where: { courseId: course.id },
      select: ['slug', 'sortOrder', 'statement'],
      order: { sortOrder: 'ASC' },
    });
    if (rows.length === 0) {
      throw new NotFoundException('Assessment not found');
    }

    const lastAttempt = await this.attempts.findOne({
      where: { studentId, courseId: course.id },
      select: [
        'percent',
        'passed',
        'createdAt',
        'updatedAt',
        'correctCount',
        'total',
      ],
    });

    const certificate = await this.certificates.findOne({
      where: { studentId, courseId: course.id },
      select: ['code'],
    });

    return {
      course: {
        id: course.slug,
        title: course.title,
        passThresholdPercent: course.passThresholdPercent,
      },
      questionCount: rows.length,
      format: 'true_false' as const,
      modulesRequired: modulesTotal,
      previousAttempt: lastAttempt
        ? {
            percent: lastAttempt.percent,
            passed: lastAttempt.passed,
            correctCount: lastAttempt.correctCount,
            total: lastAttempt.total,
            submittedAt: (
              lastAttempt.updatedAt ?? lastAttempt.createdAt
            ).toISOString(),
          }
        : null,
      certificateCode: certificate?.code ?? null,
      questions: rows.map((q) => ({
        id: q.slug,
        statement: q.statement,
      })),
    };
  }

  async submitAssessment(studentId: string, dto: SubmitAssessmentDto) {
    return this.dataSource.transaction(async (manager) => {
      const enrollmentsRepo = manager.getRepository(Enrollment);
      const coursesRepo = manager.getRepository(Course);
      const modulesRepo = manager.getRepository(CourseModule);
      const moduleProgressRepo = manager.getRepository(ModuleProgress);
      const questionsRepo = manager.getRepository(AssessmentQuestion);
      const attemptsRepo = manager.getRepository(AssessmentAttempt);
      const certificatesRepo = manager.getRepository(Certificate);

      const enrollment = await enrollmentsRepo.findOne({
        where: { studentId },
        order: { enrolledAt: 'DESC' },
      });
      if (!enrollment) {
        throw new NotFoundException('Assessment not found');
      }

      await this.courseAccess.assertLearningAllowed(
        studentId,
        enrollment.courseId,
      );

      const course = await coursesRepo.findOne({
        where: { id: enrollment.courseId },
      });
      if (!course || course.slug !== HIV_COURSE_SLUG) {
        throw new NotFoundException('Assessment not found');
      }

      const modules = await modulesRepo.find({
        where: { courseId: course.id },
        select: ['id', 'number'],
        order: { number: 'ASC' },
      });
      if (modules.length === 0) {
        throw new NotFoundException('Assessment not found');
      }

      const progressRows = await moduleProgressRepo.find({
        where: {
          studentId,
          moduleId: In(modules.map((m) => m.id)),
        },
        select: ['moduleId', 'status'],
      });
      const statusByModule = new Map(
        progressRows.map((p) => [p.moduleId, p.status]),
      );
      const unlocked = isAssessmentUnlocked(
        modules.map((m) => statusByModule.get(m.id) ?? 'locked'),
      );
      if (!unlocked) {
        throw new ForbiddenException(
          'Complete all lessons before the final assessment',
        );
      }

      const bank = await questionsRepo.find({
        where: { courseId: course.id },
        order: { sortOrder: 'ASC' },
      });
      if (bank.length === 0) {
        throw new NotFoundException('Assessment not found');
      }

      const answerByQuestion = new Map<string, boolean>();
      for (const answer of dto.answers) {
        const qid = answer.questionId.trim();
        if (!SLUG_PATTERN.test(qid) || qid.length > 64) {
          throw new BadRequestException('Invalid question id');
        }
        if (answerByQuestion.has(qid)) {
          throw new BadRequestException('Duplicate answer for a question');
        }
        answerByQuestion.set(qid, answer.answer);
      }

      if (answerByQuestion.size !== bank.length) {
        throw new BadRequestException(
          'Submit exactly one answer for each question',
        );
      }

      const results: {
        questionId: string;
        correct: boolean;
        selected: boolean;
        correctIsTrue: boolean;
        feedback: string;
      }[] = [];

      let correctCount = 0;
      for (const question of bank) {
        const selected = answerByQuestion.get(question.slug);
        if (selected === undefined) {
          throw new BadRequestException(
            'Submit exactly one answer for each question',
          );
        }
        const isCorrect = selected === question.correctIsTrue;
        if (isCorrect) {
          correctCount += 1;
        }
        results.push({
          questionId: question.slug,
          correct: isCorrect,
          selected,
          correctIsTrue: question.correctIsTrue,
          feedback: question.feedback,
        });
      }

      const total = bank.length;
      const percent = Math.round((correctCount / total) * 100);
      const passed = percent >= course.passThresholdPercent;

      // Retake replaces the previous attempt — one row per student/course
      const attempt = await attemptsRepo.findOne({
        where: { studentId, courseId: course.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (attempt) {
        attempt.correctCount = correctCount;
        attempt.total = total;
        attempt.percent = percent;
        attempt.passed = passed;
        await attemptsRepo.save(attempt);
      } else {
        try {
          await attemptsRepo.save(
            attemptsRepo.create({
              studentId,
              courseId: course.id,
              correctCount,
              total,
              percent,
              passed,
            }),
          );
        } catch (error) {
          // Concurrent first submit — update the winner's row
          if (!isCertificateUniqueViolation(error)) {
            throw error;
          }
          const raced = await attemptsRepo.findOne({
            where: { studentId, courseId: course.id },
            lock: { mode: 'pessimistic_write' },
          });
          if (!raced) {
            throw error;
          }
          raced.correctCount = correctCount;
          raced.total = total;
          raced.percent = percent;
          raced.passed = passed;
          await attemptsRepo.save(raced);
        }
      }

      let certificate: {
        code: string;
        issuedAt: string;
        scorePercent: number;
      } | null = null;

      if (passed && course.certificateOnPass) {
        let cert = await certificatesRepo.findOne({
          where: { studentId, courseId: course.id },
          lock: { mode: 'pessimistic_write' },
        });

        if (!cert) {
          const code = await allocateCertificateCode(manager);
          cert = certificatesRepo.create({
            code,
            studentId,
            courseId: course.id,
            scorePercent: percent,
            modulesCompleted: modules.length,
            modulesTotal: modules.length,
            issuedAt: new Date(),
          });
          try {
            await certificatesRepo.save(cert);
          } catch (error) {
            // Parallel first-pass for same student — keep the winning row
            if (!isCertificateUniqueViolation(error)) {
              throw error;
            }
            const existing = await certificatesRepo.findOne({
              where: { studentId, courseId: course.id },
              lock: { mode: 'pessimistic_write' },
            });
            if (!existing) {
              throw error;
            }
            cert = existing;
            if (percent > cert.scorePercent) {
              cert.scorePercent = percent;
              await certificatesRepo.save(cert);
            }
          }
        } else if (percent > cert.scorePercent) {
          cert.scorePercent = percent;
          await certificatesRepo.save(cert);
        }

        certificate = {
          code: cert.code,
          issuedAt: cert.issuedAt.toISOString(),
          scorePercent: cert.scorePercent,
        };
      } else {
        const existing = await certificatesRepo.findOne({
          where: { studentId, courseId: course.id },
          select: ['code', 'issuedAt', 'scorePercent'],
        });
        if (existing) {
          certificate = {
            code: existing.code,
            issuedAt: existing.issuedAt.toISOString(),
            scorePercent: existing.scorePercent,
          };
        }
      }

      return {
        correctCount,
        total,
        percent,
        passed,
        passThresholdPercent: course.passThresholdPercent,
        results,
        certificate,
        retakeAllowed: true,
      };
    });
  }

  async getCertificate(studentId: string) {
    const enrollment = await this.enrollments.findOne({
      where: { studentId },
      order: { enrolledAt: 'DESC' },
    });
    if (!enrollment) {
      throw new NotFoundException('Certificate not found');
    }

    const course = await this.courses.findOne({
      where: { id: enrollment.courseId },
      select: ['id', 'slug', 'title'],
    });
    if (!course) {
      throw new NotFoundException('Certificate not found');
    }

    return this.getCertificateForCourse(studentId, course.slug);
  }

  /** All awareness programmes + whether this student has earned each certificate. */
  async listCertificates(studentId: string) {
    const courses = await this.courses.find({
      order: { sortOrder: 'ASC' },
      select: [
        'id',
        'slug',
        'title',
        'status',
        'plannedLessonCount',
        'estimatedMinutes',
        'sortOrder',
      ],
    });

    const certs = await this.certificates.find({
      where: { studentId },
    });
    const byCourseId = new Map(certs.map((c) => [c.courseId, c]));

    return {
      courses: courses.map((course) => {
        const cert = byCourseId.get(course.id);
        const code = cert ? normalizeCertificateCode(cert.code) : null;
        return {
          slug: course.slug,
          title: course.title,
          status: course.status,
          lessonCount: course.plannedLessonCount,
          estimatedMinutes: course.estimatedMinutes,
          certificate: code
            ? {
                code,
                scorePercent: cert!.scorePercent,
                completedOn: formatCompletedOn(cert!.issuedAt),
                issuedAt: cert!.issuedAt.toISOString(),
              }
            : null,
        };
      }),
    };
  }

  async getCertificateForCourse(studentId: string, courseSlug: string) {
    const slug = courseSlug?.trim();
    if (!slug || !SLUG_PATTERN.test(slug)) {
      throw new NotFoundException('Certificate not found');
    }

    const course = await this.courses.findOne({
      where: { slug },
      select: ['id', 'slug', 'title'],
    });
    if (!course) {
      throw new NotFoundException('Certificate not found');
    }

    const cert = await this.certificates.findOne({
      where: { studentId, courseId: course.id },
    });
    if (!cert) {
      throw new NotFoundException('Certificate not found');
    }

    const student = await this.students.findOne({
      where: { id: studentId },
      relations: ['college'],
    });
    if (!student) {
      throw new NotFoundException('Certificate not found');
    }

    return this.toCertificateDto(cert, student, course);
  }

  private toCertificateDto(
    cert: Certificate,
    student: Student,
    course: Pick<Course, 'slug' | 'title'>,
  ) {
    const code = normalizeCertificateCode(cert.code);
    if (!code) {
      throw new NotFoundException('Certificate not found');
    }
    return {
      code,
      studentName: `${student.firstName} ${student.lastName}`,
      firstName: student.firstName,
      lastName: student.lastName,
      college: student.college.name,
      course: {
        id: course.slug,
        title: course.title,
      },
      scorePercent: cert.scorePercent,
      modulesCompleted: cert.modulesCompleted,
      modulesTotal: cert.modulesTotal,
      modulesLabel: `${cert.modulesCompleted} / ${cert.modulesTotal}`,
      issuedAt: cert.issuedAt.toISOString(),
      completedOn: formatCompletedOn(cert.issuedAt),
    };
  }

  private async assertAssessmentAccess(studentId: string) {
    const enrollment = await this.enrollments.findOne({
      where: { studentId },
      order: { enrolledAt: 'DESC' },
    });
    if (!enrollment) {
      throw new NotFoundException('Assessment not found');
    }

    await this.courseAccess.assertLearningAllowed(
      studentId,
      enrollment.courseId,
    );

    const course = await this.courses.findOne({
      where: { id: enrollment.courseId },
    });
    if (!course || course.slug !== HIV_COURSE_SLUG) {
      throw new NotFoundException('Assessment not found');
    }

    const modules = await this.modules.find({
      where: { courseId: course.id },
      select: ['id'],
      order: { number: 'ASC' },
    });
    if (modules.length === 0) {
      throw new NotFoundException('Assessment not found');
    }

    const progressRows = await this.moduleProgress.find({
      where: {
        studentId,
        moduleId: In(modules.map((m) => m.id)),
      },
      select: ['moduleId', 'status'],
    });
    const statusByModule = new Map(
      progressRows.map((p) => [p.moduleId, p.status]),
    );
    const unlocked = isAssessmentUnlocked(
      modules.map((m) => statusByModule.get(m.id) ?? 'locked'),
    );
    if (!unlocked) {
      throw new ForbiddenException(
        'Complete all lessons before the final assessment',
      );
    }

    return { course, modulesTotal: modules.length };
  }
}

function formatCompletedOn(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
