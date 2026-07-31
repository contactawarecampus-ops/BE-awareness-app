export type PasswordRuleId = 'length' | 'case' | 'number' | 'symbol';

export const PASSWORD_RULES: Array<{
  id: PasswordRuleId;
  label: string;
  test: (password: string) => boolean;
}> = [
  {
    id: 'length',
    label: 'At least 8 characters',
    test: (p) => p.length >= 8,
  },
  {
    id: 'case',
    label: 'Upper and lowercase letters',
    test: (p) => /[A-Z]/.test(p) && /[a-z]/.test(p),
  },
  {
    id: 'number',
    label: 'At least one number',
    test: (p) => /\d/.test(p),
  },
  {
    id: 'symbol',
    label: 'At least one symbol (!@#$%…)',
    test: (p) => /[^A-Za-z0-9]/.test(p),
  },
];

export function isStrongPassword(password: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(password));
}

export function splitFullName(fullName: string): {
  firstName: string;
  lastName: string;
} {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { firstName: 'Student', lastName: '' };
  }
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

export function emailDomain(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 0) {
    return '';
  }
  return email.slice(at + 1).toLowerCase();
}
