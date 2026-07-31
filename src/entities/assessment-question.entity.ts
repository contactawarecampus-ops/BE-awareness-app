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

@Entity('assessment_questions')
@Unique(['courseId', 'sortOrder'])
@Index(['courseId'])
@Index(['courseId', 'sortOrder'])
export class AssessmentQuestion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Public id — e.g. fa-q01 */
  @Column({ unique: true })
  slug: string;

  @Column({ type: 'int' })
  sortOrder: number;

  @Column({ type: 'text' })
  statement: string;

  /** Never returned on GET — used only when grading */
  @Column({ type: 'boolean' })
  correctIsTrue: boolean;

  @Column({ type: 'text' })
  feedback: string;

  @ManyToOne(() => Course, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'courseId' })
  course: Course;

  @Column()
  courseId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
