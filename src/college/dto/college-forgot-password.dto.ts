import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';
import { trimLowerEmail } from '../../common/dto/transforms';

export class CollegeForgotPasswordDto {
  @Transform(trimLowerEmail)
  @IsEmail()
  @MaxLength(254)
  email: string;
}
