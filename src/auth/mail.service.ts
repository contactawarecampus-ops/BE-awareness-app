import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import { passwordResetEmail } from './email/password-reset.template';

/**
 * Transactional mail via Resend (https://resend.com).
 * Without RESEND_API_KEY, falls back to a local stub that logs only.
 * All emails share AwareCampus branding (logo + verdant CTAs).
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly resend: Resend | null;
  private readonly from: string;
  private readonly appUrl: string;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('RESEND_API_KEY')?.trim();
    this.resend = apiKey ? new Resend(apiKey) : null;
    this.from =
      this.config.get<string>('EMAIL_FROM')?.trim() ||
      'AwareCampus <onboarding@resend.dev>';
    this.appUrl = (
      this.config.get<string>('APP_URL') ||
      this.config.get<string>('FRONTEND_URL') ||
      'http://localhost:3000'
    ).replace(/\/$/, '');
  }

  async sendPasswordReset(params: {
    to: string;
    resetToken: string;
    expiresInMinutes: number;
  }): Promise<void> {
    const resetUrl = `${this.appUrl}/reset-password?token=${encodeURIComponent(params.resetToken)}`;
    const template = passwordResetEmail({
      appUrl: this.appUrl,
      resetUrl,
      expiresInMinutes: params.expiresInMinutes,
    });

    if (!this.resend) {
      const hint = `${params.resetToken.slice(0, 8)}…`;
      this.logger.log(
        `Password reset stub → ${params.to} (token ${hint}, expires ${params.expiresInMinutes}m)`,
      );
      this.logger.log(`Reset URL: ${resetUrl}`);
      if (process.env.NODE_ENV !== 'production') {
        this.logger.warn(
          `[dev] Full reset token for ${params.to}: ${params.resetToken}`,
        );
      }
      return;
    }

    const { error } = await this.resend.emails.send({
      from: this.from,
      to: params.to,
      subject: template.subject,
      text: template.text,
      html: template.html,
    });

    if (error) {
      this.logger.error(`Resend failed for ${params.to}: ${error.message}`);
      throw new Error(error.message);
    }

    this.logger.log(`Password reset email sent via Resend → ${params.to}`);
  }
}
