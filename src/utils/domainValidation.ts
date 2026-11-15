/**
 * Enterprise corporate email validator backed by validator.js.
 * Strictly adheres to Rule 5 (ReDoS-free, zero superlinear regex) and Rule 4 (cognitive complexity < 15).
 */

import isEmail from 'validator/es/lib/isEmail';
import isFQDN from 'validator/es/lib/isFQDN';

export interface ValidationResult {
  isValid: boolean;
  normalizedEmail: string;
  domain: string;
  error?: string;
}

const MAX_EMAIL_LENGTH = 320;
const MAX_LOCAL_PART_LENGTH = 64;

function failureResult(error: string, domain = ''): ValidationResult {
  return {
    isValid: false,
    normalizedEmail: '',
    domain,
    error,
  };
}

function checkEmailParts(email: string): { localPart: string; domain: string } | string {
  const firstAt = email.indexOf('@');
  const lastAt = email.lastIndexOf('@');

  if (firstAt === -1) {
    return "Email missing '@' symbol.";
  }
  if (firstAt !== lastAt) {
    return "Email cannot contain multiple '@' symbols.";
  }
  if (firstAt === 0) {
    return 'Email local part cannot be empty.';
  }
  if (firstAt === email.length - 1) {
    return 'Email domain cannot be empty.';
  }

  const localPart = email.slice(0, firstAt).toLowerCase();
  const domain = email.slice(firstAt + 1).toLowerCase();

  if (localPart.length > MAX_LOCAL_PART_LENGTH) {
    return `Email local part cannot exceed ${MAX_LOCAL_PART_LENGTH} characters.`;
  }

  return { localPart, domain };
}

export function validateCorporateEmail(email: string, expectedDomain?: string): ValidationResult {
  const trimmed = (email || '').trim();

  if (!trimmed) {
    return failureResult('Email address cannot be empty.');
  }
  if (trimmed.length > MAX_EMAIL_LENGTH) {
    return failureResult(`Email exceeds maximum allowed length of ${MAX_EMAIL_LENGTH} characters.`);
  }

  const parts = checkEmailParts(trimmed);
  if (typeof parts === 'string') {
    return failureResult(parts);
  }

  if (
    !isFQDN(parts.domain, {
      require_tld: true,
      allow_underscores: false,
      allow_trailing_dot: false,
    })
  ) {
    return failureResult('Invalid corporate domain structure.', parts.domain);
  }

  if (!isEmail(trimmed)) {
    return failureResult('Invalid email address format.', parts.domain);
  }

  if (expectedDomain) {
    let cleanExpected = expectedDomain.trim().toLowerCase();
    while (cleanExpected.startsWith('@')) {
      cleanExpected = cleanExpected.slice(1);
    }
    if (parts.domain !== cleanExpected) {
      return failureResult(
        `Email domain '${parts.domain}' does not match corporate domain '${cleanExpected}'.`,
        parts.domain,
      );
    }
  }

  return {
    isValid: true,
    normalizedEmail: `${parts.localPart}@${parts.domain}`,
    domain: parts.domain,
  };
}
