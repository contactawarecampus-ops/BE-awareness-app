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

@Entity('certificates')
@Unique(['studentId', 'courseId'])
@Index(['code'])
@Index(['studentId'])
export class Certificate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Public code — AC-YYYY-######## (8-digit serial; legacy 6-digit still valid) */
  @Column({ unique: true })
  code: string;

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
  scorePercent: number;

  @Column({ type: 'int' })
  modulesCompleted: number;

  @Column({ type: 'int' })
  modulesTotal: number;

  @Column({ type: 'timestamptz' })
  issuedAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
