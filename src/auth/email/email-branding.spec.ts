import { absoluteLogoUrl, EMAIL_BRAND } from './brand';
import { renderBrandedEmail } from './layout';
import { passwordResetEmail } from './password-reset.template';
import { studentInviteEmail } from './student-invite.template';

describe('email branding', () => {
  const previousLogoUrl = process.env.EMAIL_LOGO_URL;

  afterEach(() => {
    if (previousLogoUrl === undefined) {
      delete process.env.EMAIL_LOGO_URL;
    } else {
      process.env.EMAIL_LOGO_URL = previousLogoUrl;
    }
  });

  it('builds absolute logo URL from APP_URL', () => {
    delete process.env.EMAIL_LOGO_URL;
    expect(absoluteLogoUrl('https://app.example.com')).toBe(
      `https://app.example.com${EMAIL_BRAND.logoPath}`,
    );
  });

  it('uses public logo when APP_URL is localhost', () => {
    delete process.env.EMAIL_LOGO_URL;
    expect(absoluteLogoUrl('http://localhost:3000')).toBe(
      EMAIL_BRAND.publicLogoUrl,
    );
  });

  it('prefers EMAIL_LOGO_URL override', () => {
    process.env.EMAIL_LOGO_URL = 'https://cdn.example.com/logo.png';
    expect(absoluteLogoUrl('http://localhost:3000')).toBe(
      'https://cdn.example.com/logo.png',
    );
  });

  it('renders shared layout with navy CTA, red eyebrow, and logo', () => {
    delete process.env.EMAIL_LOGO_URL;
    const { html, text } = renderBrandedEmail('https://app.example.com', {
      preview: 'Preview line',
      eyebrow: 'Account',
      title: 'Hello',
      bodyHtml: '<p>Body copy</p>',
      cta: { label: 'Continue', url: 'https://app.example.com/go' },
    });

    expect(html).toContain(EMAIL_BRAND.colors.navy);
    expect(html).toContain(EMAIL_BRAND.colors.red);
    expect(html).toContain(EMAIL_BRAND.colors.body);
    expect(html).toContain(EMAIL_BRAND.colors.panel);
    expect(html).toContain(EMAIL_BRAND.colors.hairline);
    expect(html).toContain(EMAIL_BRAND.colors.onNavy);
    expect(html).toContain(
      'https://app.example.com/awarecampus-email-logo.jpg',
    );
    expect(html).toContain('Aware today, safer tomorrow');
    expect(html).toContain('Continue');
    expect(html).toContain('https://app.example.com/go');
    expect(text).toContain('Continue: https://app.example.com/go');
  });

  it('builds password reset template with brand CTA', () => {
    const mail = passwordResetEmail({
      appUrl: 'https://app.example.com',
      resetUrl: 'https://app.example.com/reset-password?token=abc',
      expiresInMinutes: 60,
    });

    expect(mail.subject).toContain('AwareCampus');
    expect(mail.html).toContain(EMAIL_BRAND.colors.navy);
    expect(mail.html).toContain(EMAIL_BRAND.colors.red);
    expect(mail.html).toContain('Choose a new password');
    expect(mail.html).toContain('reset-password?token=abc');
    expect(mail.text).toContain('reset-password?token=abc');
  });

  it('builds student invite on the same palette', () => {
    const mail = studentInviteEmail({
      appUrl: 'https://app.example.com',
      inviteUrl: 'https://app.example.com/invite/accept?token=xyz',
      collegeName: 'Demo College',
      expiresInHours: 72,
    });

    expect(mail.html).toContain(EMAIL_BRAND.colors.navy);
    expect(mail.html).toContain(EMAIL_BRAND.colors.red);
    expect(mail.html).not.toContain('#1B6B57');
    expect(mail.html).toContain('Accept invite');
  });
});
