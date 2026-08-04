import { Transform } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { stripControlCharacters } from '../../common/security/sanitize';

function stripControls(value: unknown) {
  if (typeof value !== 'string') {
    return value;
  }
  return stripControlCharacters(value).trim();
}

export class UpdateProfileDto {
  @IsOptional()
  @Transform(({ value }) => stripControls(value))
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  firstName?: string;

  @IsOptional()
  @Transform(({ value }) => stripControls(value))
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  lastName?: string;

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
}
