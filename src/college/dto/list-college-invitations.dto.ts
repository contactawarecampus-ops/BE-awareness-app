import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export const COLLEGE_INVITE_LIST_STATUSES = [
  'all',
  'pending',
  'expired',
  'accepted',
] as const;

export type CollegeInviteListStatus =
  (typeof COLLEGE_INVITE_LIST_STATUSES)[number];

export class ListCollegeInvitationsDto {
  @IsOptional()
  @IsIn(COLLEGE_INVITE_LIST_STATUSES)
  status?: CollegeInviteListStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}
