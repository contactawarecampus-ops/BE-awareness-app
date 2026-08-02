import { EMAIL_BRAND } from './brand';
import { escapeHtml, renderBrandedEmail } from './layout';

export function staffSetPasswordEmail(params: {
  appUrl: string;
  setPasswordUrl: string;
  collegeName: string;
  contactName: string;
  expiresInMinutes: number;
}): { subject: string; html: string; text: string } {
  const hours = Math.round(params.expiresInMinutes / 60);
  const { navy } = EMAIL_BRAND.colors;

  const { html, text } = renderBrandedEmail(params.appUrl, {
    preview: `Your ${params.collegeName} AwareCampus pilot is ready — set your password.`,
    eyebrow: 'College admin',
    title: 'Your college pilot is ready',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi ${escapeHtml(params.contactName)},</p>
      <p style="margin:0 0 14px;"><strong style="color:${navy};">${escapeHtml(params.collegeName)}</strong> is now active on AwareCampus. Set a password to open your college dashboard.</p>
      <p style="margin:0 0 14px;">This link expires in <strong style="color:${navy};">${hours} hours</strong>.</p>
    `,
    cta: {
      label: 'Set your password',
      url: params.setPasswordUrl,
    },
    footerNote:
      'After you set a password, sign in at the college staff login page. AwareCampus never asks for student health details by email.',
  });

  return {
    subject: `Activate your AwareCampus login — ${params.collegeName}`,
    html,
    text,
  };
}

export function staffPasswordResetEmail(params: {
  appUrl: string;
  resetUrl: string;
  expiresInMinutes: number;
}): { subject: string; html: string; text: string } {
  const { navy } = EMAIL_BRAND.colors;

  const { html, text } = renderBrandedEmail(params.appUrl, {
    preview: `Reset your AwareCampus college password — expires in ${params.expiresInMinutes} minutes.`,
    eyebrow: 'College admin',
    title: 'Reset your college password',
    bodyHtml: `
      <p style="margin:0 0 14px;">We received a request to reset the password for your AwareCampus college admin account.</p>
      <p style="margin:0 0 14px;">This link expires in <strong style="color:${navy};">${params.expiresInMinutes} minutes</strong>. If you did not request a reset, you can ignore this email.</p>
    `,
    cta: {
      label: 'Choose a new password',
      url: params.resetUrl,
    },
    footerNote:
      'For your privacy, this link can only be used once and will expire automatically.',
  });

  return {
    subject: 'Reset your AwareCampus college password',
    html,
    text,
  };
}
