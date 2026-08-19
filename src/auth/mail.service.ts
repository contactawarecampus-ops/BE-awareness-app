import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import {
  collegeRegistrationAckEmail,
  collegeRegistrationNotifyEmail,
  type CollegeRegistrationDetails,
} from './email/college-registration.template';
import {
  contactMessageNotifyEmail,
  type ContactMessageDetails,
} from './email/contact.template';
import { passwordResetEmail } from './email/password-reset.template';
import {
  staffPasswordResetEmail,
  staffSetPasswordEmail,
} from './email/staff-credentials.template';
import { studentInviteEmail } from './email/student-invite.template';

const DEFAULT_REGISTRATION_NOTIFY_TO = 'contact.awarecampus@gmail.com';

/**
 * Transactional mail via Resend (https://resend.com).
 * Without RESEND_API_KEY, falls back to a local stub that logs only.
 * All emails share AwareCampus branding (logo + navy/red palette).
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly resend: Resend | null;
  private readonly from: string;
  private readonly appUrl: string;
  private readonly registrationNotifyTo: string;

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
    this.registrationNotifyTo =
      this.config.get<string>('COLLEGE_REGISTRATION_NOTIFY_TO')?.trim() ||
      DEFAULT_REGISTRATION_NOTIFY_TO;
  }

  /** Registration notify/ack emails are production-only. */
  private isProduction(): boolean {
    return process.env.NODE_ENV === 'production';
  }

  /** When true, student invites are logged only (no Resend send). */
  private inviteEmailLogOnly(): boolean {
    const mode = (this.config.get<string>('INVITE_EMAIL_MODE') || 'log')
      .trim()
      .toLowerCase();
    return mode !== 'send';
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
    await this.dispatch({
      to: params.to,
      subject: template.subject,
      text: template.text,
      html: template.html,
      stubLabel: 'Password reset',
      stubToken: params.resetToken,
      stubUrl: resetUrl,
    });
  }

  async sendStaffSetPassword(params: {
    to: string;
    contactName: string;
    collegeName: string;
    token: string;
    expiresInMinutes: number;
  }): Promise<void> {
    const setPasswordUrl = `${this.appUrl}/college/reset-password?token=${encodeURIComponent(params.token)}`;
    const template = staffSetPasswordEmail({
      appUrl: this.appUrl,
      setPasswordUrl,
      collegeName: params.collegeName,
      contactName: params.contactName,
      expiresInMinutes: params.expiresInMinutes,
    });
    await this.dispatch({
      to: params.to,
      subject: template.subject,
      text: template.text,
      html: template.html,
      stubLabel: 'Staff set-password',
      stubToken: params.token,
      stubUrl: setPasswordUrl,
    });
  }

  async sendStaffPasswordReset(params: {
    to: string;
    resetToken: string;
    expiresInMinutes: number;
  }): Promise<void> {
    const resetUrl = `${this.appUrl}/college/reset-password?token=${encodeURIComponent(params.resetToken)}`;
    const template = staffPasswordResetEmail({
      appUrl: this.appUrl,
      resetUrl,
      expiresInMinutes: params.expiresInMinutes,
    });
    await this.dispatch({
      to: params.to,
      subject: template.subject,
      text: template.text,
      html: template.html,
      stubLabel: 'Staff password reset',
      stubToken: params.resetToken,
      stubUrl: resetUrl,
    });
  }

  async sendStudentInvite(params: {
    to: string;
    collegeName: string;
    token: string;
    expiresInHours: number;
  }): Promise<void> {
    const inviteUrl = `${this.appUrl}/invite/accept?token=${encodeURIComponent(params.token)}`;
    const template = studentInviteEmail({
      appUrl: this.appUrl,
      inviteUrl,
      collegeName: params.collegeName,
      expiresInHours: params.expiresInHours,
    });
    await this.dispatch({
      to: params.to,
      subject: template.subject,
      text: template.text,
      html: template.html,
      stubLabel: 'Student invite',
      stubToken: params.token,
      stubUrl: inviteUrl,
      forceLogOnly: this.inviteEmailLogOnly(),
    });
  }

  /**
   * Ops notify + college acknowledgement after public registration.
   * Sends only when NODE_ENV=production (and RESEND_API_KEY is set).
   */
  async sendCollegeRegistrationEmails(
    details: CollegeRegistrationDetails,
  ): Promise<void> {
    if (!this.isProduction()) {
      this.logger.log(
        `College registration emails skipped (non-production) → notify=${this.registrationNotifyTo} ack=${details.workEmail}`,
      );
      return;
    }

    const notify = collegeRegistrationNotifyEmail(this.appUrl, details);
    await this.dispatch({
      to: this.registrationNotifyTo,
      subject: notify.subject,
      text: notify.text,
      html: notify.html,
      stubLabel: 'College registration notify',
    });

    const ack = collegeRegistrationAckEmail(this.appUrl, details);
    await this.dispatch({
      to: details.workEmail,
      subject: ack.subject,
      text: ack.text,
      html: ack.html,
      stubLabel: 'College registration ack',
    });
  }

  /** Contact form → ops inbox. Sends whenever Resend is configured. */
  async sendContactMessage(details: ContactMessageDetails): Promise<void> {
    const notify = contactMessageNotifyEmail(this.appUrl, details);
    await this.dispatch({
      to: this.registrationNotifyTo,
      subject: notify.subject,
      text: notify.text,
      html: notify.html,
      stubLabel: 'Contact form',
      replyTo: details.email,
    });
  }

  private async dispatch(params: {
    to: string;
    subject: string;
    text: string;
    html: string;
    stubLabel: string;
    stubToken?: string;
    stubUrl?: string;
    forceLogOnly?: boolean;
    replyTo?: string;
  }): Promise<void> {
    if (!this.resend || params.forceLogOnly) {
      const mode = params.forceLogOnly ? 'log-only' : 'stub';
      if (params.stubToken) {
        const hint = `${params.stubToken.slice(0, 8)}…`;
        this.logger.log(
          `${params.stubLabel} ${mode} → ${params.to} (token ${hint})`,
        );
      } else {
        this.logger.log(`${params.stubLabel} ${mode} → ${params.to}`);
      }
      if (params.stubUrl) {
        this.logger.log(`URL: ${params.stubUrl}`);
      }
      if (params.stubToken && process.env.NODE_ENV !== 'production') {
        this.logger.warn(
          `[dev] Full token for ${params.to}: ${params.stubToken}`,
        );
      }
      return;
    }

    const { error } = await this.resend.emails.send({
      from: this.from,
      to: params.to,
      ...(params.replyTo ? { replyTo: params.replyTo } : {}),
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    if (error) {
      this.logger.error(`Resend failed for ${params.to}: ${error.message}`);
      throw new Error(error.message);
    }

    this.logger.log(`${params.stubLabel} email sent via Resend → ${params.to}`);
  }
}
