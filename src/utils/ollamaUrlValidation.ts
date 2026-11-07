/**
 * Linear-time SSRF-safe validation for enterprise Ollama URLs.
 * Matches backend `app/llm/validators.py` and strictly obeys:
 * - Rule 4 (cognitive complexity < 15)
 * - Rule 5 (zero ReDoS regex; linear checks, native URL parsing)
 */

export const MAX_OLLAMA_URL_LENGTH = 512;
export const FORBIDDEN_LOCAL_HOSTNAMES = new Set(['localhost', 'localhost.localdomain']);

export interface OllamaUrlValidationResult {
  isValid: boolean;
  error?: string;
  normalizedUrl?: string;
}

function checkIpv4Octets(octets: number[]): string | null {
  const [o1, o2] = octets;
  // Loopback (127.0.0.0/8)
  if (o1 === 127) {
    return 'Loopback IP addresses (127.0.0.0/8) are not permitted';
  }
  // Unspecified (0.0.0.0/8)
  if (o1 === 0) {
    return 'Unspecified IP addresses (0.0.0.0/8) are not permitted';
  }
  // Link-local (169.254.0.0/16)
  if (o1 === 169 && o2 === 254) {
    return 'Link-local IP addresses (169.254.0.0/16) are not permitted';
  }
  // Multicast (224.0.0.0/4: 224-239)
  if (o1 >= 224 && o1 <= 239) {
    return 'Multicast IP addresses are not permitted';
  }
  // Reserved / Future use (240.0.0.0/4: 240-255)
  if (o1 >= 240) {
    return 'Reserved/broadcast IP addresses are not permitted';
  }
  return null;
}

function parseAndValidateIpv4(parts: string[]): string | null {
  const octets = parts.map(Number);
  return checkIpv4Octets(octets);
}

function validateIpv4String(ipStr: string): string | null {
  const parts = ipStr.split('.');
  if (parts.length !== 4) {
    return null;
  }
  return parseAndValidateIpv4(parts);
}

function checkIpv4MappedHex(hexParts: string[]): string | null {
  const p1 = parseInt(hexParts[hexParts.length - 2], 16);
  const p2 = parseInt(hexParts[hexParts.length - 1], 16);
  const o1 = (p1 >> 8) & 0xff;
  const o2 = p1 & 0xff;
  const o3 = (p2 >> 8) & 0xff;
  const o4 = p2 & 0xff;
  return checkIpv4Octets([o1, o2, o3, o4]);
}

function validateIpv6String(ipStr: string): string | null {
  const lower = ipStr.toLowerCase();
  // Unspecified: ::
  if (lower === '::') {
    return 'Unspecified IP address ([::]) is not permitted';
  }
  // Loopback: ::1
  if (lower === '::1') {
    return 'Loopback IP address ([::1]) is not permitted';
  }
  // Link-local: fe80::/10 (starts with fe8, fe9, fea, feb)
  if (
    lower.startsWith('fe8') ||
    lower.startsWith('fe9') ||
    lower.startsWith('fea') ||
    lower.startsWith('feb')
  ) {
    return 'Link-local IPv6 addresses (fe80::/10) are not permitted';
  }
  // Multicast: ff00::/8 (starts with ff)
  if (lower.startsWith('ff')) {
    return 'Multicast IPv6 addresses (ff00::/8) are not permitted';
  }
  // IPv4-mapped IPv6 in hex (::ffff:x:y)
  if (lower.startsWith('::ffff:')) {
    const rest = lower.slice(7);
    const hexParts = rest.split(':');
    return checkIpv4MappedHex(hexParts);
  }
  return null;
}

function validateHostnameSafety(hostname: string): string | null {
  const lowerHost = hostname.toLowerCase();

  // Strip IPv6 brackets if present
  const isBracketed = lowerHost.startsWith('[') && lowerHost.endsWith(']');
  const unbracketed = isBracketed ? lowerHost.slice(1, -1) : lowerHost;

  // Check forbidden hostnames
  if (FORBIDDEN_LOCAL_HOSTNAMES.has(unbracketed) || unbracketed.endsWith('.localhost')) {
    return `Loopback and local hostnames ('${hostname}') are forbidden for enterprise Ollama endpoints`;
  }

  // Check IPv4
  const ipv4Err = validateIpv4String(unbracketed);
  if (ipv4Err) {
    return ipv4Err;
  }

  // Check IPv6
  if (unbracketed.includes(':')) {
    const ipv6Err = validateIpv6String(unbracketed);
    if (ipv6Err) {
      return ipv6Err;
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
