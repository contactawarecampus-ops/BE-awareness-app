import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Student } from './student.entity';
import { CollegeStaff } from './college-staff.entity';

@Entity('colleges')
export class College {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  name: string;

  /** Optional metadata only — not used to map students. Membership is invite/CSV-based. */
  @Column({ unique: true })
  emailDomain: string;

  /** College contact phone from registration (ops follow-up). */
  @Column({ type: 'varchar', length: 32, nullable: true })
  contactPhone: string | null;

  /**
   * System pool for learners with no partner college (personal email / village).
   * Not shown as a staff-managed institution; invites claim students out of this pool.
   */
  @Column({ type: 'boolean', default: false })
  isIndependentPool: boolean;

  /**
   * Pilot gate: false until ops activates (SQL or `npm run activate-college`).
   * Only active colleges accept student registration and staff login.
   */
  @Column({ type: 'boolean', default: false })
  active: boolean;

  /** Optional note from the college registration form */
  @Column({ type: 'text', nullable: true })
  registrationMessage: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  activatedAt: Date | null;

  @OneToMany(() => Student, (student) => student.college)
  students: Student[];

  @OneToMany(() => CollegeStaff, (staff) => staff.college)
  staff: CollegeStaff[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
