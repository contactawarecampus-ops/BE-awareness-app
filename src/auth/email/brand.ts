/**
 * AwareCampus email palette — navy / red report system.
 * Keep all transactional templates on these tokens only.
 */
export const EMAIL_BRAND = {
  name: 'AwareCampus',
  tagline: 'Aware today, safer tomorrow',
  colors: {
    /** Headings, figures, CTA fills, inverted cells */
    navy: '#0D2B4D',
    /** Eyebrows, accents, emphasis */
    red: '#E6322F',
    /** Page and cell ground */
    white: '#FFFFFF',
    /** Body copy */
    body: '#33475C',
    /** Secondary copy */
    secondary: '#5B7189',
    /** Labels and notes */
    label: '#7086A0',
    /** Hairlines / borders */
    hairline: '#D3DCE5',
    /** Bar tracks */
    track: '#EDF1F5',
    /** Panel fill */
    panel: '#F3F6F9',
    /** Bar track on tint */
    trackTint: '#E1E7ED',
    /** Copy inside navy blocks */
    onNavy: '#B5C4D4',
    /** Muted copy inside navy blocks */
    onNavyMuted: '#8FA6BE',
  },
  /** Path on the public frontend origin — email templates only */
  logoPath: '/awarecampus-email-logo.jpg',
  /**
   * Public HTTPS logo for email clients (they cannot load localhost).
   * Override with EMAIL_LOGO_URL when needed.
   */
  publicLogoUrl: 'https://www.awarecampus.com/awarecampus-email-logo.jpg',
} as const;

/**
 * Absolute logo URL for `<img src>` in emails.
 * Prefer EMAIL_LOGO_URL; never emit localhost (inbox clients cannot reach it).
 */
export function absoluteLogoUrl(appUrl: string): string {
  const override = process.env.EMAIL_LOGO_URL?.trim();
  if (override) {
    return override;
  }

  const base = appUrl.replace(/\/$/, '');
  if (
    !base ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(base)
  ) {
    return EMAIL_BRAND.publicLogoUrl;
  }

  return `${base}${EMAIL_BRAND.logoPath}`;
}
