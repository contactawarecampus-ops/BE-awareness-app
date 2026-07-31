import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type AnonymousQuestionStatus = 'pending' | 'answered' | 'rejected';

/**
 * Anonymous ask inbox — intentionally has NO studentId.
 * Auth is required to submit (anti-spam), but identity is not stored.
 */
@Entity('anonymous_questions')
@Index(['status', 'createdAt'])
export class AnonymousQuestion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 64 })
  category: string;

  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'varchar', length: 16, default: 'pending' })
  status: AnonymousQuestionStatus;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
