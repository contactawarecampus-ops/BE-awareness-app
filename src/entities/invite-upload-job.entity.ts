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

export type InviteUploadJobStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed';

export type InviteUploadJobSummary = {
  invited: number;
  alreadyMember: number;
  linked: number;
  conflict: number;
  invalid: number;
  resent: number;
};

export type InviteUploadJobResultRow = {
  email: string;
  status: string;
  message: string;
};

export type InviteUploadJobStudentRow = {
  email: string;
  department: string;
  year: string;
  fullName?: string;
};

@Entity('invite_upload_jobs')
@Index(['collegeId'])
@Index(['collegeId', 'status'])
/** At most one queued/running job per college (enforced in Postgres). */
@Index('invite_upload_jobs_one_active_per_college', ['collegeId'], {
  unique: true,
  where: `"status" IN ('queued', 'running')`,
})
export class InviteUploadJob {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => College, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collegeId' })
  college: College;

  @Column()
  collegeId: string;

  @Column({ type: 'varchar', length: 20 })
  status: InviteUploadJobStatus;

  @Column({ type: 'int' })
  total: number;

  @Column({ type: 'int', default: 0 })
  processed: number;

  @Column({ type: 'jsonb' })
  summary: InviteUploadJobSummary;

  /** Pending input rows — cleared when the job finishes. */
  @Column({ type: 'jsonb', nullable: true })
  students: InviteUploadJobStudentRow[] | null;

  /** Per-row outcomes (kept after completion for staff report). */
  @Column({ type: 'jsonb', default: [] })
  results: InviteUploadJobResultRow[];

  @Column({ type: 'text', nullable: true })
  errorMessage: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  startedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  finishedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
