/**
 * Linear O(N) enterprise corporate email validator.
 * Strictly adheres to Rule 5 (ReDoS-free, zero superlinear regex) and Rule 4 (cognitive complexity < 15).
 */

export interface ValidationResult {
  isValid: boolean;
  normalizedEmail: string;
  domain: string;
  error?: string;
}

const MAX_EMAIL_LENGTH = 320;
const MAX_LOCAL_PART_LENGTH = 64;
const MAX_DOMAIN_LABEL_LENGTH = 63;

function isAlphaNumericOrHyphen(char: string): boolean {
  const code = char.charCodeAt(0);
  const isLower = code >= 97 && code <= 122; // a-z
  const isDigit = code >= 48 && code <= 57; // 0-9
  const isHyphen = code === 45; // -
  return isLower || isDigit || isHyphen;
}

function validateDomainLabel(label: string): string | null {
  if (label.length === 0 || label.length > MAX_DOMAIN_LABEL_LENGTH) {
    return 'Domain label length must be between 1 and 63 characters.';
  }
  if (label.startsWith('-') || label.endsWith('-')) {
    return 'Domain label cannot start or end with a hyphen.';
  }
  for (let i = 0; i < label.length; i++) {
    if (!isAlphaNumericOrHyphen(label[i])) {
      return 'Domain contains illegal characters.';
    }
  }
  return null;
}

function validateDomainStructure(domain: string): string | null {
  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return 'Invalid domain structure.';
  }
  if (!domain.includes('.')) {
    return 'Domain must include top-level domain.';
  }

  const labels = domain.split('.');
  for (const label of labels) {
    const error = validateDomainLabel(label);
    if (error) {
      return error;
    }
  }
  return null;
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
    return {
      isValid: false,
      normalizedEmail: '',
      domain: '',
      error: 'Email address cannot be empty.',
    };
  }

  if (trimmed.length > MAX_EMAIL_LENGTH) {
    return {
      isValid: false,
      normalizedEmail: '',
      domain: '',
      error: `Email exceeds maximum allowed length of ${MAX_EMAIL_LENGTH} characters.`,
    };
  }

  const parts = checkEmailParts(trimmed);
  if (typeof parts === 'string') {
    return {
      isValid: false,
      normalizedEmail: '',
      domain: '',
      error: parts,
    };
  }

  const domainError = validateDomainStructure(parts.domain);
  if (domainError) {
    return {
      isValid: false,
      normalizedEmail: '',
      domain: parts.domain,
      error: domainError,
    };
  }

  if (expectedDomain) {
    const cleanExpected = expectedDomain.trim().toLowerCase().replace(/^@+/, '');
    if (parts.domain !== cleanExpected) {
      return {
        isValid: false,
        normalizedEmail: '',
        domain: parts.domain,
        error: `Email domain '${parts.domain}' does not match corporate domain '${cleanExpected}'.`,
      };
    }
  }

  return {
    isValid: true,
    normalizedEmail: `${parts.localPart}@${parts.domain}`,
    domain: parts.domain,
  };
}
