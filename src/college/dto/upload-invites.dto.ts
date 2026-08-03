import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

/** Max students per invite upload / job. */
export const INVITE_UPLOAD_MAX_ROWS = 1000;

export class InviteStudentRowDto {
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  department: string;

  @IsString()
  @MinLength(1)
  @MaxLength(40)
  year: string;

  /** Optional — from CSV `fullName` or `name` column; prefills accept form. */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  fullName?: string;
}

export class UploadInvitesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(INVITE_UPLOAD_MAX_ROWS)
  @ValidateNested({ each: true })
  @Type(() => InviteStudentRowDto)
  students: InviteStudentRowDto[];
}
