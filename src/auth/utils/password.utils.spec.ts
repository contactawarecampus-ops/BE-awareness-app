import {
  isStrongPassword,
  splitFullName,
  emailDomain,
} from './password.utils';

describe('password.utils', () => {
  it('requires all four password rules', () => {
    expect(isStrongPassword('Student@123')).toBe(true);
    expect(isStrongPassword('Student123')).toBe(true);
    expect(isStrongPassword('student@123')).toBe(false);
    expect(isStrongPassword('Studentabc')).toBe(false);
    expect(isStrongPassword('Short1!')).toBe(false);
  });

  it('splits full names', () => {
    expect(splitFullName('Ananya Rao')).toEqual({
      firstName: 'Ananya',
      lastName: 'Rao',
    });
    expect(splitFullName('Madonna')).toEqual({
      firstName: 'Madonna',
      lastName: '',
    });
  });

  it('extracts email domain', () => {
    expect(emailDomain('you@DemoCollege.EDU')).toBe('democollege.edu');
  });
});
