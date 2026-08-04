import { CollegeStaff } from '../../entities/college-staff.entity';
import { College } from '../../entities/college.entity';

export type PublicCollegeStaff = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  initials: string;
  college: {
    id: string;
    name: string;
    emailDomain: string;
    active: boolean;
  };
};

export function toPublicCollegeStaff(
  staff: CollegeStaff & { college: College },
): PublicCollegeStaff {
  const initials =
    `${staff.firstName[0] ?? ''}${staff.lastName[0] ?? ''}`.toUpperCase() ||
    'CA';
  return {
    id: staff.id,
    email: staff.email,
    firstName: staff.firstName,
    lastName: staff.lastName,
    initials,
    college: {
      id: staff.college.id,
      name: staff.college.name,
      emailDomain: staff.college.emailDomain,
      active: staff.college.active,
    },
  };
}
