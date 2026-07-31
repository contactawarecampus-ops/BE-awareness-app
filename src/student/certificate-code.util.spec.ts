import { allocateCertificateCode } from './certificate-code.util';

describe('allocateCertificateCode', () => {
  it('starts at AC-YYYY-000001 when none exist', async () => {
    const year = 2026;
    const certificates = {
      createQueryBuilder: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue(undefined),
      }),
    };

    await expect(
      allocateCertificateCode(certificates as never, new Date(`${year}-06-01`)),
    ).resolves.toBe(`AC-${year}-000001`);
  });

  it('increments from the latest code', async () => {
    const certificates = {
      createQueryBuilder: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue({ code: 'AC-2026-000014' }),
      }),
    };

    await expect(
      allocateCertificateCode(certificates as never, new Date('2026-07-29')),
    ).resolves.toBe('AC-2026-000015');
  });
});
