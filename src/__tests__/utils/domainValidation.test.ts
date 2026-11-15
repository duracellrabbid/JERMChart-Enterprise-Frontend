import { describe, it, expect } from 'vitest';
import { validateCorporateEmail } from '../../utils/domainValidation';

describe('domainValidation - validateCorporateEmail', () => {
  it('rejects empty or whitespace-only email', () => {
    expect(validateCorporateEmail('')).toEqual({
      isValid: false,
      normalizedEmail: '',
      domain: '',
      error: 'Email address cannot be empty.',
    });
    expect(validateCorporateEmail('   ')).toEqual({
      isValid: false,
      normalizedEmail: '',
      domain: '',
      error: 'Email address cannot be empty.',
    });
  });

  it('rejects email exceeding maximum length of 320 characters', () => {
    const longLocal = 'a'.repeat(300);
    const email = `${longLocal}@corporate-domain-with-more-than-thirty-chars.com`;
    expect(email.length).toBeGreaterThan(320);
    const result = validateCorporateEmail(email);
    expect(result.isValid).toBe(false);
    expect(result.error).toContain('320 characters');
  });

  it('rejects email without @ symbol', () => {
    const result = validateCorporateEmail('invalid-email.corporate.com');
    expect(result.isValid).toBe(false);
    expect(result.error).toContain("missing '@' symbol");
  });

  it('rejects email with multiple @ symbols', () => {
    const result = validateCorporateEmail('user@@corporate.com');
    expect(result.isValid).toBe(false);
    expect(result.error).toContain("multiple '@' symbols");

    const result2 = validateCorporateEmail('user@dept@corporate.com');
    expect(result2.isValid).toBe(false);
    expect(result2.error).toContain("multiple '@' symbols");
  });

  it('rejects empty local part or empty domain', () => {
    const emptyLocal = validateCorporateEmail('@corporate.com');
    expect(emptyLocal.isValid).toBe(false);
    expect(emptyLocal.error).toContain('local part cannot be empty');

    const emptyDomain = validateCorporateEmail('alice@');
    expect(emptyDomain.isValid).toBe(false);
    expect(emptyDomain.error).toContain('domain cannot be empty');
  });

  it('rejects local part exceeding 64 characters', () => {
    const longLocal = 'a'.repeat(65);
    const result = validateCorporateEmail(`${longLocal}@corporate.com`);
    expect(result.isValid).toBe(false);
    expect(result.error).toContain('local part cannot exceed 64 characters');
  });

  it('rejects domains with invalid dot placement or consecutive dots', () => {
    expect(validateCorporateEmail('user@.corp.com').isValid).toBe(false);
    expect(validateCorporateEmail('user@corp.com.').isValid).toBe(false);
    expect(validateCorporateEmail('user@corp..com').isValid).toBe(false);
  });

  it('rejects domains without TLD or with illegal characters', () => {
    expect(validateCorporateEmail('user@localhost').isValid).toBe(false);
    expect(validateCorporateEmail('user@corp domain.com').isValid).toBe(false);
    expect(validateCorporateEmail('user@corp!domain.com').isValid).toBe(false);
    expect(validateCorporateEmail('user with space@acme.com').isValid).toBe(false);
  });

  it('rejects domain labels with leading/trailing hyphens or exceeding 63 chars', () => {
    expect(validateCorporateEmail('user@-corp.com').isValid).toBe(false);
    expect(validateCorporateEmail('user@corp-.com').isValid).toBe(false);
    const longLabel = 'a'.repeat(64);
    expect(validateCorporateEmail(`user@${longLabel}.com`).isValid).toBe(false);
  });

  it('validates and normalizes valid corporate emails', () => {
    const res1 = validateCorporateEmail('Admin@Acme.Com');
    expect(res1).toEqual({
      isValid: true,
      normalizedEmail: 'admin@acme.com',
      domain: 'acme.com',
    });

    const res2 = validateCorporateEmail('  alice.smith+fiduciary@global-trust.org  ');
    expect(res2).toEqual({
      isValid: true,
      normalizedEmail: 'alice.smith+fiduciary@global-trust.org',
      domain: 'global-trust.org',
    });
  });

  it('enforces expected corporate domain matching when provided', () => {
    const valid = validateCorporateEmail('user@acme.com', 'acme.com');
    expect(valid.isValid).toBe(true);

    const validWithAt = validateCorporateEmail('user@acme.com', '@acme.com');
    expect(validWithAt.isValid).toBe(true);

    const validCaseInsensitive = validateCorporateEmail('USER@ACME.COM', 'Acme.Com');
    expect(validCaseInsensitive.isValid).toBe(true);

    const mismatch = validateCorporateEmail('user@othercorp.com', 'acme.com');
    expect(mismatch.isValid).toBe(false);
    expect(mismatch.error).toContain("does not match corporate domain 'acme.com'");

    const subdomainMismatch = validateCorporateEmail('user@sub.acme.com', 'acme.com');
    expect(subdomainMismatch.isValid).toBe(false);
    expect(subdomainMismatch.error).toContain("does not match corporate domain 'acme.com'");
  });
});
