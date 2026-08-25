import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  trimCollapseWhitespace,
  trimLowerEmail,
} from '../../common/dto/transforms';

export class ContactMessageDto {
  @Transform(trimCollapseWhitespace)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @Transform(trimLowerEmail)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @Transform(trimCollapseWhitespace)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  college?: string;

  @Transform(trimCollapseWhitespace)
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  message: string;
}
