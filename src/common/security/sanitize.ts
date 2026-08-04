const CONTROL_CHARS = /\p{Cc}/gu;

/** Remove Unicode control characters (C0, DEL, etc.). */
export function stripControlCharacters(value: string): string {
  return value.replace(CONTROL_CHARS, '');
}

/** Strip control characters and collapse whitespace for user-facing text fields. */
export function sanitizePlainText(value: string): string {
  return stripControlCharacters(value).replace(/\s+/g, ' ').trim();
}

/**
 * Precomputed bcrypt hash used only to keep login timing similar when the
 * email does not exist (reduces account-enumeration via response timing).
 */
export const LOGIN_TIMING_DUMMY_HASH =
  '$2b$10$hqOkTWmhSvkxcCOUcEtCBuSn.MVEkypNdKL.Gh3CFgO.2LSEJZmzO';
