import { EMAIL_BRAND } from './brand';
import { escapeHtml, renderBrandedEmail } from './layout';

export type ContactMessageDetails = {
  name: string;
  email: string;
  college?: string;
  message: string;
};

export function contactMessageNotifyEmail(
  appUrl: string,
  details: ContactMessageDetails,
): { subject: string; html: string; text: string } {
  const { navy, label, hairline } = EMAIL_BRAND.colors;
  const rows: Array<[string, string]> = [
    ['Name', details.name],
    ['Email', details.email],
    ['College', details.college?.trim() ? details.college : 'Not provided'],
    ['Message', details.message],
  ];

  const rowsHtml = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0 0;border:1px solid ${hairline};border-radius:4px;overflow:hidden;">
      ${rows
        .map(
          ([labelText, value], index) => `
      <tr>
        <td style="padding:10px 14px;width:34%;vertical-align:top;font-size:12px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:${label};background-color:#f7f8fa;border-top:${index === 0 ? '0' : `1px solid ${hairline}`};">
          ${escapeHtml(labelText)}
        </td>
        <td style="padding:10px 14px;vertical-align:top;font-size:14px;line-height:1.5;color:${navy};border-top:${index === 0 ? '0' : `1px solid ${hairline}`};white-space:pre-wrap;">
          ${escapeHtml(value)}
        </td>
      </tr>`,
        )
        .join('')}
    </table>
  `;

  const { html, text } = renderBrandedEmail(appUrl, {
    preview: `Contact form: ${details.name}`,
    eyebrow: 'Support',
    title: 'New contact message',
    bodyHtml: `
      <p style="margin:0 0 14px;">Someone submitted the AwareCampus contact form.</p>
      ${rowsHtml}
    `,
    footerNote:
      'Reply directly to the sender email. This alert is for the AwareCampus inbox.',
  });

  return {
    subject: `Contact form: ${details.name}`,
    html,
    text: `${text}\n\nName: ${details.name}\nEmail: ${details.email}\nCollege: ${details.college?.trim() || 'Not provided'}\nMessage: ${details.message}`,
  };
}
