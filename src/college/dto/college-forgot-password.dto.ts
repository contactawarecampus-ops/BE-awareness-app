import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';

export class CollegeForgotPasswordDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;
}
