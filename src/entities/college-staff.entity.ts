import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { College } from './college.entity';
import { StaffPasswordResetToken } from './staff-password-reset-token.entity';

@Entity('college_staff')
@Index(['collegeId'])
export class CollegeStaff {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  firstName: string;

  @Column()
  lastName: string;

  @Column({ unique: true })
  email: string;

  /** Null until first set-password after college activation */
  @Column({ type: 'varchar', nullable: true })
  passwordHash: string | null;

  @ManyToOne(() => College, (college) => college.staff, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collegeId' })
  college: College;

  @Column()
  collegeId: string;

  @OneToMany(() => StaffPasswordResetToken, (token) => token.staff)
  resetTokens: StaffPasswordResetToken[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
