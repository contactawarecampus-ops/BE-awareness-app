import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * Per-year monotonic counter for certificate public codes.
 * Locked with SELECT FOR UPDATE during allocate.
 */
@Entity('certificate_counters')
export class CertificateCounter {
  @PrimaryColumn({ type: 'int' })
  year: number;

  /** Next sequence number to issue (1-based). */
  @Column({ type: 'bigint' })
  nextValue: string;

  @UpdateDateColumn()
  updatedAt: Date;
}
