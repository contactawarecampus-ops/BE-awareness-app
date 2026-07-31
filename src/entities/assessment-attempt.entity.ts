import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Course } from './course.entity';
import { Student } from './student.entity';

/**
 * Aggregate attempt only — individual answers are not persisted (privacy).
 * Unlimited retakes are allowed; each retake replaces the previous row
 * (one attempt per student + course) so the table stays bounded at scale.
 */
@Entity('assessment_attempts')
@Unique(['studentId', 'courseId'])
@Index(['studentId'])
export class AssessmentAttempt {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Student, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student: Student;

  @Column()
  studentId: string;

  @ManyToOne(() => Course, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'courseId' })
  course: Course;

  @Column()
  courseId: string;

  @Column({ type: 'int' })
  correctCount: number;

  @Column({ type: 'int' })
  total: number;

  @Column({ type: 'int' })
  percent: number;

  @Column({ type: 'boolean' })
  passed: boolean;

  @CreateDateColumn()
  createdAt: Date;

  /** Last submit time (retakes update this row). */
  @UpdateDateColumn()
  updatedAt: Date;
}
