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
import { College } from './college.entity';
import { Course } from './course.entity';

/**
 * Per-college programme controls for students.
 * Missing row → default: HIV visible+unlocked; other available courses hidden+unlocked.
 */
@Entity('college_course_settings')
@Unique(['collegeId', 'courseId'])
@Index(['collegeId'])
export class CollegeCourseSetting {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  collegeId: string;

  @ManyToOne(() => College, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collegeId' })
  college: College;

  @Column({ type: 'uuid' })
  courseId: string;

  @ManyToOne(() => Course, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'courseId' })
  course: Course;

  /** Show in student Awareness Hub (even when locked). */
  @Column({ type: 'boolean', default: false })
  visible: boolean;

  /** Block start and continue for all students at this college. */
  @Column({ type: 'boolean', default: false })
  locked: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
