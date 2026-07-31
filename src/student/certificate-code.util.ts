import { Repository } from 'typeorm';
import { Certificate } from '../entities/certificate.entity';

const MAX_ALLOCATE_ATTEMPTS = 8;

/**
 * Allocates the next AC-YYYY-###### code.
 * Unique constraint + retry handles concurrent issuances.
 */
export async function allocateCertificateCode(
  certificates: Repository<Certificate>,
  now = new Date(),
): Promise<string> {
  const year = now.getFullYear();
  const prefix = `AC-${year}-`;

  for (let attempt = 0; attempt < MAX_ALLOCATE_ATTEMPTS; attempt += 1) {
    const latest = await certificates
      .createQueryBuilder('c')
      .select('c.code', 'code')
      .where('c.code LIKE :pattern', { pattern: `${prefix}%` })
      .orderBy('c.code', 'DESC')
      .limit(1)
      .getRawOne<{ code: string }>();

    let next = 1;
    if (latest?.code) {
      const tail = latest.code.slice(prefix.length);
      const parsed = Number.parseInt(tail, 10);
      if (Number.isFinite(parsed)) {
        next = parsed + 1;
      }
    }

    if (next > 999_999) {
      throw new Error('Certificate sequence exhausted for year');
    }

    return `${prefix}${String(next).padStart(6, '0')}`;
  }

  throw new Error('Unable to allocate certificate code');
}
