import { describe, it, expect } from 'vitest';
import { isPublicEmailDomain, extractEmailDomain } from '../../utils/domainUtils';

describe('domainUtils', () => {
  it('correctly identifies public webmail domains', () => {
    expect(isPublicEmailDomain('gmail.com')).toBe(true);
    expect(isPublicEmailDomain('googlemail.com')).toBe(true);
    expect(isPublicEmailDomain('OUTLOOK.COM')).toBe(true);
    expect(isPublicEmailDomain('sub.yahoo.com')).toBe(true);
    expect(isPublicEmailDomain('yahoo.co.uk')).toBe(true);
    expect(isPublicEmailDomain('acmeglobal.com')).toBe(false);
    expect(isPublicEmailDomain('corp.internal.net')).toBe(false);
    expect(isPublicEmailDomain('   ')).toBe(false);
  });

  it('extracts domain from email string', () => {
    expect(extractEmailDomain('admin@acmeglobal.com')).toBe('acmeglobal.com');
    expect(extractEmailDomain('user@SUB.DOMAIN.CO.UK')).toBe('sub.domain.co.uk');
    expect(extractEmailDomain('invalid-email')).toBe('');
    expect(extractEmailDomain('a@b@c.com')).toBe('');
    expect(extractEmailDomain('   ')).toBe('');
  });
});
