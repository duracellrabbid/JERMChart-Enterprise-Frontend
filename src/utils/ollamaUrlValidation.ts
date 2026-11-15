/**
 * SSRF-safe validation for enterprise Ollama URLs backed by ipaddr.js.
 * Matches backend `app/llm/validators.py` and strictly obeys:
 * - Rule 4 (cognitive complexity < 15)
 * - Rule 5 (zero ReDoS regex; linear checks, native URL & ipaddr.js parsing)
 */

import ipaddr from 'ipaddr.js';

export const MAX_OLLAMA_URL_LENGTH = 512;
export const FORBIDDEN_LOCAL_HOSTNAMES = new Set(['localhost', 'localhost.localdomain']);

const FORBIDDEN_IP_RANGES = new Set([
  'loopback',
  'unspecified',
  'linkLocal',
  'multicast',
  'reserved',
  'broadcast',
]);

export interface OllamaUrlValidationResult {
  isValid: boolean;
  error?: string;
  normalizedUrl?: string;
}

function validateHostnameSafety(hostname: string): string | null {
  const lowerHost = hostname.toLowerCase();

  // Strip IPv6 brackets if present
  const isBracketed = lowerHost.startsWith('[') && lowerHost.endsWith(']');
  const unbracketed = isBracketed ? lowerHost.slice(1, -1) : lowerHost;

  if (FORBIDDEN_LOCAL_HOSTNAMES.has(unbracketed) || unbracketed.endsWith('.localhost')) {
    return `Loopback and local hostnames ('${hostname}') are forbidden for enterprise Ollama endpoints`;
  }

  if (ipaddr.isValid(unbracketed)) {
    const range = ipaddr.process(unbracketed).range();
    if (FORBIDDEN_IP_RANGES.has(range)) {
      return `${range} IP addresses ('${hostname}') are not permitted`;
    }
  }

  return null;
}

/**
 * Validate an enterprise Ollama base URL linearly without catastrophic regex.
 * Normalizes by trimming and stripping trailing slashes.
 */
export function validateEnterpriseOllamaUrl(rawUrl: string): OllamaUrlValidationResult {
  if (typeof rawUrl !== 'string') {
    return { isValid: false, error: 'Ollama endpoint URL must be a non-empty string' };
  }

  let cleaned = rawUrl.trim();
  while (cleaned.endsWith('/')) {
    cleaned = cleaned.slice(0, -1);
  }

  if (cleaned.length === 0) {
    return { isValid: false, error: 'Ollama endpoint URL cannot be empty' };
  }

  if (cleaned.length > MAX_OLLAMA_URL_LENGTH) {
    return {
      isValid: false,
      error: `Ollama endpoint URL exceeds maximum allowed length of ${MAX_OLLAMA_URL_LENGTH} characters`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return { isValid: false, error: 'Malformed URL: unable to parse endpoint URL' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      isValid: false,
      error: `Invalid URL scheme '${parsed.protocol}'. Only http: and https: are permitted`,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      isValid: false,
      error: 'Embedded credentials in Ollama endpoint URL are forbidden',
    };
  }

  const hostnameErr = validateHostnameSafety(parsed.hostname);
  if (hostnameErr) {
    return { isValid: false, error: hostnameErr };
  }

  return { isValid: true, normalizedUrl: cleaned };
}
