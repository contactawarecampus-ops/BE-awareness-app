import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Course } from './course.entity';
import { Student } from './student.entity';

/**
 * Aggregate attempt only — individual answers are not persisted (privacy).
 * Unlimited retakes are allowed.
 */
@Entity('assessment_attempts')
@Index(['studentId', 'courseId', 'createdAt'])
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
}
