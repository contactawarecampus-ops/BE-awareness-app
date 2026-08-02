import { EMAIL_BRAND } from './brand';
import { escapeHtml, renderBrandedEmail } from './layout';

export function passwordResetEmail(params: {
  appUrl: string;
  resetUrl: string;
  expiresInMinutes: number;
}): { subject: string; html: string; text: string } {
  const safeUrl = escapeHtml(params.resetUrl);
  const { navy, label } = EMAIL_BRAND.colors;

  const { html, text } = renderBrandedEmail(params.appUrl, {
    preview: `Reset your AwareCampus password — link expires in ${params.expiresInMinutes} minutes.`,
    eyebrow: 'Account security',
    title: 'Reset your password',
    bodyHtml: `
      <p style="margin:0 0 14px;">We received a request to reset the password for your AwareCampus account.</p>
      <p style="margin:0 0 14px;">This link expires in <strong style="color:${navy};">${params.expiresInMinutes} minutes</strong>. If you did not request a reset, you can safely ignore this email — your password will stay the same.</p>
      <p style="margin:0 0 8px;font-size:13px;color:${label};">Or paste this URL into your browser:</p>
      <p style="margin:0;font-size:12px;word-break:break-all;color:${navy};">
        <a href="${safeUrl}" style="color:${navy};text-decoration:underline;">${safeUrl}</a>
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
