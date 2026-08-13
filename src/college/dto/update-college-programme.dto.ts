import { IsBoolean } from 'class-validator';

export class UpdateCollegeProgrammeDto {
  @IsBoolean()
  enabled: boolean;
}
