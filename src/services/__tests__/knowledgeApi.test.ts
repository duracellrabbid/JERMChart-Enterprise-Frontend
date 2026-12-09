import { describe, it, expect, beforeEach, vi } from 'vitest';
import { searchTrustCorpus, searchOrgReferenceCorpus } from '../knowledgeApi';
import type { ScopedSearchResponse } from '../../types/knowledge';

describe('knowledgeApi (TDD)', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('searchTrustCorpus posts ScopedSearchRequest with credentials include and encoded trustId', async () => {
    const mockResponse: ScopedSearchResponse = {
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust/1',
      egress_mode: 'zero_egress_local',
      hits: [
        {
          chunk_id: 'chk_1',
          relevance_score: 0.94,
          provenance: {
            doc_id: 'doc_1',
            doc_title: 'Sterling Trust Deed',
            corpus_type: 'CLIENT_TRUST',
            document_family: 'trust_deed',
            effective_date: '2025-01-01',
            page_start: 4,
            page_end: 4,
            clause_ref: 'Clause 7.2',
            verbatim_quote: 'The Protector may remove any Trustee by written notice.',
            is_superseded: false,
            bbox: { l: 0.1, t: 0.2, r: 0.8, b: 0.35 },
          },
        },
      ],
    };

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue(mockResponse),
    });

    const result = await searchTrustCorpus('trust/1', {
      query: 'Protector removal power',
      include_superseded: false,
      document_family: 'trust_deed',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/trusts/trust%2F1/search',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          query: 'Protector removal power',
          include_superseded: false,
          document_family: 'trust_deed',
        }),
      })
    );
    expect(result).toEqual(mockResponse);
  });

  it('searchOrgReferenceCorpus posts ScopedSearchRequest to /api/v1/reference-docs/search', async () => {
    const mockResponse: ScopedSearchResponse = {
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [],
    };

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue(mockResponse),
    });

    const result = await searchOrgReferenceCorpus({ query: 'Jersey fiduciary guidance' });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/reference-docs/search',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ query: 'Jersey fiduciary guidance' }),
      })
    );
    expect(result).toEqual(mockResponse);
  });

  it('extracts detail, message, and statusText fallbacks on API errors', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: vi.fn().mockResolvedValue({ detail: 'TRUST_NOT_FOUND' }),
    });
    await expect(searchTrustCorpus('missing', { query: 'test' })).rejects.toThrow('TRUST_NOT_FOUND');

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      json: vi.fn().mockResolvedValue({ message: 'Access denied' }),
    });
    await expect(searchOrgReferenceCorpus({ query: 'test' })).rejects.toThrow('Access denied');

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: vi.fn().mockRejectedValue(new Error('invalid json')),
    });
    await expect(searchOrgReferenceCorpus({ query: 'test' })).rejects.toThrow('Internal Server Error');

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 502,
      statusText: '',
      json: vi.fn().mockResolvedValue({}),
    });
    await expect(searchOrgReferenceCorpus({ query: 'test' })).rejects.toThrow('Request failed (502)');

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
      json: vi.fn().mockResolvedValue(null),
    });
    await expect(searchOrgReferenceCorpus({ query: 'test' })).rejects.toThrow('Service Unavailable');
  });
});
