import { EMAIL_BRAND } from './brand';
import { escapeHtml, renderBrandedEmail } from './layout';

export function studentInviteEmail(params: {
  appUrl: string;
  inviteUrl: string;
  collegeName: string;
  expiresInHours: number;
}): { subject: string; text: string; html: string } {
  const { navy } = EMAIL_BRAND.colors;

  const { html, text } = renderBrandedEmail(params.appUrl, {
    preview: `${params.collegeName} invited you to AwareCampus.`,
    eyebrow: 'Student invite',
    title: 'You’re invited to AwareCampus',
    bodyHtml: `
      <p style="margin:0 0 14px;"><strong style="color:${navy};">${escapeHtml(params.collegeName)}</strong> invited you to join AwareCampus.</p>
      <p style="margin:0 0 14px;">Accept your invite to create your account. This link expires in <strong style="color:${navy};">${params.expiresInHours} hours</strong>.</p>
      <p style="margin:0;">If you did not expect this, you can ignore this email.</p>
    `,
    cta: {
      label: 'Accept invite',
      url: params.inviteUrl,
    },
    footerNote:
      'Your college only sees that you finished learning — never what you asked privately.',
  });

  return {
    subject: `You're invited to AwareCampus — ${params.collegeName}`,
    html,
    text,
  };
}
