import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { CollegeStaff } from './college-staff.entity';

@Entity('staff_password_reset_tokens')
@Index(['tokenHash'], { unique: true })
@Index(['staffId', 'createdAt'])
export class StaffPasswordResetToken {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => CollegeStaff, (staff) => staff.resetTokens, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'staffId' })
  staff: CollegeStaff;

  @Column()
  staffId: string;

  /** SHA-256 hex of the raw token sent by email — raw token never stored */
  @Column()
  tokenHash: string;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  usedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;
}
