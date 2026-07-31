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

  /** Student signup / invite domain, e.g. democollege.edu (no @) */
  @Column({ unique: true })
  emailDomain: string;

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
