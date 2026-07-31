import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CourseModule } from './course-module.entity';
import { Enrollment } from './enrollment.entity';

/** Internal name is always "course". FE may label the catalogue "Awareness Hub". */
export type CourseStatus = 'available' | 'coming_soon' | 'locked';

@Entity('courses')
@Index(['status', 'sortOrder'])
export class Course {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  slug: string;

  @Column()
  title: string;

  @Column({ type: 'varchar', default: 'coming_soon' })
  status: CourseStatus;

  /** Planned / published lesson count shown on Awareness Hub cards */
  @Column({ type: 'int', nullable: true })
  plannedLessonCount: number | null;

  @Column({ type: 'int', nullable: true })
  estimatedMinutes: number | null;

  @Column({ type: 'int', default: 70 })
  passThresholdPercent: number;

  @Column({ default: true })
  certificateOnPass: boolean;

  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  @OneToMany(() => CourseModule, (module) => module.course)
  modules: CourseModule[];

  @OneToMany(() => Enrollment, (enrollment) => enrollment.course)
  enrollments: Enrollment[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
