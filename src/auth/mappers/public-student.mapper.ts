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
  /** Partner college vs Independent Learners pool */
  affiliation: 'college' | 'independent';
  college: {
    id: string;
    name: string;
    emailDomain: string;
    isIndependentPool: boolean;
  };
};

export function toPublicStudent(student: Student): PublicStudent {
  const isIndependent = Boolean(student.college?.isIndependentPool);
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
    affiliation: isIndependent ? 'independent' : 'college',
    college: {
      id: student.college.id,
      name: student.college.name,
      emailDomain: student.college.emailDomain,
      isIndependentPool: isIndependent,
    },
  };
}
