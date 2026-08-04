import { Equals, IsString } from 'class-validator';

/** Require an explicit confirmation string so deletes are never one-click. */
export class DeleteAccountDto {
  @IsString()
  @Equals('DELETE', {
    message: 'Type DELETE to confirm permanent account deletion',
  })
  confirm!: string;
}
