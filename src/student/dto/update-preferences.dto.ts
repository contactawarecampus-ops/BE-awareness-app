import { Transform } from 'class-transformer';
import {
  Equals,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { stripControlCharacters } from '../../common/security/sanitize';

function stripControls(value: unknown) {
  if (typeof value !== 'string') {
    return value;
  }
  return stripControlCharacters(value).trim();
}

export class UpdatePreferencesDto {
  @IsOptional()
  @IsIn(['en', 'kn'])
  language?: 'en' | 'kn';

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Transform(({ value }) => stripControls(value))
  @IsString()
  @MaxLength(80)
  department?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Transform(({ value }) => stripControls(value))
  @IsString()
  @MaxLength(40)
  year?: string | null;

  /** Onboarding privacy contract "Got it" — must be true when sent */
  @IsOptional()
  @Equals(true)
  privacyContractAccepted?: true;
}
