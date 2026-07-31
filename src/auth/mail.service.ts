import { Injectable, Logger } from '@nestjs/common';

/**
 * Dev/stub mailer — logs instead of sending.
 * Swap for SES/SMTP later without changing auth call sites.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  async sendPasswordReset(params: {
    to: string;
    resetToken: string;
    expiresInMinutes: number;
  }): Promise<void> {
    // Never log the full token in production logs if a real provider is used.
    // For local stub, include a truncated hint so developers can test reset.
    const hint = `${params.resetToken.slice(0, 8)}…`;
    this.logger.log(
      `Password reset email → ${params.to} (token ${hint}, expires ${params.expiresInMinutes}m)`,
    );
    if (process.env.NODE_ENV !== 'production') {
      this.logger.warn(
        `[dev] Full reset token for ${params.to}: ${params.resetToken}`,
      );
    }
  }
}
