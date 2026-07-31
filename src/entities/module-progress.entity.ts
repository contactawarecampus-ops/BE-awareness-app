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
import { Student } from './student.entity';

export type ModuleProgressStatus = 'locked' | 'in_progress' | 'complete';

@Entity('module_progress')
@Unique(['studentId', 'moduleId'])
@Index(['studentId'])
@Index(['moduleId'])
export class ModuleProgress {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Student, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student: Student;

  @Column()
  studentId: string;

  @ManyToOne(() => CourseModule, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'moduleId' })
  module: CourseModule;

  @Column()
  moduleId: string;

  @Column({ type: 'varchar', default: 'locked' })
  status: ModuleProgressStatus;

  @Column({ type: 'int', default: 0 })
  lessonsDone: number;

  @Column({ type: 'varchar', nullable: true })
  quizScore: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
