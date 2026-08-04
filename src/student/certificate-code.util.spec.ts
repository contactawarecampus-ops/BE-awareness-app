import { EntityManager, QueryFailedError } from 'typeorm';
import { Certificate } from '../entities/certificate.entity';
import { CertificateCounter } from '../entities/certificate-counter.entity';
import {
  allocateCertificateCode,
  isValidCertificateCode,
  normalizeCertificateCode,
} from './certificate-code.util';

describe('certificate code helpers', () => {
  it('accepts legacy 6-digit and 8-digit codes', () => {
    expect(isValidCertificateCode('AC-2026-000001')).toBe(true);
    expect(isValidCertificateCode('AC-2026-00090001')).toBe(true);
    expect(isValidCertificateCode('ac-2026-00090001')).toBe(true);
  });

  it('rejects malformed codes', () => {
    expect(isValidCertificateCode(null)).toBe(false);
    expect(isValidCertificateCode('')).toBe(false);
    expect(isValidCertificateCode('AC-26-1')).toBe(false);
    expect(isValidCertificateCode('HACKED')).toBe(false);
    expect(isValidCertificateCode('AC-2026-00090001<script>')).toBe(false);
  });

  it('normalizes to uppercase', () => {
    expect(normalizeCertificateCode('ac-2026-00090001')).toBe(
      'AC-2026-00090001',
    );
    expect(normalizeCertificateCode('bad')).toBeNull();
  });
});

describe('allocateCertificateCode', () => {
  function buildManager(opts?: {
    counter?: { year: number; nextValue: string } | null;
    latestCode?: string;
    insertFailOnce?: boolean;
  }) {
    const year = 2026;
    let counter = opts?.counter === undefined ? null : opts.counter;
    let insertAttempts = 0;

    const countersRepo = {
      findOne: jest.fn(async () => counter),
      insert: jest.fn(async (row: { year: number; nextValue: string }) => {
        insertAttempts += 1;
        if (opts?.insertFailOnce && insertAttempts === 1) {
          const err = new QueryFailedError('INSERT', [], new Error('dup'));
          (err as QueryFailedError & { code: string }).code = '23505';
          // Peer won — row now exists
          counter = { year: row.year, nextValue: row.nextValue };
          throw err;
        }
        counter = { ...row };
        return undefined;
      }),
      save: jest.fn(async (row: { year: number; nextValue: string }) => {
        counter = { ...row };
        return row;
      }),
    };

    const certificatesRepo = {
      createQueryBuilder: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        getRawOne: jest
          .fn()
          .mockResolvedValue(
            opts?.latestCode ? { code: opts.latestCode } : undefined,
          ),
      }),
    };

    const manager = {
      getRepository: jest.fn((entity: unknown) => {
        if (entity === CertificateCounter) return countersRepo;
        if (entity === Certificate) return certificatesRepo;
        return {};
      }),
    } as unknown as EntityManager;

    return { manager, countersRepo, year };
  }

  it('starts at AC-YYYY-00000001 when none exist', async () => {
    const { manager, year } = buildManager();
    await expect(
      allocateCertificateCode(manager, new Date(`${year}-06-01`)),
    ).resolves.toBe(`AC-${year}-00000001`);
  });

  it('increments from locked counter', async () => {
    const { manager } = buildManager({
      counter: { year: 2026, nextValue: '15' },
    });
    await expect(
      allocateCertificateCode(manager, new Date('2026-07-29')),
    ).resolves.toBe('AC-2026-00000015');
  });

  it('bootstraps counter from legacy 6-digit codes', async () => {
    const { manager, countersRepo } = buildManager({
      latestCode: 'AC-2026-000014',
    });
    await expect(
      allocateCertificateCode(manager, new Date('2026-07-29')),
    ).resolves.toBe('AC-2026-00000015');
    expect(countersRepo.insert).toHaveBeenCalledWith({
      year: 2026,
      nextValue: '15',
    });
  });

  it('recovers when concurrent insert of counter races', async () => {
    const { manager } = buildManager({
      insertFailOnce: true,
      latestCode: undefined,
    });
    // After failed insert, findOne returns the peer's counter (nextValue 1)
    await expect(
      allocateCertificateCode(manager, new Date('2026-07-29')),
    ).resolves.toBe('AC-2026-00000001');
  });
});
