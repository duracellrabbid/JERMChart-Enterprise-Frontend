import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { extractApiErrorMessage, jsonRequest } from '../apiClient';

describe('apiClient', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('extracts detail, message, non-object JSON, invalid JSON, and status fallbacks', async () => {
    expect(
      await extractApiErrorMessage({
        status: 403,
        statusText: 'Forbidden',
        json: async () => ({ detail: 'ACCESS_DENIED' }),
      } as Response)
    ).toBe('ACCESS_DENIED');

    expect(
      await extractApiErrorMessage({
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({ message: 'BAD_INPUT' }),
      } as Response)
    ).toBe('BAD_INPUT');

    expect(
      await extractApiErrorMessage({
        status: 422,
        statusText: 'Unprocessable Entity',
        json: async () => 'raw string',
      } as Response)
    ).toBe('Unprocessable Entity');

    expect(
      await extractApiErrorMessage({
        status: 502,
        statusText: 'Bad Gateway',
        json: async () => {
          throw new Error('invalid json');
        },
      } as Response)
    ).toBe('Bad Gateway');

    expect(
      await extractApiErrorMessage({
        status: 500,
        statusText: '',
        json: async () => ({}),
      } as Response)
    ).toBe('Request failed (500)');
  });

  it('jsonRequest sends credentials include, auto-sets Content-Type for JSON strings, preserves FormData, handles 204 and errors', async () => {
    vi.mocked(global.fetch)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 204,
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ id: 'doc_1' }),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        statusText: 'Conflict',
        json: async () => ({ detail: 'VERSION_CONFLICT' }),
      } as Response);

    const postRes = await jsonRequest<{ ok: boolean }>('/api/v1/test', {
      method: 'POST',
      body: JSON.stringify({ a: 1 }),
    });
    expect(postRes).toEqual({ ok: true });
    expect(global.fetch).toHaveBeenNthCalledWith(
      1,
      '/api/v1/test',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const emptyRes = await jsonRequest<Record<string, never>>('/api/v1/test/1', {
      method: 'DELETE',
    });
    expect(emptyRes).toEqual({});

    const fd = new FormData();
    const uploadRes = await jsonRequest<{ id: string }>('/api/v1/upload', {
      method: 'POST',
      body: fd,
    });
    expect(uploadRes).toEqual({ id: 'doc_1' });
    expect(global.fetch).toHaveBeenNthCalledWith(
      3,
      '/api/v1/upload',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: {},
        body: fd,
      })
    );

    await expect(jsonRequest('/api/v1/conflict')).rejects.toThrow('VERSION_CONFLICT');
  });
});
