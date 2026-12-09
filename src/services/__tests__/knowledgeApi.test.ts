import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  searchTrustCorpus,
  searchOrgReferenceCorpus,
  askTrustCorpus,
  askOrgReferenceCorpus,
} from '../knowledgeApi';
import type { KbAskResponse, ScopedSearchResponse } from '../../types/knowledge';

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

  it('askTrustCorpus and askOrgReferenceCorpus post KbAskRequest to /ask endpoints', async () => {
    const mockAskResp: KbAskResponse = {
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust/1',
      answer_text: 'The Protector may appoint Trustees [1].',
      insufficient_evidence: false,
      claims: [
        {
          statement: 'The Protector may appoint Trustees.',
          doc_id: 'doc_1',
          chunk_id: 'chk_1',
          page_start: 4,
          clause_ref: 'Clause 7.2',
        },
      ],
      citations: [],
      provider_used: 'ollama',
      egress_mode: 'zero_egress_local',
    };

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue(mockAskResp),
    });

    const trustRes = await askTrustCorpus('trust/1', {
      question: 'Who appoints trustees?',
      provider: 'ollama',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/trusts/trust%2F1/ask',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ question: 'Who appoints trustees?', provider: 'ollama' }),
      })
    );
    expect(trustRes).toEqual(mockAskResp);

    const mockRefResp: KbAskResponse = {
      ...mockAskResp,
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      provider_used: 'gemini',
      egress_mode: 'external_llm_gemini',
    };
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue(mockRefResp),
    });

    const refRes = await askOrgReferenceCorpus({
      question: 'What is the guidance?',
      provider: 'gemini',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/reference-docs/ask',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ question: 'What is the guidance?', provider: 'gemini' }),
      })
    );
    expect(refRes).toEqual(mockRefResp);
  });
});
