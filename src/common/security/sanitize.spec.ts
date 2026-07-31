import { toPublicStudent } from '../../auth/mappers/public-student.mapper';
import { buildStudent } from '../../testing/fixtures';
import { sanitizePlainText } from './sanitize';

describe('security helpers', () => {
  describe('sanitizePlainText', () => {
    it('strips control characters and null bytes', () => {
      expect(sanitizePlainText('Ananya\u0000 Rao\n')).toBe('Ananya Rao');
    });
  });

  describe('toPublicStudent', () => {
    it('never exposes passwordHash or internal timestamps as secrets', () => {
      const student = buildStudent({
        passwordHash: '$2b$10$super-secret-hash',
      });
      const publicStudent = toPublicStudent(student);
      const serialized = JSON.stringify(publicStudent);

      expect(serialized).not.toContain('passwordHash');
      expect(serialized).not.toContain('super-secret-hash');
      expect(publicStudent).not.toHaveProperty('passwordHash');
    });
  });
});
