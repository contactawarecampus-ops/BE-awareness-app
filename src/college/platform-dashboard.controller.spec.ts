import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseSync } from 'node:sqlite';
import { DataSource } from 'typeorm';
import { PlatformDashboardController } from './platform-dashboard.controller';
import type { CollegeAuthUser } from './strategies/college-jwt.strategy';

const user: CollegeAuthUser = {
  id: 'ops',
  role: 'college_staff',
  collegeId: 'internal',
  email: 'ops@example.org',
};

describe('Platform dashboard', () => {
  it.each(['', 'other,ops2'])(
    'denies unlisted staff before querying (%s)',
    async (ids) => {
      const query = jest.fn();
      const controller = new PlatformDashboardController(
        new ConfigService({ SUPER_ADMIN_STAFF_IDS: ids }),
        { query } as unknown as DataSource,
      );
      await expect(controller.dashboard(user)).rejects.toThrow(
        ForbiddenException,
      );
      expect(query).not.toHaveBeenCalled();
    },
  );

  it('counts unique learners, masks small groups and keeps empty partners only', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec(`
      CREATE TABLE colleges(id, name, active, isIndependentPool);
      CREATE TABLE students(id, collegeId);
      CREATE TABLE student_invitations(collegeId, usedAt);
      CREATE TABLE enrollments(studentId);
      CREATE TABLE certificates(studentId);
      INSERT INTO colleges VALUES(1,'Partner',1,0),(2,'Pending',0,0),(3,'Pool',1,1);
      INSERT INTO students VALUES(1,1),(2,1),(3,1),(4,1),(5,1),(6,3);
      INSERT INTO enrollments VALUES(1),(1),(2),(3),(4);
      INSERT INTO certificates VALUES(1),(1),(2),(3),(4),(5);
      INSERT INTO student_invitations VALUES(1,1),(1,NULL),(1,NULL),(1,NULL),(1,NULL);
    `);
    const query = (sql: string) =>
      db
        .prepare(sql)
        .all()
        .map((row) => ({ ...row, active: Boolean(row.active) }));
    const controller = new PlatformDashboardController(
      new ConfigService({ SUPER_ADMIN_STAFF_IDS: 'other, ops' }),
      { query } as unknown as DataSource,
    );
    const result = await controller.dashboard(user);
    db.close();
    expect(result.institutions).toEqual([
      {
        name: 'Pending',
        active: false,
        invitations: 0,
        accepted: 0,
        students: 0,
        enrolled: 0,
        certified: 0,
      },
      {
        name: 'Partner',
        active: true,
        invitations: 5,
        accepted: null,
        students: 5,
        enrolled: null,
        certified: 5,
      },
    ]);
  });
});
