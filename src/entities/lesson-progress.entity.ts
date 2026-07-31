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
import { Lesson } from './lesson.entity';
import { Student } from './student.entity';

export type LessonProgressStatus = 'locked' | 'current' | 'done';

@Entity('lesson_progress')
@Unique(['studentId', 'lessonId'])
@Index(['studentId'])
@Index(['lessonId'])
export class LessonProgress {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Student, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student: Student;

  @Column()
  studentId: string;

  @ManyToOne(() => Lesson, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lessonId' })
  lesson: Lesson;

  @Column()
  lessonId: string;

  @Column({ type: 'varchar', default: 'locked' })
  status: LessonProgressStatus;

  /** 0–100 within the current lesson */
  @Column({ type: 'int', default: 0 })
  progressPercent: number;

  @Column({ type: 'int', nullable: true })
  minutesRemaining: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
