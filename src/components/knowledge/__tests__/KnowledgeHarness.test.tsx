import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KnowledgeHarness } from '../KnowledgeHarness';
import { useKnowledgeStore } from '../../../store/useKnowledgeStore';
import { useFeatureFlagsStore } from '../../../store/useFeatureFlagsStore';
import * as knowledgeApi from '../../../services/knowledgeApi';
import type { TrustSummary } from '../../../types/docstore';
import type { RetrievalHit } from '../../../types/knowledge';

vi.mock('../../../services/knowledgeApi', () => ({
  searchTrustCorpus: vi.fn(),
  searchOrgReferenceCorpus: vi.fn(),
  askTrustCorpus: vi.fn(),
  askOrgReferenceCorpus: vi.fn(),
}));

const trusts: TrustSummary[] = [
  {
    id: 'trust_alpha',
    name: 'Sterling Family Trust',
    code: 'SFT-01',
    jurisdiction: 'Jersey',
    status: 'ACTIVE',
    permission: 'READ_WRITE',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'trust_beta',
    name: 'Apex Holdings Trust',
    code: 'AHT-02',
    jurisdiction: 'Cayman Islands',
    status: 'ACTIVE',
    permission: 'READ_ONLY',
    created_at: '2026-02-01T00:00:00Z',
  },
];

const trustVaultHit: RetrievalHit = {
  chunk_id: 'chk_vault_1',
  relevance_score: 0.94,
  provenance: {
    doc_id: 'doc_1',
    doc_title: 'Sterling Trust Deed <script>alert("xss")</script>',
    corpus_type: 'CLIENT_TRUST',
    document_family: 'trust_deed',
    effective_date: '2025-05-01',
    page_start: 4,
    page_end: 4,
    clause_ref: 'Clause 7.2',
    verbatim_quote: 'The Protector <img src=x onerror=alert(1)> may appoint successor Trustees.',
    is_superseded: false,
    bbox: { l: 0.1, t: 0.2, r: 0.85, b: 0.35 },
  },
};

const supersededRefHit: RetrievalHit = {
  chunk_id: 'chk_ref_superseded',
  relevance_score: 0.78,
  provenance: {
    doc_id: 'doc_ref_old',
    doc_title: 'Legacy Fiduciary Guidance (2020)',
    corpus_type: 'ORG_REFERENCE',
    document_family: 'tax_legal_guidance',
    effective_date: '2020-03-01',
    page_start: 11,
    page_end: 12,
    clause_ref: null,
    verbatim_quote: 'Prior guidance required annual physical attestation.',
    is_superseded: true,
    bbox: null,
  },
};

describe('KnowledgeHarness Core (TDD)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useKnowledgeStore.getState().reset();
    useFeatureFlagsStore.getState().resetFeatureFlags();
  });

  it('renders ScopeSecurityHeader, executes scoped search, renders Trust Vault vs Org Reference & SUPERSEDED badges, enforces XSS plain text, Gold rail, and Sky Jump to p.X', async () => {
    vi.mocked(knowledgeApi.searchTrustCorpus).mockResolvedValueOnce({
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust_alpha',
      egress_mode: 'zero_egress_local',
      hits: [trustVaultHit],
    });
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [supersededRefHit],
    });

    const onInspectCitation = vi.fn();
    useKnowledgeStore.getState().setScope('trust_alpha');

    const { container } = render(
      <KnowledgeHarness
        surface="standalone"
        trusts={trusts}
        onInspectCitation={onInspectCitation}
      />
    );

    // Header shows Zero-Egress Local and Trust Scope selector
    expect(screen.getByText('Zero-Egress Local')).toBeInTheDocument();
    expect(screen.getByText('Trust: Sterling Family Trust + Org Reference')).toBeInTheDocument();

    const supersededCheckbox = screen.getByLabelText(/Include Superseded Deeds/i) as HTMLInputElement;
    expect(supersededCheckbox.checked).toBe(false);
    fireEvent.click(supersededCheckbox);
    expect(supersededCheckbox.checked).toBe(true);

    const familySelect = screen.getByLabelText(/Document Family/i);
    fireEvent.change(familySelect, { target: { value: 'trust_deed' } });
    fireEvent.change(familySelect, { target: { value: '' } });
    fireEvent.change(familySelect, { target: { value: 'trust_deed' } });

    const searchInput = screen.getByPlaceholderText(/Search trust deeds, clauses, or fiduciary guidance/i);
    fireEvent.change(searchInput, { target: { value: 'Protector appointment power' } });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));

    await waitFor(() => {
      expect(screen.getByText('Trust Vault')).toBeInTheDocument();
      expect(screen.getByText('Org Reference')).toBeInTheDocument();
    });

    // Request included updated filters
    expect(knowledgeApi.searchTrustCorpus).toHaveBeenCalledWith('trust_alpha', {
      query: 'Protector appointment power',
      include_superseded: true,
      document_family: 'trust_deed',
    });

    // Badges: ACTIVE + SUPERSEDED + clause_ref + tabular score
    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
    expect(screen.getByText('SUPERSEDED')).toBeInTheDocument();
    expect(screen.getByText('Clause 7.2')).toBeInTheDocument();
    expect(screen.getByText('0.94')).toBeInTheDocument();

    // XSS safety: raw tags rendered as text, zero <script> or <img> DOM elements injected
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(
      screen.getByText(/The Protector <img src=x onerror=alert\(1\)> may appoint successor Trustees\./)
    ).toBeInTheDocument();

    // Select citation via Sky Jump to p.4 button -> pins 2px Sovereign Gold left rail
    const jumpBtn = screen.getByRole('button', { name: /Jump to p\.4/i });
    expect(jumpBtn.className).toContain('text-accent-link');
    expect(jumpBtn.className).toContain('font-tabular');

    fireEvent.click(jumpBtn);
    expect(onInspectCitation).toHaveBeenCalledWith(trustVaultHit);

    const activeCard = screen.getByTestId('retrieval-hit-chk_vault_1');
    expect(activeCard.className).toContain('border-l-2');
    expect(activeCard.className).toContain('border-l-accent-primary');

    // Switching Trust scope clears active hits/query and isolates session
    const scopeSelect = screen.getByLabelText(/Research Scope/i);
    fireEvent.change(scopeSelect, { target: { value: 'trust_beta' } });
    await waitFor(() => {
      expect(screen.queryByTestId('retrieval-hit-chk_vault_1')).not.toBeInTheDocument();
      expect(screen.getByText('Trust: Apex Holdings Trust + Org Reference')).toBeInTheDocument();
    });
  });

  it('locks scope selector in chart-pane mode, collapses filters behind Filters popover, and displays External LLM Active pill', async () => {
    vi.mocked(knowledgeApi.searchTrustCorpus).mockResolvedValueOnce({
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust_alpha',
      egress_mode: 'external_llm_gemini',
      hits: [],
    });
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [],
    });

    render(
      <KnowledgeHarness
        surface="chart-pane"
        trusts={trusts}
        lockedTrustId="trust_alpha"
        chartPermission="READ_ONLY"
        onInspectCitation={vi.fn()}
      />
    );

    // Scope is locked (no Research Scope dropdown) and shows lock indicator without duplicate Knowledge Dossier header
    expect(screen.queryByLabelText(/Research Scope/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Knowledge Dossier')).not.toBeInTheDocument();
    expect(screen.getByTitle(/Locked to Active Chart's Trust/i)).toBeInTheDocument();

    // Filters are collapsed behind Filters toggle in chart-pane surface
    expect(screen.queryByLabelText(/Document Family/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Include Superseded Deeds/i)).not.toBeInTheDocument();

    const filtersBtn = screen.getByRole('button', { name: /Filters/i });
    expect(filtersBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(filtersBtn);
    expect(filtersBtn).toHaveAttribute('aria-expanded', 'true');

    const familySelect = screen.getByLabelText(/Document Family/i);
    const supersededCheckbox = screen.getByLabelText(/Include Superseded Deeds/i);
    fireEvent.change(familySelect, { target: { value: 'trust_deed' } });
    fireEvent.click(supersededCheckbox);
    expect(screen.getByTestId('active-filters-badge')).toHaveTextContent('2');

    // Toggle closes filter popover while preserving badge count
    fireEvent.click(filtersBtn);
    expect(screen.queryByLabelText(/Document Family/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('active-filters-badge')).toHaveTextContent('2');

    // Search returning 0 hits with external egress mode shows External LLM Active & Insufficient Evidence empty card
    const input = screen.getByPlaceholderText(/Search trust deeds, clauses, or fiduciary guidance/i);
    fireEvent.change(input, { target: { value: 'nonexistent clause' } });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));

    await waitFor(() => {
      expect(screen.getByText('External LLM Active (Gemini)')).toBeInTheDocument();
      expect(screen.getByText(/No matching clauses found/i)).toBeInTheDocument();
    });
  });

  it('handles Org Reference Only scope, validation/API error dismissal, and fallback trust name when lockedTrustName omitted', async () => {
    vi.mocked(knowledgeApi.searchTrustCorpus).mockRejectedValueOnce(new Error('SEARCH_TIMEOUT'));
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [],
    });

    const { rerender } = render(
      <KnowledgeHarness
        surface="standalone"
        trusts={trusts}
        onInspectCitation={vi.fn()}
      />
    );

    expect(screen.getAllByText('Org Reference Only').length).toBeGreaterThanOrEqual(1);

    // Empty submit triggers validation alert & dismisses cleanly
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));
    const alertBanner = await screen.findByRole('alert');
    expect(alertBanner).toHaveTextContent('Please enter a search query.');
    const errorTextSpan = screen.getByText('Please enter a search query.');
    expect(errorTextSpan.className).not.toContain('truncate');
    fireEvent.click(screen.getByRole('button', { name: /Dismiss knowledge error/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // Locked trust without matching trust in trusts list uses lockedTrustName or fallback
    rerender(
      <KnowledgeHarness
        surface="chart-pane"
        trusts={[]}
        lockedTrustId="trust_unknown"
        lockedTrustName="Custom Chart Trust"
        chartPermission="READ_WRITE"
        onInspectCitation={vi.fn()}
      />
    );
    expect(screen.getByText('Trust: Custom Chart Trust + Org Reference')).toBeInTheDocument();

    // Locked trust with neither matching trust nor lockedTrustName falls back to Active Trust
    rerender(
      <KnowledgeHarness
        surface="chart-pane"
        trusts={[]}
        lockedTrustId="trust_unknown_2"
        onInspectCitation={vi.fn()}
      />
    );
    expect(screen.getByText('Trust: Active Trust + Org Reference')).toBeInTheDocument();

    // API error surfaces in alert
    const input = screen.getByPlaceholderText(/Search trust deeds, clauses, or fiduciary guidance/i);
    fireEvent.change(input, { target: { value: 'indemnity' } });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('SEARCH_TIMEOUT');

    // Unmatched activeScopeKey in unlocked mode falls back to Org Reference Only and inspects citation in ORG_REFERENCE
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [supersededRefHit],
    });
    const onInspectRef = vi.fn();
    useKnowledgeStore.getState().setScope('nonexistent_trust_id', false);
    rerender(
      <KnowledgeHarness
        surface="standalone"
        trusts={trusts}
        onInspectCitation={onInspectRef}
      />
    );
    expect(screen.getAllByText('Org Reference Only').length).toBeGreaterThanOrEqual(1);
    fireEvent.change(screen.getByLabelText(/Knowledge search query/i), {
      target: { value: 'attestation' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Jump to p\.11/i }));
    expect(onInspectRef).toHaveBeenCalledWith(supersededRefHit);
  });

  it('gates Grounded Q&A mode behind FeatureGate kb_chat and wires AgentThreadPanel citations and Tier-2 READ_ONLY controls', async () => {
    vi.mocked(knowledgeApi.askTrustCorpus).mockResolvedValueOnce({
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust_alpha',
      answer_text: 'The Protector may appoint successor Trustees [1].',
      insufficient_evidence: false,
      claims: [
        {
          statement: 'The Protector may appoint successor Trustees.',
          doc_id: 'doc_1',
          chunk_id: 'chk_vault_1',
          page_start: 4,
          clause_ref: 'Clause 7.2',
        },
      ],
      citations: [trustVaultHit.provenance],
      provider_used: 'ollama',
      egress_mode: 'zero_egress_local',
    });

    // When kb_chat is false, Grounded Q&A mode tab is hidden
    useFeatureFlagsStore.setState({
      flags: { docstore: true, rag_ingestion: false, rag_search: true, kb_chat: false },
      loaded: true,
    });
    const onInspect = vi.fn();

    const { rerender } = render(
      <KnowledgeHarness
        surface="chart-pane"
        trusts={trusts}
        lockedTrustId="trust_alpha"
        chartPermission="READ_ONLY"
        onInspectCitation={onInspect}
      />
    );
    expect(screen.queryByRole('tab', { name: /Grounded Q&A/i })).not.toBeInTheDocument();

    // Enable kb_chat -> Grounded Q&A mode tab appears and switches cleanly
    useFeatureFlagsStore.setState({
      flags: { docstore: true, rag_ingestion: false, rag_search: true, kb_chat: true },
      loaded: true,
    });
    rerender(
      <KnowledgeHarness
        surface="chart-pane"
        trusts={trusts}
        lockedTrustId="trust_alpha"
        chartPermission="READ_ONLY"
        onInspectCitation={onInspect}
      />
    );

    const qaTab = screen.getByRole('tab', { name: /Grounded Q&A/i });
    fireEvent.click(qaTab);

    fireEvent.change(screen.getByLabelText(/Synthesis Provider/i), {
      target: { value: 'ollama' },
    });
    fireEvent.change(screen.getByLabelText(/Grounded Q&A question/i), {
      target: { value: 'Who appoints successor Trustees?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Ask$/i }));

    const chip = await screen.findByRole('button', { name: '[1]' });
    fireEvent.click(chip);
    expect(onInspect).toHaveBeenCalledWith(
      expect.objectContaining({
        chunk_id: 'chk_vault_1',
        provenance: trustVaultHit.provenance,
      })
    );

    // Switch back to Search mode
    fireEvent.click(screen.getByRole('tab', { name: /^Search$/i }));
    expect(screen.getByLabelText(/Knowledge search query/i)).toBeInTheDocument();

    // Fallback chunkId when no claim matches doc_id+page_start
    useKnowledgeStore.setState((state) => ({
      sessions: {
        ...state.sessions,
        trust_alpha: {
          ...state.sessions.trust_alpha,
          turns: [
            {
              id: 'turn_fallback',
              question: 'Fallback?',
              answerText: 'Cited [1].',
              insufficientEvidence: false,
              claims: [],
              citations: [trustVaultHit.provenance],
              providerUsed: 'ollama',
              egressMode: 'zero_egress_local',
              toolTraces: [],
              tier2Proposals: [],
            },
          ],
        },
      },
    }));
    fireEvent.click(screen.getByRole('tab', { name: /Grounded Q&A/i }));
    fireEvent.click(screen.getByRole('button', { name: '[1]' }));
    expect(onInspect).toHaveBeenLastCalledWith(
      expect.objectContaining({
        chunk_id: 'citation:doc_1:4',
        provenance: trustVaultHit.provenance,
      })
    );
  });

  it('updates ScopeSecurityHeader to External LLM Armed (Gemini) when switching provider and gates Gemini Q&A behind ExternalLlmConfirmModal', async () => {
    vi.mocked(knowledgeApi.askOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      answer_text: 'Statutory precedent applies [1].',
      insufficient_evidence: false,
      claims: [],
      citations: [supersededRefHit.provenance],
      provider_used: 'gemini',
      egress_mode: 'external_llm_gemini',
    });

    useFeatureFlagsStore.setState({
      flags: { docstore: true, rag_ingestion: false, rag_search: true, kb_chat: true },
      loaded: true,
    });

    render(
      <KnowledgeHarness
        surface="standalone"
        trusts={trusts}
        onInspectCitation={vi.fn()}
      />
    );

    expect(screen.getByText('Zero-Egress Local')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Grounded Q&A/i }));

    // Switching Synthesis Provider to Gemini immediately updates ScopeSecurityHeader pill to amber Armed
    fireEvent.change(screen.getByLabelText(/Synthesis Provider/i), {
      target: { value: 'gemini' },
    });
    const armedPill = screen.getByText('External LLM Armed (Gemini)').parentElement!;
    expect(armedPill.className).toContain('amber');
    expect(screen.queryByText('Zero-Egress Local')).not.toBeInTheDocument();

    // Submitting opens ExternalLlmConfirmModal with Org Reference Library scope
    fireEvent.change(screen.getByLabelText(/Grounded Q&A question/i), {
      target: { value: 'What does statutory precedent require?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Ask$/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Org Reference Library');
    expect(dialog).toHaveTextContent('What does statutory precedent require?');
    expect(knowledgeApi.askOrgReferenceCorpus).not.toHaveBeenCalled();

    // Cancel keeps it local and does not dispatch API
    fireEvent.click(screen.getByRole('button', { name: /Cancel \(Keep Local\)/i }));
    expect(knowledgeApi.askOrgReferenceCorpus).not.toHaveBeenCalled();

    // Re-submit and approve -> dispatches API with provider: 'gemini' and updates pill to Active
    fireEvent.click(screen.getByRole('button', { name: /^Ask$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Approve External Q&A \(Logged\)/i }));

    await waitFor(() => {
      expect(knowledgeApi.askOrgReferenceCorpus).toHaveBeenCalledWith({
        question: 'What does statutory precedent require?',
        include_superseded: false,
        document_family: null,
        provider: 'gemini',
      });
    });

    expect(screen.getAllByText('External LLM Active (Gemini)').length).toBeGreaterThanOrEqual(1);
  });
});
