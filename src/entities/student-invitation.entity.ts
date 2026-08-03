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
import { College } from './college.entity';

@Entity('student_invitations')
@Index(['collegeId'])
@Index(['email'])
@Index(['tokenHash'], { unique: true })
@Index(['collegeId', 'email'], { unique: true })
export class StudentInvitation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => College, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collegeId' })
  college: College;

  @Column()
  collegeId: string;

  @Column()
  email: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  department: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  year: string | null;

  /** Student name from college CSV (`fullName` / `name`); locked on accept. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  fullName: string | null;

  @Column()
  tokenHash: string;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  usedAt: Date | null;

  /** Set when an existing independent account was linked without a new invite. */
  @Column({ type: 'uuid', nullable: true })
  linkedStudentId: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
