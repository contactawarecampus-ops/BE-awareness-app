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
import { CourseModule } from './course-module.entity';

export type QuizOption = {
  id: string;
  label: string;
};

@Entity('quiz_questions')
@Unique(['moduleId', 'sortOrder'])
@Index(['moduleId'])
@Index(['moduleId', 'sortOrder'])
export class QuizQuestion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Public id used by clients — e.g. m2-q1 */
  @Column({ unique: true })
  slug: string;

  @Column({ type: 'int' })
  sortOrder: number;

  @Column({ type: 'text' })
  prompt: string;

  @Column({ type: 'jsonb' })
  options: QuizOption[];

  /** Never returned on GET — used only when grading submit */
  @Column({ type: 'varchar', length: 8 })
  correctOptionId: string;

  @Column({ type: 'text' })
  notQuite: string;

  @ManyToOne(() => CourseModule, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'moduleId' })
  module: CourseModule;

  @Column()
  moduleId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
