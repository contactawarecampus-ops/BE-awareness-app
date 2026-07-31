import { absoluteLogoUrl, EMAIL_BRAND } from './brand';

const { colors, name, tagline } = EMAIL_BRAND;

export type BrandedEmailContent = {
  /** Preheader text (inbox preview) */
  preview: string;
  /** Main headline */
  title: string;
  /** HTML body blocks (already escaped / trusted static markup) */
  bodyHtml: string;
  /** Primary CTA */
  cta?: { label: string; url: string };
  /** Extra footer note */
  footerNote?: string;
};

/**
 * Shared AwareCampus email chrome — logo, verdant CTA, privacy footer.
 * Table layout for broad client support.
 */
export function renderBrandedEmail(
  appUrl: string,
  content: BrandedEmailContent,
): { html: string; text: string } {
  const logoUrl = absoluteLogoUrl(appUrl);
  const homeUrl = appUrl.replace(/\/$/, '');
  const year = new Date().getFullYear();

  const ctaBlock = content.cta
    ? `
      <tr>
        <td align="center" style="padding: 8px 0 28px;">
          <a href="${escapeAttr(content.cta.url)}"
             style="display:inline-block;padding:14px 28px;background-color:${colors.verdant};color:${colors.white};font-size:15px;font-weight:600;text-decoration:none;border-radius:12px;font-family:Georgia,'Times New Roman',serif;">
            ${escapeHtml(content.cta.label)}
          </a>
        </td>
      </tr>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(content.title)}</title>
  <!--[if mso]><style>body,table,td{font-family:Arial,sans-serif!important}</style><![endif]-->
</head>
<body style="margin:0;padding:0;background-color:${colors.canvas};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    ${escapeHtml(content.preview)}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${colors.canvas};">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:${colors.paper};border-radius:16px;border:1px solid ${colors.border};overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 16px;background-color:${colors.mint};border-bottom:1px solid ${colors.border};">
              <a href="${escapeAttr(homeUrl)}" style="text-decoration:none;">
                <img src="${escapeAttr(logoUrl)}" alt="${escapeHtml(name)}" width="200" height="48" style="display:block;width:200px;height:auto;border:0;outline:none;" />
              </a>
              <p style="margin:10px 0 0;font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:12px;letter-spacing:0.04em;color:${colors.deep};">
                ${escapeHtml(tagline)}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 32px 8px;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:${colors.ink};">
              <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:400;color:${colors.ink};">
                ${escapeHtml(content.title)}
              </h1>
              <div style="font-size:15px;line-height:1.6;color:${colors.body};">
                ${content.bodyHtml}
              </div>
            </td>
          </tr>
          ${ctaBlock}
          <tr>
            <td style="padding:0 32px 28px;font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:13px;line-height:1.55;color:${colors.subtle};">
              ${
                content.footerNote
                  ? `<p style="margin:0 0 12px;">${escapeHtml(content.footerNote)}</p>`
                  : ''
              }
              <p style="margin:0;">
                ${escapeHtml(name)} never asks for health information by email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:${colors.deep};font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:12px;line-height:1.5;color:${colors.mint};">
              <strong style="color:${colors.white};">${escapeHtml(name)}</strong>
              <span style="opacity:0.85;"> · ${escapeHtml(tagline)}</span>
              <br />
              <span style="opacity:0.7;">© ${year} ${escapeHtml(name)}. Privacy-first campus education.</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textParts = [
    name,
    tagline,
    '',
    content.title,
    '',
    stripTags(content.bodyHtml),
    '',
  ];
  if (content.cta) {
    textParts.push(`${content.cta.label}: ${content.cta.url}`, '');
  }
  if (content.footerNote) {
    textParts.push(content.footerNote, '');
  }
  textParts.push(
    `${name} never asks for health information by email.`,
    `© ${year} ${name}`,
  );

  return { html, text: textParts.join('\n') };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/'/g, '&#39;');
}

function stripTags(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
