import {
  Equals,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class AcceptInviteDto {
  @IsString()
  @MinLength(32)
  @MaxLength(128)
  token: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;

  @Equals(true, {
    message: 'You must accept the privacy policy to create an account',
  })
  privacyAccepted: boolean;
}
