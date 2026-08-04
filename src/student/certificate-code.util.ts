import { EntityManager, QueryFailedError, Repository } from 'typeorm';
import { Certificate } from '../entities/certificate.entity';
import { CertificateCounter } from '../entities/certificate-counter.entity';

/** Supports legacy 6-digit and new 8-digit serials: AC-YYYY-######[##] */
export const CERTIFICATE_CODE_PATTERN = /^AC-\d{4}-\d{6,8}$/i;

export function isValidCertificateCode(
  code: string | null | undefined,
): boolean {
  if (!code || typeof code !== 'string') return false;
  return CERTIFICATE_CODE_PATTERN.test(code.trim());
}

/** Normalize display/storage form; returns null if invalid. */
export function normalizeCertificateCode(
  code: string | null | undefined,
): string | null {
  if (!isValidCertificateCode(code)) return null;
  return code!.trim().toUpperCase();
}

const MAX_ALLOCATE_ATTEMPTS = 8;
/** ~100M certificates per year — enough for multi-million scale */
const MAX_SERIAL = 99_999_999;
const SERIAL_WIDTH = 8;

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    typeof (error as QueryFailedError & { code?: string }).code === 'string' &&
    (error as QueryFailedError & { code?: string }).code === '23505'
  );
}

function formatCode(year: number, serial: number): string {
  return `AC-${year}-${String(serial).padStart(SERIAL_WIDTH, '0')}`;
}

function parseSerial(code: string, prefix: string): number | null {
  if (!code.startsWith(prefix)) return null;
  const tail = code.slice(prefix.length);
  const parsed = Number.parseInt(tail, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Allocates the next AC-YYYY-######## code using a locked per-year counter.
 * Must run inside a DB transaction (EntityManager).
 */
export async function allocateCertificateCode(
  manager: EntityManager,
  now = new Date(),
): Promise<string> {
  const year = now.getFullYear();
  const prefix = `AC-${year}-`;
  const counters = manager.getRepository(CertificateCounter);
  const certificates = manager.getRepository(Certificate);

  for (let attempt = 0; attempt < MAX_ALLOCATE_ATTEMPTS; attempt += 1) {
    let counter = await counters.findOne({
      where: { year },
      lock: { mode: 'pessimistic_write' },
    });

    if (!counter) {
      const nextValue = await bootstrapNextValue(certificates, prefix);
      try {
        await counters.insert({
          year,
          nextValue: String(nextValue),
        });
      } catch (error) {
        if (!isUniqueViolation(error)) {
          throw error;
        }
      }
      counter = await counters.findOne({
        where: { year },
        lock: { mode: 'pessimistic_write' },
      });
      if (!counter) {
        continue;
      }
    }

    const serial = Number.parseInt(counter.nextValue, 10);
    if (!Number.isFinite(serial) || serial < 1) {
      throw new Error('Invalid certificate counter state');
    }
    if (serial > MAX_SERIAL) {
      throw new Error('Certificate sequence exhausted for year');
    }

    counter.nextValue = String(serial + 1);
    await counters.save(counter);
    return formatCode(year, serial);
  }

  throw new Error('Unable to allocate certificate code');
}

async function bootstrapNextValue(
  certificates: Repository<Certificate>,
  prefix: string,
): Promise<number> {
  const latest = await certificates
    .createQueryBuilder('c')
    .select('c.code', 'code')
    .where('c.code LIKE :pattern', { pattern: `${prefix}%` })
    .orderBy('c.code', 'DESC')
    .limit(1)
    .getRawOne<{ code: string }>();

  if (!latest?.code) {
    return 1;
  }
  const parsed = parseSerial(latest.code, prefix);
  return parsed !== null ? parsed + 1 : 1;
}

export { isUniqueViolation as isCertificateUniqueViolation };
