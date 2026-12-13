import {
  Controller,
  ForbiddenException,
  Get,
  Header,
  Logger,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CollegeJwtAuthGuard } from './guards/college-jwt-auth.guard';
import type { CollegeAuthUser } from './strategies/college-jwt.strategy';

type Aggregate = string | number | null;

type Institution = {
  name: string;
  active: boolean;
  invitations: Aggregate;
  accepted: Aggregate;
  students: Aggregate;
  enrolled: Aggregate;
  certified: Aggregate;
};

// Aggregate each source before joining so multiple courses and invitations
// cannot multiply student counts. Attribute outcomes to current membership.
const rolloutQuery = `
  WITH invites AS (
    SELECT "collegeId", count(*) AS invitations, count("usedAt") AS accepted
    FROM student_invitations GROUP BY "collegeId"
  ), reach AS (
    SELECT s."collegeId", count(*) AS students,
      count(e."studentId") AS enrolled, count(t."studentId") AS certified
    FROM students s
    LEFT JOIN (SELECT DISTINCT "studentId" FROM enrollments) e ON e."studentId" = s.id
    LEFT JOIN (SELECT DISTINCT "studentId" FROM certificates) t ON t."studentId" = s.id
    GROUP BY s."collegeId"
  )
  SELECT c.name, c.active, i.invitations, i.accepted, r.students, r.enrolled, r.certified
  FROM colleges c
  LEFT JOIN invites i ON i."collegeId" = c.id
  LEFT JOIN reach r ON r."collegeId" = c.id
  WHERE NOT c."isIndependentPool"
  ORDER BY c.active, c.name
`;

function displayCount(value: Aggregate) {
  const count = Number(value);
  return count > 0 && count < 5 ? null : count;
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(CollegeJwtAuthGuard)
@Controller('admin')
export class PlatformDashboardController {
  private readonly logger = new Logger(PlatformDashboardController.name);

  constructor(
    private readonly config: ConfigService,
    private readonly db: DataSource,
  ) {}

  @Get('dashboard')
  @Header('Cache-Control', 'private, no-store')
  async dashboard(@CurrentUser() user: CollegeAuthUser) {
    const ids = this.config.get<string>('SUPER_ADMIN_STAFF_IDS') ?? '';
    if (!ids.split(',').some((id) => id.trim() && id.trim() === user.id)) {
      throw new ForbiddenException();
    }
    this.logger.log(`Platform dashboard read by staff ${user.id}`);
    const rows = await this.db.query<Institution[]>(rolloutQuery);
    return {
      generatedAt: new Date().toISOString(),
      institutions: rows.map((row) => ({
        name: row.name,
        active: row.active,
        invitations: displayCount(row.invitations),
        accepted: displayCount(row.accepted),
        students: displayCount(row.students),
        enrolled: displayCount(row.enrolled),
        certified: displayCount(row.certified),
      })),
    };
  }
}
