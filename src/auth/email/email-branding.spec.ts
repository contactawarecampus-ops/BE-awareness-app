import { absoluteLogoUrl, EMAIL_BRAND } from './brand';
import { renderBrandedEmail } from './layout';
import { passwordResetEmail } from './password-reset.template';

describe('email branding', () => {
  it('builds absolute logo URL from APP_URL', () => {
    expect(absoluteLogoUrl('https://app.example.com')).toBe(
      `https://app.example.com${EMAIL_BRAND.logoPath}`,
    );
  });

  it('renders shared layout with verdant CTA and logo', () => {
    const { html, text } = renderBrandedEmail('https://app.example.com', {
      preview: 'Preview line',
      title: 'Hello',
      bodyHtml: '<p>Body copy</p>',
      cta: { label: 'Continue', url: 'https://app.example.com/go' },
    });

    expect(html).toContain(EMAIL_BRAND.colors.verdant);
    expect(html).toContain('https://app.example.com/awarecampus-logo.png');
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
    expect(mail.html).toContain(EMAIL_BRAND.colors.verdant);
    expect(mail.html).toContain('Choose a new password');
    expect(mail.html).toContain('reset-password?token=abc');
    expect(mail.text).toContain('reset-password?token=abc');
  });
});
