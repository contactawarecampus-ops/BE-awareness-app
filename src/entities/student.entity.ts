import {
  Index,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { College } from './college.entity';
import { Enrollment } from './enrollment.entity';

export type StudentLanguage = 'en' | 'kn';

@Entity('students')
@Index(['collegeId'])
@Index(['collegeId', 'department'])
@Index(['collegeId', 'year'])
export class Student {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  firstName: string;

  @Column()
  lastName: string;

  @Column({ unique: true })
  email: string;

  @Column()
  passwordHash: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  department: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  year: string | null;

  /** Preferred lesson language — set during onboarding */
  @Column({ type: 'varchar', length: 8, default: 'en' })
  language: StudentLanguage;

  /** Register checkbox — privacy page acknowledgement */
  @Column({ type: 'timestamptz', nullable: true })
  privacyPolicyAcceptedAt: Date | null;

  /** Onboarding privacy contract "Got it" */
  @Column({ type: 'timestamptz', nullable: true })
  privacyContractAcceptedAt: Date | null;

  /** Set when language step is finished after privacy contract */
  @Column({ type: 'timestamptz', nullable: true })
  onboardingCompletedAt: Date | null;

  @ManyToOne(() => College, (college) => college.students)
  @JoinColumn({ name: 'collegeId' })
  college: College;

  @Column()
  collegeId: string;

  @OneToMany(() => Enrollment, (enrollment) => enrollment.student)
  enrollments: Enrollment[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
