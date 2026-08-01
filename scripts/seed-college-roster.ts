/**
 * Demo roster dump for college Students page.
 * Creates 50 democollege students with mixed progress/cert status.
 *
 * Usage: npm run seed:roster
 */
process.env.SEED_ON_BOOT = 'false';

import { NestFactory } from '@nestjs/core';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Like, Repository } from 'typeorm';
import { AppModule } from '../src/app.module';
import { AssessmentAttempt } from '../src/entities/assessment-attempt.entity';
import { Certificate } from '../src/entities/certificate.entity';
import { College } from '../src/entities/college.entity';
import { Course } from '../src/entities/course.entity';
import { CourseModule } from '../src/entities/course-module.entity';
import { Enrollment } from '../src/entities/enrollment.entity';
import { ModuleProgress } from '../src/entities/module-progress.entity';
import { Student } from '../src/entities/student.entity';
import { HIV_COURSE_SLUG } from '../src/seed/seed-courses.data';

const COLLEGE_DOMAIN = 'democollege.edu';
const EMAIL_PREFIX = 'roster';
const COUNT = 50;
const PASSWORD = 'Student@123';

const FIRST_NAMES = [
  'Aarav', 'Ananya', 'Diya', 'Ishaan', 'Kavya', 'Meera', 'Neha', 'Om',
  'Priya', 'Rohan', 'Saanvi', 'Tanvi', 'Vikram', 'Zara', 'Aditi', 'Kabir',
  'Lakshmi', 'Nikhil', 'Pooja', 'Rahul', 'Sneha', 'Varun', 'Yash', 'Fatima',
  'Arjun', 'Divya', 'Karthik', 'Nisha', 'Siddharth', 'Trisha',
];

const LAST_NAMES = [
  'Rao', 'Sharma', 'Patel', 'Nair', 'Iyer', 'Khan', 'Reddy', 'Menon',
  'Desai', 'Joshi', 'Gupta', 'Singh', 'Kulkarni', 'Sheikh', 'Pillai', 'Das',
];

const DEPARTMENTS = ['B.Sc Nursing', 'B.E', 'B.Com', 'B.A'];
const YEARS = ['1', '2', '3'];

type RosterProfile =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'certified';

function profileForIndex(i: number): RosterProfile {
  if (i < 10) return 'not_started';
  if (i < 25) return 'in_progress';
  if (i < 35) return 'completed';
  return 'certified';
}

function pick<T>(arr: T[], i: number): T {
  return arr[i % arr.length];
}

async function main() {
  console.log(`Seeding ${COUNT} college roster students (batched)…`);
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const colleges = app.get<Repository<College>>(getRepositoryToken(College));
    const courses = app.get<Repository<Course>>(getRepositoryToken(Course));
    const modulesRepo = app.get<Repository<CourseModule>>(
      getRepositoryToken(CourseModule),
    );
    const students = app.get<Repository<Student>>(getRepositoryToken(Student));
    const enrollments = app.get<Repository<Enrollment>>(
      getRepositoryToken(Enrollment),
    );
    const moduleProgress = app.get<Repository<ModuleProgress>>(
      getRepositoryToken(ModuleProgress),
    );
    const certificates = app.get<Repository<Certificate>>(
      getRepositoryToken(Certificate),
    );
    const attempts = app.get<Repository<AssessmentAttempt>>(
      getRepositoryToken(AssessmentAttempt),
    );

    const college = await colleges.findOne({
      where: { emailDomain: COLLEGE_DOMAIN },
    });
    if (!college) {
      throw new Error(
        `College ${COLLEGE_DOMAIN} not found. Run npm run seed first.`,
      );
    }

    const course = await courses.findOne({ where: { slug: HIV_COURSE_SLUG } });
    if (!course) {
      throw new Error(
        `Course ${HIV_COURSE_SLUG} not found. Run npm run seed first.`,
      );
    }

    const courseModules = await modulesRepo.find({
      where: { courseId: course.id },
      order: { number: 'ASC' },
    });
    if (courseModules.length === 0) {
      throw new Error('HIV course has no modules. Run npm run seed first.');
    }

    console.log('Clearing previous roster* demo students…');
    const existing = await students.find({
      where: { email: Like(`${EMAIL_PREFIX}%@${COLLEGE_DOMAIN}`) },
      select: ['id'],
    });
    if (existing.length > 0) {
      const ids = existing.map((s) => s.id);
      // Child rows cascade on student delete for enrollments/progress/certs/attempts.
      await students.delete(ids);
      console.log(`Removed ${ids.length} previous roster students.`);
    }

    const passwordHash = await bcrypt.hash(PASSWORD, 10);
    const now = new Date();
    const summary = {
      not_started: 0,
      in_progress: 0,
      completed: 0,
      certified: 0,
    };

    const studentRows: Array<Partial<Student> & { email: string }> = [];
    const profiles: RosterProfile[] = [];

    for (let i = 1; i <= COUNT; i++) {
      const profile = profileForIndex(i - 1);
      profiles.push(profile);
      summary[profile] += 1;
      studentRows.push({
        firstName: pick(FIRST_NAMES, i * 3),
        lastName: pick(LAST_NAMES, i * 7),
        email: `${EMAIL_PREFIX}${String(i).padStart(2, '0')}@${COLLEGE_DOMAIN}`,
        passwordHash,
        department: pick(DEPARTMENTS, i),
        year: pick(YEARS, i * 2),
        language: 'en',
        privacyPolicyAcceptedAt: now,
        privacyContractAcceptedAt: now,
        onboardingCompletedAt: now,
        collegeId: college.id,
      });
    }

    console.log('Inserting students…');
    const savedStudents = await students.save(
      studentRows.map((row) => students.create(row)),
    );

    console.log('Inserting enrollments…');
    await enrollments.save(
      savedStudents.map((s) =>
        enrollments.create({ studentId: s.id, courseId: course.id }),
      ),
    );

    console.log('Inserting module progress…');
    const progressRows: ModuleProgress[] = [];
    for (let i = 0; i < savedStudents.length; i++) {
      const student = savedStudents[i];
      const profile = profiles[i];
      const modulesDone =
        profile === 'not_started'
          ? 0
          : profile === 'in_progress'
            ? 1 + (i % Math.max(1, courseModules.length - 1))
            : courseModules.length;

      for (let m = 0; m < courseModules.length; m++) {
        let status: 'locked' | 'in_progress' | 'complete' = 'locked';
        let lessonsDone = 0;
        if (m < modulesDone) {
          status = 'complete';
          lessonsDone = 4;
        } else if (profile === 'in_progress' && m === modulesDone) {
          status = 'in_progress';
          lessonsDone = 2;
        }
        progressRows.push(
          moduleProgress.create({
            studentId: student.id,
            moduleId: courseModules[m].id,
            status,
            lessonsDone,
            quizScore: null,
          }),
        );
      }
    }
    await moduleProgress.save(progressRows);

    console.log('Inserting certificates + pass attempts…');
    const certRows: Certificate[] = [];
    const attemptRows: AssessmentAttempt[] = [];
    for (let i = 0; i < savedStudents.length; i++) {
      if (profiles[i] !== 'certified') continue;
      const student = savedStudents[i];
      const n = i + 1;
      const percent = 80 + (n % 16);
      certRows.push(
        certificates.create({
          code: `AC-2026-${String(100000 + n).padStart(8, '0')}`,
          studentId: student.id,
          courseId: course.id,
          scorePercent: percent,
          modulesCompleted: courseModules.length,
          modulesTotal: courseModules.length,
          issuedAt: now,
        }),
      );
      attemptRows.push(
        attempts.create({
          studentId: student.id,
          courseId: course.id,
          correctCount: Math.round((percent / 100) * 20),
          total: 20,
          percent,
          passed: true,
        }),
      );
    }
    if (certRows.length) await certificates.save(certRows);
    if (attemptRows.length) await attempts.save(attemptRows);

    console.log('Roster seed complete.');
    console.log(summary);
    console.log(
      'Open /college/students as dean@democollege.edu / Staff@123',
    );
    console.log(
      `Sample student: ${EMAIL_PREFIX}01@${COLLEGE_DOMAIN} / ${PASSWORD}`,
    );
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error('Roster seed failed:', err);
  process.exit(1);
});
