import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CollegeAnalyticsQueryDto {
  /** Course slug. Defaults to HIV programme when omitted. */
  @IsOptional()
  @IsString()
  @MaxLength(80)
  course?: string;
}
