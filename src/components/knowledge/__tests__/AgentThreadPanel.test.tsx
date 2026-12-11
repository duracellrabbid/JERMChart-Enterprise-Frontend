import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AgentThreadPanel } from '../AgentThreadPanel';
import type { AgentTurn } from '../../../types/knowledge';

const sampleTurnLocal: AgentTurn = {
  id: 'turn_1',
  question: 'Who holds power to appoint successor trustees?',
  answerText:
    'The Protector may appoint successor trustees by deed [1] subject to fiduciary consent [2].',
  insufficientEvidence: false,
  claims: [
    {
      statement: 'The Protector may appoint successor trustees by deed.',
      doc_id: 'doc_trust_1',
      chunk_id: 'chk_1',
      page_start: 4,
      clause_ref: 'Clause 7.2',
    },
    {
      statement: 'Appointments require documented fiduciary consent.',
      doc_id: 'doc_ref_1',
      chunk_id: 'chk_2',
      page_start: 9,
      clause_ref: 'Sec 3.1',
    },
  ],
  citations: [
    {
      doc_id: 'doc_trust_1',
      doc_title: 'Sterling Trust Deed',
      corpus_type: 'CLIENT_TRUST',
      document_family: 'trust_deed',
      effective_date: '2025-05-01',
      page_start: 4,
      page_end: 4,
      clause_ref: 'Clause 7.2',
      verbatim_quote: 'The Protector may appoint successor trustees by deed.',
      is_superseded: false,
      bbox: { l: 0.1, t: 0.2, r: 0.8, b: 0.35 },
    },
    {
      doc_id: 'doc_ref_1',
      doc_title: 'Jersey Fiduciary Practice Note',
      corpus_type: 'ORG_REFERENCE',
      document_family: 'tax_legal_guidance',
      effective_date: '2020-01-01',
      page_start: 9,
      page_end: 9,
      clause_ref: 'Sec 3.1',
      verbatim_quote: 'Appointments require documented fiduciary consent.',
      is_superseded: true,
      bbox: null,
    },
  ],
  providerUsed: 'ollama',
  egressMode: 'zero_egress_local',
  toolTraces: [
    {
      tool_name: 'search_trust_corpus',
      tier: 'tier1_read_only',
      scope_label: 'trust:trust_alpha',
      result_count: 4,
      duration_ms: 180,
    },
  ],
  tier2Proposals: [
    {
      id: 'prop_1',
      toolName: 'propose_chart_diff',
      summary: 'Add Protector appointment power edge to Sterling Trust.',
      diffPreview: '+ edge(Protector -> Sterling Trust, "appoint_power")',
      status: 'pending',
    },
  ],
};

const sampleTurnInsufficientAndGemini: AgentTurn = {
  id: 'turn_2',
  question: 'What is the secret override?',
  answerText: 'No verified clause found <script>alert("xss")</script> in active trust.',
  insufficientEvidence: true,
  claims: [],
  citations: [],
  providerUsed: 'gemini',
  egressMode: 'external_llm_gemini',
  toolTraces: [],
  tier2Proposals: [],
};

describe('AgentThreadPanel (TDD)', () => {
  it('renders Structured Chancery Dossier turns, inline Sky [1]/[2] citation chips, Zero-Egress indicator, and collapsible Tier-1 ToolExecutionTrace', () => {
    const onInspectCitation = vi.fn();
    const onAsk = vi.fn();
    const onChangeProvider = vi.fn();
    const onResolveTier2Proposal = vi.fn();

    render(
      <AgentThreadPanel
        turns={[sampleTurnLocal]}
        isAsking={false}
        providerPreference="ollama"
        chartPermission="READ_WRITE"
        onAsk={onAsk}
        onChangeProvider={onChangeProvider}
        onInspectCitation={onInspectCitation}
        onResolveTier2Proposal={onResolveTier2Proposal}
      />
    );

    // Local ollama turns omit redundant per-turn Zero-Egress badge (ScopeSecurityHeader displays it)
    expect(screen.queryByText('Zero-Egress Local (Ollama)')).not.toBeInTheDocument();
    expect(screen.queryByText('External LLM Active (Gemini)')).not.toBeInTheDocument();

    // Scrollable turns region appears above bottom-pinned Q&A composer form
    const scrollRegion = screen.getByTestId('agent-thread-scroll');
    const composerForm = screen.getByLabelText(/Grounded Q&A question/i).closest('form')!;
    expect(scrollRegion.className).toContain('flex-1');
    expect(scrollRegion.className).toContain('overflow-y-auto');
    expect(composerForm.className).toContain('mt-auto');
    expect(composerForm.className).toContain('border-t');
    expect(
      scrollRegion.compareDocumentPosition(composerForm) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    // Inline [1] and [2] Sky citation chips jump to cited provenance
    const chip1 = screen.getByRole('button', { name: '[1]' });
    expect(chip1.className).toContain('text-accent-link');
    expect(chip1.className).toContain('font-tabular');
    fireEvent.click(chip1);
    expect(onInspectCitation).toHaveBeenCalledWith(sampleTurnLocal.citations[0]);

    const chip2 = screen.getByRole('button', { name: '[2]' });
    fireEvent.click(chip2);
    expect(onInspectCitation).toHaveBeenCalledWith(sampleTurnLocal.citations[1]);

    // Source list shows SUPERSEDED marker on superseded citation
    expect(screen.getByText('SUPERSEDED')).toBeInTheDocument();

    // Collapsible Tier-1 ToolExecutionTrace disclosure row
    const traceBtn = screen.getByRole('button', {
      name: /search_trust_corpus · 4 hits · 180ms/i,
    });
    expect(traceBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/Scope: trust:trust_alpha/i)).not.toBeInTheDocument();
    fireEvent.click(traceBtn);
    expect(traceBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Scope: trust:trust_alpha/i)).toBeInTheDocument();
  });

  it('renders External LLM Active (Gemini) badge, Insufficient Evidence refusal card, and plain-text XSS safety', () => {
    const { container } = render(
      <AgentThreadPanel
        turns={[sampleTurnInsufficientAndGemini]}
        isAsking={false}
        providerPreference="gemini"
        onAsk={vi.fn()}
        onChangeProvider={vi.fn()}
        onInspectCitation={vi.fn()}
        onResolveTier2Proposal={vi.fn()}
      />
    );

    expect(screen.getByText('External LLM Active (Gemini)')).toBeInTheDocument();
    expect(screen.getByText('Insufficient Evidence')).toBeInTheDocument();
    expect(
      screen.getByText(/No verified clause found <script>alert\("xss"\)<\/script> in active trust\./)
    ).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
  });

  it('enables Tier-2 approval buttons in READ_WRITE mode and hard-disables with Read-Only lock badge when READ_ONLY', () => {
    const onResolve = vi.fn();

    const { rerender } = render(
      <AgentThreadPanel
        turns={[sampleTurnLocal]}
        isAsking={false}
        providerPreference="ollama"
        chartPermission="READ_WRITE"
        onAsk={vi.fn()}
        onChangeProvider={vi.fn()}
        onInspectCitation={vi.fn()}
        onResolveTier2Proposal={onResolve}
      />
    );

    // Plain-language Operate label for Tier-2 proposal card & Private Local AI provider option
    expect(screen.getByText('Proposed Chart Update — Approval Required')).toBeInTheDocument();
    expect(screen.queryByText('Tier-2 Mutating Proposal')).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Private Local AI (Zero-Egress Local)' })).toBeInTheDocument();

    const approveBtn = screen.getByRole('button', { name: /Approve & Apply/i });
    const rejectBtn = screen.getByRole('button', { name: /^Reject$/i });
    expect(approveBtn).not.toBeDisabled();
    expect(rejectBtn).not.toBeDisabled();
    expect(screen.queryByText('Read-Only — Approval Disabled')).not.toBeInTheDocument();

    fireEvent.click(approveBtn);
    expect(onResolve).toHaveBeenCalledWith('turn_1', 'prop_1', 'approved');

    fireEvent.click(rejectBtn);
    expect(onResolve).toHaveBeenCalledWith('turn_1', 'prop_1', 'rejected');

    // Hard-disabled when chartPermission === READ_ONLY
    rerender(
      <AgentThreadPanel
        turns={[sampleTurnLocal]}
        isAsking={false}
        providerPreference="ollama"
        chartPermission="READ_ONLY"
        onAsk={vi.fn()}
        onChangeProvider={vi.fn()}
        onInspectCitation={vi.fn()}
        onResolveTier2Proposal={onResolve}
      />
    );

    expect(screen.getByText('Read-Only — Approval Disabled')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Approve & Apply/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^Reject$/i })).toBeDisabled();

    // Resolved proposal status disables buttons and renders Approved/Rejected label
    const resolvedTurn: AgentTurn = {
      ...sampleTurnLocal,
      tier2Proposals: [
        { ...sampleTurnLocal.tier2Proposals[0], status: 'approved' },
        { ...sampleTurnLocal.tier2Proposals[0], id: 'prop_2', status: 'rejected' },
      ],
    };
    rerender(
      <AgentThreadPanel
        turns={[resolvedTurn]}
        isAsking={false}
        providerPreference="ollama"
        chartPermission="READ_WRITE"
        onAsk={vi.fn()}
        onChangeProvider={vi.fn()}
        onInspectCitation={vi.fn()}
        onResolveTier2Proposal={onResolve}
      />
    );
    expect(screen.getByText('Approved')).toBeInTheDocument();
    expect(screen.getByText('Rejected')).toBeInTheDocument();
    screen.getAllByRole('button', { name: /Approve & Apply/i }).forEach((b) => {
      expect(b).toBeDisabled();
    });
  });

  it('handles composer submit, provider switch, loading state, empty state, and fallback citation chips when answer lacks inline [n] tokens', () => {
    const onAsk = vi.fn();
    const onChangeProvider = vi.fn();
    const onInspectCitation = vi.fn();

    const turnWithoutInlineMarkers: AgentTurn = {
      ...sampleTurnLocal,
      id: 'turn_no_inline',
      answerText: 'Prose with unmatched [99] and [abc] brackets, [0], [1234], and [unclosed',
      citations: [sampleTurnLocal.citations[0]],
      tier2Proposals: [],
      toolTraces: [],
    };
    const turnWithoutCitations: AgentTurn = {
      ...sampleTurnLocal,
      id: 'turn_no_citations',
      answerText: 'Answer without citations array.',
      citations: [],
      tier2Proposals: [],
      toolTraces: [],
    };
    const turnLeadingCitation: AgentTurn = {
      ...sampleTurnLocal,
      id: 'turn_leading_cit',
      answerText: '[1] confirms Protector appointment power.',
      citations: [sampleTurnLocal.citations[0]],
      tier2Proposals: [],
      toolTraces: [],
    };

    const { rerender } = render(
      <AgentThreadPanel
        turns={[]}
        isAsking={false}
        providerPreference="ollama"
        onAsk={onAsk}
        onChangeProvider={onChangeProvider}
        onInspectCitation={onInspectCitation}
        onResolveTier2Proposal={vi.fn()}
      />
    );

    expect(screen.getByText(/Ask a grounded question/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Synthesis Provider/i), {
      target: { value: 'gemini' },
    });
    expect(onChangeProvider).toHaveBeenCalledWith('gemini');

    // Blank submit keeps input and delegates to onAsk; non-empty clears input
    const input = screen.getByLabelText(/Grounded Q&A question/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: /^Ask$/i }));
    expect(onAsk).toHaveBeenCalledWith('   ');
    expect(input.value).toBe('   ');

    fireEvent.change(input, { target: { value: '  Who is protector?  ' } });
    fireEvent.click(screen.getByRole('button', { name: /^Ask$/i }));
    expect(onAsk).toHaveBeenCalledWith('  Who is protector?  ');
    expect(input.value).toBe('');

    // Loading state + fallback citation chips + unclosed bracket + zero-citation turn
    rerender(
      <AgentThreadPanel
        turns={[turnWithoutInlineMarkers, turnWithoutCitations, turnLeadingCitation]}
        isAsking={true}
        providerPreference="ollama"
        onAsk={onAsk}
        onChangeProvider={onChangeProvider}
        onInspectCitation={onInspectCitation}
        onResolveTier2Proposal={vi.fn()}
      />
    );

    expect(screen.getByText(/Synthesizing grounded answer/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Ask$/i })).toBeDisabled();

    // Unmatched markers and unclosed bracket stay literal text, fallback chip [1] still rendered and clickable
    expect(screen.getByText(/unmatched \[99\] and \[abc\]/i)).toBeInTheDocument();
    expect(screen.getByText(/Answer without citations array\./i)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: '[1]' })[0]);
    expect(onInspectCitation).toHaveBeenCalledWith(sampleTurnLocal.citations[0]);
  });

  it('requires ExternalLlmConfirmModal confirmation before dispatching Gemini Q&A and keeps input on cancel', () => {
    const onAsk = vi.fn();

    render(
      <AgentThreadPanel
        turns={[]}
        isAsking={false}
        providerPreference="gemini"
        scopeLabel="Trust: Sterling Family Trust"
        onAsk={onAsk}
        onChangeProvider={vi.fn()}
        onInspectCitation={vi.fn()}
        onResolveTier2Proposal={vi.fn()}
      />
    );

    const input = screen.getByLabelText(/Grounded Q&A question/i) as HTMLInputElement;

    // Blank submission delegates immediately for validation without opening egress modal
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: /^Ask$/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onAsk).toHaveBeenCalledWith('   ');
    onAsk.mockClear();

    // Non-empty submission with Gemini opens ExternalLlmConfirmModal without calling onAsk
    fireEvent.change(input, { target: { value: 'Who holds appointment power?' } });
    fireEvent.click(screen.getByRole('button', { name: /^Ask$/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent('Trust: Sterling Family Trust');
    expect(dialog).toHaveTextContent('Who holds appointment power?');
    expect(dialog).toHaveTextContent(/audit log/i);
    expect(onAsk).not.toHaveBeenCalled();

    // Cancel preserves input and never calls onAsk
    fireEvent.click(screen.getByRole('button', { name: /Cancel \(Keep Local\)/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onAsk).not.toHaveBeenCalled();
    expect(input.value).toBe('Who holds appointment power?');

    // Re-submit and approve -> closes modal, clears input, calls onAsk with 'gemini'
    fireEvent.click(screen.getByRole('button', { name: /^Ask$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Approve External Q&A \(Logged\)/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onAsk).toHaveBeenCalledWith('Who holds appointment power?', 'gemini');
    expect(input.value).toBe('');
  });
});
