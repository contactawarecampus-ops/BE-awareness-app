import {
  REQUIRED_COLUMNS,
  REQUIRED_INDEXES,
  REQUIRED_TABLES,
} from './schema-checklist';

describe('schema-checklist', () => {
  it('lists 22 application tables including college_course_settings', () => {
    expect(REQUIRED_TABLES).toHaveLength(22);
    expect(new Set(REQUIRED_TABLES).size).toBe(REQUIRED_TABLES.length);
    expect(REQUIRED_TABLES).toContain('college_course_settings');
  });

  it('requires go-live patch columns', () => {
    expect(REQUIRED_COLUMNS).toEqual(
      expect.arrayContaining([
        { table: 'colleges', column: 'contactPhone' },
        { table: 'student_invitations', column: 'fullName' },
        { table: 'invite_upload_jobs', column: 'status' },
        { table: 'college_course_settings', column: 'visible' },
        { table: 'college_course_settings', column: 'locked' },
      ]),
    );
  });

  it('requires one-active-job partial unique index', () => {
    expect(REQUIRED_INDEXES).toContainEqual({
      table: 'invite_upload_jobs',
      index: 'invite_upload_jobs_one_active_per_college',
    });
  });

  it('requires college course settings college index', () => {
    expect(REQUIRED_INDEXES).toContainEqual({
      table: 'college_course_settings',
      index: 'idx_college_course_settings_college',
    });
  });
});
