import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { COLLEGE_STUDENT_STATUSES } from '../college-students.utils';

export class ListCollegeStudentsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  /** Allowed page sizes: 10 | 20 | 50 (default 20). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn([10, 20, 50])
  pageSize?: number = 20;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  department?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  year?: string;

  @IsOptional()
  @IsIn(COLLEGE_STUDENT_STATUSES)
  status?: (typeof COLLEGE_STUDENT_STATUSES)[number];

  /** Course slug. Defaults to HIV programme when omitted. */
  @IsOptional()
  @IsString()
  @MaxLength(80)
  course?: string;
}
