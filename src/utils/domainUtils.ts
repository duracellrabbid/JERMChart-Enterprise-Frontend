/**
 * Domain utility functions for enterprise onboarding.
 * Strictly adheres to Rule 4 (cognitive complexity < 15) and Rule 5 (linear string operations).
 */

const PUBLIC_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'ymail.com',
  'yahoo.co.uk',
  'aol.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'zoho.com',
  'mail.com',
  'gmx.com',
  'gmx.net',
  'fastmail.com',
  'yandex.com',
  'yandex.ru',
  'tutanota.com',
]);

/**
 * Check if domain or parent domain matches a consumer webmail domain in linear O(n) time.
 */
export function isPublicEmailDomain(domain: string): boolean {
  const normalized = domain.trim().toLowerCase();
  if (!normalized) {
    return false;
  }
  if (PUBLIC_DOMAINS.has(normalized)) {
    return true;
  }
  const parts = normalized.split('.');
  for (let i = 1; i < parts.length - 1; i++) {
    const parent = parts.slice(i).join('.');
    if (PUBLIC_DOMAINS.has(parent)) {
      return true;
    }
  }
  return false;
}

/**
 * Extracts and returns the domain from an email address using linear string primitives.
 */
export function extractEmailDomain(email: string): string {
  const trimmed = email.trim().toLowerCase();
  const atIdx = trimmed.indexOf('@');
  if (atIdx === -1 || atIdx !== trimmed.lastIndexOf('@')) {
    return '';
  }
  return trimmed.slice(atIdx + 1).trim();
}
