import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  trimCollapseWhitespace,
  trimLowerEmail,
} from '../../common/dto/transforms';

export class RegisterCollegeDto {
  @Transform(trimCollapseWhitespace)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  contactName: string;

  @Transform(trimCollapseWhitespace)
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  collegeName: string;

  @Transform(trimLowerEmail)
  @IsEmail()
  @MaxLength(254)
  workEmail: string;

  /** College landline / mobile for ops follow-up */
  @Transform(trimCollapseWhitespace)
  @IsString()
  @MinLength(8)
  @MaxLength(24)
  @Matches(/^[+\d][\d\s\-()]{6,22}\d$/, {
    message: 'Enter a valid contact number',
  })
  contactPhone: string;

  @Transform(trimCollapseWhitespace)
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  message: string;
}
