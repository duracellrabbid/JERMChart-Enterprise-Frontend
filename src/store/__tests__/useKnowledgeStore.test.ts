import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useKnowledgeStore, selectActiveSession } from '../useKnowledgeStore';
import { useEnterpriseStore } from '../useEnterpriseStore';
import * as knowledgeApi from '../../services/knowledgeApi';
import * as enterpriseApi from '../../services/enterpriseApi';
import type { RetrievalHit, ScopedSearchResponse } from '../../types/knowledge';

vi.mock('../../services/knowledgeApi', () => ({
  searchTrustCorpus: vi.fn(),
  searchOrgReferenceCorpus: vi.fn(),
}));

vi.mock('../../services/enterpriseApi', () => ({
  logout: vi.fn(),
  getMe: vi.fn(),
  getMfaStatus: vi.fn(),
  listCharts: vi.fn(),
  listUsers: vi.fn(),
}));

const trustHit: RetrievalHit = {
  chunk_id: 'chk_trust_1',
  relevance_score: 0.91,
  provenance: {
    doc_id: 'doc_trust_1',
    doc_title: 'Apex Dynasty Trust Deed',
    corpus_type: 'CLIENT_TRUST',
    document_family: 'trust_deed',
    effective_date: '2025-05-01',
    page_start: 3,
    page_end: 3,
    clause_ref: 'Clause 4.1',
    verbatim_quote: 'The Trustees shall hold the Trust Fund upon discretionary trusts.',
    is_superseded: false,
    bbox: { l: 0.1, t: 0.2, r: 0.85, b: 0.35 },
  },
};

const orgRefHit: RetrievalHit = {
  chunk_id: 'chk_ref_1',
  relevance_score: 0.95,
  provenance: {
    doc_id: 'doc_ref_1',
    doc_title: 'Jersey Fiduciary Practice Note',
    corpus_type: 'ORG_REFERENCE',
    document_family: 'tax_legal_guidance',
    effective_date: '2026-01-10',
    page_start: 7,
    page_end: 7,
    clause_ref: 'Section 2.4',
    verbatim_quote: 'Protector consent powers require documented fiduciary review.',
    is_superseded: false,
    bbox: null,
  },
};

describe('useKnowledgeStore (TDD)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    useKnowledgeStore.getState().reset();
    useEnterpriseStore.getState().reset();
  });

  it('maintains strict single-Trust session isolation and clears active results/query when switching scopes', async () => {
    const trustAResp: ScopedSearchResponse = {
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust_a',
      egress_mode: 'zero_egress_local',
      hits: [trustHit],
    };
    const orgRefResp: ScopedSearchResponse = {
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [orgRefHit],
    };

    vi.mocked(knowledgeApi.searchTrustCorpus).mockResolvedValueOnce(trustAResp);
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce(orgRefResp);

    const setItemLocalSpy = vi.spyOn(Storage.prototype, 'setItem');

    await useKnowledgeStore
      .getState()
      .search('trustees discretionary powers', { kind: 'TRUST', trustId: 'trust_a', trustName: 'Trust A' });

    const stateAfterA = useKnowledgeStore.getState();
    expect(stateAfterA.activeScopeKey).toBe('trust_a');
    const sessionA = selectActiveSession(stateAfterA);
    expect(sessionA.query).toBe('trustees discretionary powers');
    expect(sessionA.hasSearched).toBe(true);
    expect(sessionA.hits).toHaveLength(2);
    // Sorted descending by relevance_score (0.95 orgRefHit then 0.91 trustHit)
    expect(sessionA.hits[0].chunk_id).toBe('chk_ref_1');
    expect(sessionA.hits[1].chunk_id).toBe('chk_trust_1');

    // Switch to Trust B: active query and hits must be clean and isolated
    useKnowledgeStore.getState().setScope('trust_b');
    const stateAfterSwitch = useKnowledgeStore.getState();
    expect(stateAfterSwitch.activeScopeKey).toBe('trust_b');
    const sessionB = selectActiveSession(stateAfterSwitch);
    expect(sessionB.query).toBe('');
    expect(sessionB.hits).toEqual([]);
    expect(sessionB.hasSearched).toBe(false);
    expect(sessionB.activeCitation).toBeNull();
    expect(sessionB.error).toBeNull();

    // Zero browser persistence
    expect(setItemLocalSpy).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('searches ORG_REFERENCE scope directly and preserves external egressMode when returned', async () => {
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'external_llm_gemini',
      hits: [orgRefHit],
    });

    useKnowledgeStore.getState().setScope('ORG_REFERENCE');
    useKnowledgeStore.getState().setIncludeSuperseded(true);
    useKnowledgeStore.getState().setDocumentFamily('tax_legal_guidance');

    const hits = await useKnowledgeStore
      .getState()
      .search('  Protector consent  ', { kind: 'ORG_REFERENCE' });

    expect(knowledgeApi.searchOrgReferenceCorpus).toHaveBeenCalledWith({
      query: 'Protector consent',
      include_superseded: true,
      document_family: 'tax_legal_guidance',
    });
    expect(hits).toEqual([orgRefHit]);
    const active = selectActiveSession(useKnowledgeStore.getState());
    expect(active.egressMode).toBe('external_llm_gemini');
  });

  it('blocks cross-trust searches when lockedScopeKey is enforced', async () => {
    useKnowledgeStore.getState().setScope('trust_locked', true);

    const hits = await useKnowledgeStore
      .getState()
      .search('deed query', { kind: 'TRUST', trustId: 'trust_other', trustName: 'Other' });

    expect(hits).toEqual([]);
    expect(knowledgeApi.searchTrustCorpus).not.toHaveBeenCalled();
    expect(selectActiveSession(useKnowledgeStore.getState()).error).toMatch(/locked/i);

    useKnowledgeStore.getState().clearError();
    expect(selectActiveSession(useKnowledgeStore.getState()).error).toBeNull();
  });

  it('handles empty query validation, API Error/non-Error rejections, and partial trust-only mock responses', async () => {
    useKnowledgeStore.getState().setScope('trust_a', false);

    // Empty query
    const emptyHits = await useKnowledgeStore
      .getState()
      .search('   ', { kind: 'TRUST', trustId: 'trust_a', trustName: 'Trust A' });
    expect(emptyHits).toEqual([]);
    expect(selectActiveSession(useKnowledgeStore.getState()).error).toBe('Please enter a search query.');

    // Error instance rejection
    vi.mocked(knowledgeApi.searchTrustCorpus).mockRejectedValueOnce(new Error('TRUST_NOT_FOUND'));
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [],
    });

    await useKnowledgeStore
      .getState()
      .search('clause 1', { kind: 'TRUST', trustId: 'trust_a', trustName: 'Trust A' });
    expect(selectActiveSession(useKnowledgeStore.getState()).error).toBe('TRUST_NOT_FOUND');

    // Non-Error rejection
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockRejectedValueOnce('unknown failure');
    useKnowledgeStore.getState().setScope('ORG_REFERENCE');
    await useKnowledgeStore.getState().search('clause 2', { kind: 'ORG_REFERENCE' });
    expect(selectActiveSession(useKnowledgeStore.getState()).error).toBe('Knowledge search failed');

    // Trust search with undefined ref response & non-local trust egress mode
    vi.mocked(knowledgeApi.searchTrustCorpus).mockResolvedValueOnce({
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust_a',
      egress_mode: 'external_llm',
      hits: [trustHit],
    });
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce(undefined as any);
    useKnowledgeStore.getState().setScope('trust_a');
    const trustOnly = await useKnowledgeStore
      .getState()
      .search('clause 3', { kind: 'TRUST', trustId: 'trust_a', trustName: 'Trust A' });
    expect(trustOnly).toEqual([trustHit]);
    expect(selectActiveSession(useKnowledgeStore.getState()).egressMode).toBe('external_llm');

    // Ref response carries external egress mode & empty mode falls back to zero_egress_local
    vi.mocked(knowledgeApi.searchTrustCorpus).mockResolvedValueOnce({
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust_a',
      egress_mode: 'zero_egress_local',
      hits: [trustHit],
    });
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'external_llm_openai',
      hits: [orgRefHit],
    });
    await useKnowledgeStore
      .getState()
      .search('clause 4', { kind: 'TRUST', trustId: 'trust_a', trustName: 'Trust A' });
    expect(selectActiveSession(useKnowledgeStore.getState()).egressMode).toBe('external_llm_openai');

    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: '',
      hits: [],
    });
    useKnowledgeStore.getState().setScope('ORG_REFERENCE');
    await useKnowledgeStore.getState().search('clause 5', { kind: 'ORG_REFERENCE' });
    expect(selectActiveSession(useKnowledgeStore.getState()).egressMode).toBe('zero_egress_local');

    vi.mocked(knowledgeApi.searchTrustCorpus).mockResolvedValueOnce({
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust_a',
      egress_mode: '',
      hits: [trustHit],
    });
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: '',
      hits: [],
    });
    useKnowledgeStore.getState().setScope('trust_a');
    await useKnowledgeStore
      .getState()
      .search('clause 6', { kind: 'TRUST', trustId: 'trust_a', trustName: 'Trust A' });
    expect(selectActiveSession(useKnowledgeStore.getState()).egressMode).toBe('zero_egress_local');
  });

  it('tracks activeCitation, pendingResearchScope, and wipes all sessions immediately on logout() and reset()', async () => {
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [orgRefHit],
    });

    useKnowledgeStore.getState().setScope('ORG_REFERENCE');
    await useKnowledgeStore.getState().search('fiduciary', { kind: 'ORG_REFERENCE' });
    useKnowledgeStore.getState().selectCitation({
      chunkId: 'chk_ref_1',
      docId: 'doc_ref_1',
      docTitle: 'Jersey Fiduciary Practice Note',
      corpusType: 'ORG_REFERENCE',
      page: 7,
      isSuperseded: false,
    });
    useKnowledgeStore.getState().setPendingResearchScope('trust_a');

    expect(selectActiveSession(useKnowledgeStore.getState()).activeCitation?.docId).toBe('doc_ref_1');
    expect(useKnowledgeStore.getState().pendingResearchScope).toBe('trust_a');

    vi.mocked(enterpriseApi.logout).mockResolvedValueOnce();
    await useEnterpriseStore.getState().logout();

    const wiped = useKnowledgeStore.getState();
    expect(wiped.activeScopeKey).toBe('ORG_REFERENCE');
    expect(wiped.lockedScopeKey).toBeNull();
    expect(wiped.pendingResearchScope).toBeNull();
    expect(wiped.sessions).toEqual({});
  });
});
