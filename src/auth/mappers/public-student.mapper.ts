import { buildStudentInitials } from '../../common/utils/name.utils';
import { Student } from '../../entities/student.entity';

export type PublicStudent = {
  id: string;
  firstName: string;
  lastName: string;
  initials: string;
  email: string;
  department: string | null;
  year: string | null;
  language: 'en' | 'kn';
  privacyPolicyAccepted: boolean;
  privacyContractAccepted: boolean;
  onboardingCompleted: boolean;
  college: {
    id: string;
    name: string;
    emailDomain: string;
  };
};

export function toPublicStudent(student: Student): PublicStudent {
  return {
    id: student.id,
    firstName: student.firstName,
    lastName: student.lastName,
    initials: buildStudentInitials(student.firstName, student.lastName),
    email: student.email,
    department: student.department,
    year: student.year,
    language: student.language ?? 'en',
    privacyPolicyAccepted: Boolean(student.privacyPolicyAcceptedAt),
    privacyContractAccepted: Boolean(student.privacyContractAcceptedAt),
    onboardingCompleted: Boolean(student.onboardingCompletedAt),
    college: {
      id: student.college.id,
      name: student.college.name,
      emailDomain: student.college.emailDomain,
    },
  };
}
