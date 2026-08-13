import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateCollegeProgrammeDto {
  @IsOptional()
  @IsBoolean()
  visible?: boolean;

  @IsOptional()
  @IsBoolean()
  locked?: boolean;

  /**
   * Required when locking a programme that already has enrolled students.
   * Confirms the admin accepts blocking those students from continuing.
   */
  @IsOptional()
  @IsBoolean()
  confirmBlockEnrolled?: boolean;
}
