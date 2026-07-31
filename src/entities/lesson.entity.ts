import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CourseModule } from './course-module.entity';

export type LessonKind = 'read' | 'read+scenario' | 'myth-sort' | 'scenario';

export type LessonTryItOption = {
  id: string;
  label: string;
  correct: boolean;
  feedback: string;
};

export type LessonTryIt = {
  prompt: string;
  options: LessonTryItOption[];
};

@Entity('lessons')
@Index(['moduleId'])
@Index(['moduleId', 'sortOrder'])
export class Lesson {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  slug: string;

  @Column()
  title: string;

  @Column({ type: 'varchar' })
  kind: LessonKind;

  @Column({ type: 'int' })
  minutes: number;

  @Column({ type: 'int' })
  sortOrder: number;

  /** Paragraph body for the lesson reader */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  body: string[];

  @Column({ type: 'text', nullable: true })
  callout: string | null;

  @Column({ type: 'jsonb', nullable: true })
  tryIt: LessonTryIt | null;

  @ManyToOne(() => CourseModule, (module) => module.lessons, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'moduleId' })
  module: CourseModule;

  @Column()
  moduleId: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
