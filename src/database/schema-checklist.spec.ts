import {
  REQUIRED_COLUMNS,
  REQUIRED_INDEXES,
  REQUIRED_TABLES,
} from './schema-checklist';

describe('schema-checklist', () => {
  it('lists 21 application tables', () => {
    expect(REQUIRED_TABLES).toHaveLength(21);
    expect(new Set(REQUIRED_TABLES).size).toBe(REQUIRED_TABLES.length);
  });

  it('requires go-live patch columns', () => {
    expect(REQUIRED_COLUMNS).toEqual(
      expect.arrayContaining([
        { table: 'colleges', column: 'contactPhone' },
        { table: 'student_invitations', column: 'fullName' },
        { table: 'invite_upload_jobs', column: 'status' },
      ]),
    );
  });

  it('requires one-active-job partial unique index', () => {
    expect(REQUIRED_INDEXES).toContainEqual({
      table: 'invite_upload_jobs',
      index: 'invite_upload_jobs_one_active_per_college',
    });
  });
});
