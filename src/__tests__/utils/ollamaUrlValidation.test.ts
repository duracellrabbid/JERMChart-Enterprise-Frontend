import { describe, it, expect } from 'vitest';
import { validateEnterpriseOllamaUrl } from '../../utils/ollamaUrlValidation';

describe('validateEnterpriseOllamaUrl (TDD & Security SSRF defenses)', () => {
  it('rejects non-string or empty input', () => {
    // @ts-expect-error test non-string
    expect(validateEnterpriseOllamaUrl(null)).toEqual({
      isValid: false,
      error: 'Ollama endpoint URL must be a non-empty string',
    });
    expect(validateEnterpriseOllamaUrl('')).toEqual({
      isValid: false,
      error: 'Ollama endpoint URL cannot be empty',
    });
    expect(validateEnterpriseOllamaUrl('   ///   ')).toEqual({
      isValid: false,
      error: 'Ollama endpoint URL cannot be empty',
    });
  });

  it('rejects URLs exceeding MAX_OLLAMA_URL_LENGTH (512)', () => {
    const longUrl = 'http://' + 'a'.repeat(510) + '.internal:11434';
    expect(validateEnterpriseOllamaUrl(longUrl).isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl(longUrl).error).toContain('exceeds maximum allowed length');
  });

  it('rejects non-http / non-https schemes', () => {
    expect(validateEnterpriseOllamaUrl('ftp://corp.internal:11434').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('file:///etc/passwd').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('javascript:alert(1)').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('gopher://corp.internal:11434').isValid).toBe(false);
  });

  it('rejects malformed URLs', () => {
    expect(validateEnterpriseOllamaUrl('http://').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('not a url').isValid).toBe(false);
  });

  it('rejects embedded credentials', () => {
    expect(validateEnterpriseOllamaUrl('http://admin:secret@corp.internal:11434').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('http://admin@corp.internal:11434').isValid).toBe(false);
  });

  it('rejects localhost and localdomain hostnames', () => {
    expect(validateEnterpriseOllamaUrl('http://localhost:11434').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('http://localhost').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('http://localhost.localdomain:11434').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('http://sub.localhost:11434').isValid).toBe(false);
  });

  it('rejects IPv4 loopback (127.0.0.0/8)', () => {
    expect(validateEnterpriseOllamaUrl('http://127.0.0.1:11434').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('http://127.0.1.1:11434').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('http://127.255.255.254:11434').isValid).toBe(false);
  });

  it('rejects unspecified IPv4 and IPv6 (0.0.0.0, [::])', () => {
    expect(validateEnterpriseOllamaUrl('http://0.0.0.0:11434').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('http://[::]:11434').isValid).toBe(false);
  });

  it('rejects IPv4 link-local (169.254.0.0/16)', () => {
    expect(validateEnterpriseOllamaUrl('http://169.254.169.254/latest').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('http://169.254.1.1:11434').isValid).toBe(false);
  });

  it('rejects IPv4 multicast and reserved (including RFC 3849 documentation IPv6)', () => {
    expect(validateEnterpriseOllamaUrl('http://224.0.0.1:11434').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('http://240.0.0.1:11434').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('http://[2001:db8::1]:11434').isValid).toBe(false);
  });

  it('rejects IPv6 loopback ([::1])', () => {
    expect(validateEnterpriseOllamaUrl('http://[::1]:11434').isValid).toBe(false);
  });

  it('rejects IPv6 link-local and multicast', () => {
    expect(validateEnterpriseOllamaUrl('http://[fe80::1]:11434').isValid).toBe(false);
    expect(validateEnterpriseOllamaUrl('http://[ff02::1]:11434').isValid).toBe(false);
  });

  it('rejects IPv4-mapped IPv6 loopback ([::ffff:127.0.0.1])', () => {
    expect(validateEnterpriseOllamaUrl('http://[::ffff:127.0.0.1]:11434').isValid).toBe(false);
  });

  it('accepts valid corporate internal domain names and normalizes trailing slashes', () => {
    const res1 = validateEnterpriseOllamaUrl('http://ollama.corp.internal:11434///');
    expect(res1).toEqual({
      isValid: true,
      normalizedUrl: 'http://ollama.corp.internal:11434',
    });

    const res2 = validateEnterpriseOllamaUrl('https://ai-cluster.company.net');
    expect(res2).toEqual({
      isValid: true,
      normalizedUrl: 'https://ai-cluster.company.net',
    });

    const res3 = validateEnterpriseOllamaUrl('http://[fd00::1]:11434');
    expect(res3).toEqual({
      isValid: true,
      normalizedUrl: 'http://[fd00::1]:11434',
    });
  });

  it('accepts valid corporate private IP addresses', () => {
    const res = validateEnterpriseOllamaUrl('http://10.0.1.50:11434');
    expect(res).toEqual({
      isValid: true,
      normalizedUrl: 'http://10.0.1.50:11434',
    });
  });

  it('validates corporate domain names containing numbers or subdomains', () => {
    const res1 = validateEnterpriseOllamaUrl('http://server123.corp:11434');
    expect(res1.isValid).toBe(true);

    const res2 = validateEnterpriseOllamaUrl('https://node-1.gpu.us-east.company.internal');
    expect(res2.isValid).toBe(true);

    const res3 = validateEnterpriseOllamaUrl('http://10.0.0.abc:11434');
    expect(res3.isValid).toBe(true);
  });
});
