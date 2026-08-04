import { EMAIL_BRAND } from './brand';
import { escapeHtml, renderBrandedEmail } from './layout';

export type CollegeRegistrationDetails = {
  contactName: string;
  collegeName: string;
  workEmail: string;
  contactPhone: string;
  message: string;
};

function detailsRowsHtml(details: CollegeRegistrationDetails): string {
  const { navy, label, hairline } = EMAIL_BRAND.colors;
  const rows: Array<[string, string]> = [
    ['Contact name', details.contactName],
    ['College name', details.collegeName],
    ['Work email', details.workEmail],
    ['Phone', details.contactPhone],
    ['Message', details.message],
  ];

  return `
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
}

function detailsText(details: CollegeRegistrationDetails): string {
  return [
    `Contact name: ${details.contactName}`,
    `College name: ${details.collegeName}`,
    `Work email: ${details.workEmail}`,
    `Phone: ${details.contactPhone}`,
    `Message: ${details.message}`,
  ].join('\n');
}

/** Ops inbox — new college registration submitted. */
export function collegeRegistrationNotifyEmail(
  appUrl: string,
  details: CollegeRegistrationDetails,
): { subject: string; html: string; text: string } {
  const { navy } = EMAIL_BRAND.colors;

  const { html, text } = renderBrandedEmail(appUrl, {
    preview: `New college registration: ${details.collegeName}`,
    eyebrow: 'Ops alert',
    title: 'New college registration',
    bodyHtml: `
      <p style="margin:0 0 14px;">A college submitted the pilot registration form on AwareCampus.</p>
      <p style="margin:0;font-size:14px;color:${navy};"><strong style="color:${navy};">${escapeHtml(details.collegeName)}</strong> — review and activate when ready.</p>
      ${detailsRowsHtml(details)}
    `,
    footerNote:
      'Activate with npm run activate-college after review. This alert is for internal ops only.',
  });

  return {
    subject: `New college registration — ${details.collegeName}`,
    html,
    text: `${text}\n\n${detailsText(details)}`,
  };
}

/** Acknowledgement to the college contact who submitted the form. */
export function collegeRegistrationAckEmail(
  appUrl: string,
  details: CollegeRegistrationDetails,
): { subject: string; html: string; text: string } {
  const { navy } = EMAIL_BRAND.colors;

  const { html, text } = renderBrandedEmail(appUrl, {
    preview: `We received your AwareCampus registration for ${details.collegeName}.`,
    eyebrow: 'College registration',
    title: 'We received your registration',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi ${escapeHtml(details.contactName)},</p>
      <p style="margin:0 0 14px;">Thanks for registering <strong style="color:${navy};">${escapeHtml(details.collegeName)}</strong> for an AwareCampus pilot. Our team will review your request and follow up when your college is ready to activate.</p>
      <p style="margin:0 0 8px;">Here is a copy of what you submitted:</p>
      ${detailsRowsHtml(details)}
    `,
    footerNote:
      'No action is needed from you right now. We will email this address when your pilot is activated.',
  });

  return {
    subject: `We received your AwareCampus registration — ${details.collegeName}`,
    html,
    text: `${text}\n\n${detailsText(details)}`,
  };
}
