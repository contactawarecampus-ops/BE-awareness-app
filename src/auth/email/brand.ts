/** AwareCampus email brand tokens — keep aligned with FE globals.css */

export const EMAIL_BRAND = {
  name: 'AwareCampus',
  tagline: 'Aware today, safer tomorrow',
  colors: {
    verdant: '#1B6B57',
    deep: '#12483B',
    ink: '#0E1C2C',
    body: '#3D4A57',
    subtle: '#6B7682',
    mint: '#E8F2EE',
    paper: '#FFFFFF',
    canvas: '#F4F7F6',
    border: '#D8E3DE',
    white: '#FFFFFF',
  },
  /** Path on the public frontend origin */
  logoPath: '/awarecampus-logo.png',
} as const;

export function absoluteLogoUrl(appUrl: string): string {
  const base = appUrl.replace(/\/$/, '');
  return `${base}${EMAIL_BRAND.logoPath}`;
}
