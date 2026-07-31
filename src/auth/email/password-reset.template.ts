import { EMAIL_BRAND } from './brand';
import { renderBrandedEmail } from './layout';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function passwordResetEmail(params: {
  appUrl: string;
  resetUrl: string;
  expiresInMinutes: number;
}): { subject: string; html: string; text: string } {
  const safeUrl = escapeHtml(params.resetUrl);
  const verdant = EMAIL_BRAND.colors.verdant;

  const { html, text } = renderBrandedEmail(params.appUrl, {
    preview: `Reset your AwareCampus password — link expires in ${params.expiresInMinutes} minutes.`,
    title: 'Reset your password',
    bodyHtml: `
      <p style="margin:0 0 14px;">We received a request to reset the password for your AwareCampus account.</p>
      <p style="margin:0 0 14px;">This link expires in <strong>${params.expiresInMinutes} minutes</strong>. If you did not request a reset, you can safely ignore this email — your password will stay the same.</p>
      <p style="margin:0 0 8px;font-size:13px;color:#6B7682;">Or paste this URL into your browser:</p>
      <p style="margin:0;font-size:12px;word-break:break-all;color:${verdant};">
        <a href="${safeUrl}" style="color:${verdant};text-decoration:underline;">${safeUrl}</a>
      </p>
    `,
    cta: {
      label: 'Choose a new password',
      url: params.resetUrl,
    },
    footerNote:
      'For your privacy, this link can only be used once and will expire automatically.',
  });

  return {
    subject: 'Reset your AwareCampus password',
    html,
    text,
  };
}
