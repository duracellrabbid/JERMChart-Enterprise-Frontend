/**
 * Structured Chancery Dossier AgentThreadPanel for Grounded Q&A and Two-Tier Agent Harness.
 * Renders hairline-divided dossier turns (no chat bubbles), plain-text XSS-safe answers
 * with inline Sky [n] citation chips, Rose Insufficient Evidence refusals, collapsible
 * Tier-1 ToolExecutionTrace disclosure rows, and Sovereign Gold Tier-2 approval cards.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

import React, { useState } from 'react';
import {
  BookOpenCheck,
  ChevronDown,
  ChevronRight,
  Loader2,
  Lock,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  AgentTurn,
  CitationProvenance,
  SynthesisProvider,
  Tier2Proposal,
  ToolExecutionTrace,
} from '../../types/knowledge';
import { ExternalLlmConfirmModal } from './ExternalLlmConfirmModal';

export interface AgentThreadPanelProps {
  turns: AgentTurn[];
  isAsking: boolean;
  providerPreference: SynthesisProvider;
  scopeLabel?: string;
  chartPermission?: 'READ_ONLY' | 'READ_WRITE';
  onAsk: (question: string, provider?: SynthesisProvider) => void;
  onChangeProvider: (provider: SynthesisProvider) => void;
  onInspectCitation: (citation: CitationProvenance) => void;
  onResolveTier2Proposal: (
    turnId: string,
    proposalId: string,
    decision: 'approved' | 'rejected'
  ) => void;
}

type AnswerSegment =
  | { kind: 'text'; value: string }
  | { kind: 'citation'; index: number; label: string };

function isShortDigitToken(token: string): boolean {
  if (token.length === 0 || token.length > 3) {
    return false;
  }
  for (let i = 0; i < token.length; i += 1) {
    const code = token.charCodeAt(i);
    if (code < 48 || code > 57) {
      return false;
    }
  }
  return true;
}

function parseCitationIndex(
  text: string,
  openIdx: number,
  closeIdx: number,
  citationCount: number
): number | null {
  const inner = text.slice(openIdx + 1, closeIdx);
  if (!isShortDigitToken(inner)) {
    return null;
  }
  const citationNum = Number(inner);
  return citationNum >= 1 && citationNum <= citationCount ? citationNum : null;
}

function splitAnswerSegments(text: string, citationCount: number): AnswerSegment[] {
  if (citationCount === 0 || text.length === 0) {
    return [{ kind: 'text', value: text }];
  }

  const segments: AnswerSegment[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    const openIdx = text.indexOf('[', cursor);
    if (openIdx === -1) {
      segments.push({ kind: 'text', value: text.slice(cursor) });
      break;
    }

    const closeIdx = text.indexOf(']', openIdx + 1);
    if (closeIdx === -1) {
      segments.push({ kind: 'text', value: text.slice(cursor) });
      break;
    }

    const citationNum = parseCitationIndex(text, openIdx, closeIdx, citationCount);
    if (citationNum === null) {
      segments.push({ kind: 'text', value: text.slice(cursor, openIdx + 1) });
      cursor = openIdx + 1;
      continue;
    }

    if (openIdx > cursor) {
      segments.push({ kind: 'text', value: text.slice(cursor, openIdx) });
    }
    segments.push({ kind: 'citation', index: citationNum - 1, label: `[${citationNum}]` });
    cursor = closeIdx + 1;
  }

  return segments;
}

interface GroundedAnswerProseProps {
  answerText: string;
  citations: CitationProvenance[];
  onInspectCitation: (citation: CitationProvenance) => void;
}

const CITATION_CHIP_CLASS =
  'inline-flex items-center px-1.5 py-0.5 mx-0.5 text-[11px] font-semibold font-tabular rounded-sm border border-sky-300 dark:border-sky-700/60 bg-sky-50/70 dark:bg-sky-950/30 text-accent-link hover:bg-sky-100 dark:hover:bg-sky-900/40 transition cursor-pointer align-baseline';

const GroundedAnswerProse: React.FC<GroundedAnswerProseProps> = ({
  answerText,
  citations,
  onInspectCitation,
}) => {
  const segments = splitAnswerSegments(answerText, citations.length);
  const hasInlineChips = segments.some((seg) => seg.kind === 'citation');

  return (
    <div className="space-y-2">
      <p className="text-xs leading-relaxed text-text-primary whitespace-pre-wrap">
        {segments.map((seg, idx) =>
          seg.kind === 'citation' ? (
            <button
              key={`cit-${idx}-${seg.index}`}
              type="button"
              onClick={() => onInspectCitation(citations[seg.index])}
              className={CITATION_CHIP_CLASS}
            >
              {seg.label}
            </button>
          ) : (
            <React.Fragment key={`txt-${idx}`}>{seg.value}</React.Fragment>
          )
        )}
      </p>

      {citations.length > 0 && !hasInlineChips && (
        <div className="flex flex-wrap items-center gap-1.5">
          {citations.map((citation, idx) => (
            <button
              key={`${citation.doc_id}-${citation.page_start}-${idx}`}
              type="button"
              onClick={() => onInspectCitation(citation)}
              className={CITATION_CHIP_CLASS}
            >
              [{idx + 1}]
            </button>
          ))}
        </div>
      )}

      {citations.length > 0 && (
        <div className="pt-1.5 border-t border-border-subtle space-y-1">
          {citations.map((citation, idx) => (
            <div
              key={`src-${citation.doc_id}-${citation.page_start}-${idx}`}
              className="flex flex-wrap items-center gap-1.5 text-[11px] text-text-muted font-tabular"
            >
              <span className="font-semibold text-accent-link">[{idx + 1}]</span>
              <span className="text-text-primary">{citation.doc_title}</span>
              {citation.clause_ref && <span>· {citation.clause_ref}</span>}
              <span>· p.{citation.page_start}</span>
              {citation.is_superseded && (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-sm border border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/50">
                  SUPERSEDED
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const ToolTraceRow: React.FC<{ trace: ToolExecutionTrace }> = ({ trace }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-sm border border-border-subtle bg-surface-bg/60">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-left font-tabular text-[11px] text-text-muted hover:text-text-primary hover:bg-surface-hover/50 transition cursor-pointer"
      >
        {expanded ? (
          <ChevronDown className="w-3 h-3 shrink-0" />
        ) : (
          <ChevronRight className="w-3 h-3 shrink-0" />
        )}
        <span>
          {trace.tool_name} · {trace.result_count} hits · {trace.duration_ms}ms
        </span>
      </button>
      {expanded && (
        <div className="px-3 py-1.5 border-t border-border-subtle font-tabular text-[11px] text-text-muted">
          Tier-1 Read-Only · Scope: {trace.scope_label}
        </div>
      )}
    </div>
  );
};

interface Tier2ProposalCardProps {
  turnId: string;
  proposal: Tier2Proposal;
  chartPermission?: 'READ_ONLY' | 'READ_WRITE';
  onResolve: (turnId: string, proposalId: string, decision: 'approved' | 'rejected') => void;
}

const PROPOSAL_STATUS_LABELS: Record<Tier2Proposal['status'], string> = {
  pending: 'Pending Approval',
  approved: 'Approved',
  rejected: 'Rejected',
};

const Tier2ProposalCard: React.FC<Tier2ProposalCardProps> = ({
  turnId,
  proposal,
  chartPermission,
  onResolve,
}) => {
  const isReadOnly = chartPermission === 'READ_ONLY';
  const isPending = proposal.status === 'pending';
  const actionsDisabled = isReadOnly || !isPending;

  return (
    <div className="rounded-sm border border-accent-primary/60 bg-surface-card p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-text-primary">
          <span className="font-chancery">Tier-2 Mutating Proposal</span>
          <span className="font-tabular text-text-muted">· {proposal.toolName}</span>
        </div>
        <span className="px-2 py-0.5 text-[11px] font-semibold rounded-sm border border-border-strong bg-surface-panel text-text-primary">
          {PROPOSAL_STATUS_LABELS[proposal.status]}
        </span>
      </div>

      {isReadOnly && (
        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-semibold rounded-sm bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/50">
          <Lock className="w-3 h-3 shrink-0" />
          <span>Read-Only — Approval Disabled</span>
        </div>
      )}

      <p className="text-xs text-text-primary">{proposal.summary}</p>

      <pre className="p-2 text-[11px] font-tabular bg-surface-bg border border-border-subtle rounded-sm text-text-primary overflow-x-auto whitespace-pre-wrap">
        {proposal.diffPreview}
      </pre>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          disabled={actionsDisabled}
          onClick={() => onResolve(turnId, proposal.id, 'rejected')}
          className="px-2.5 py-1 text-[11px] font-semibold rounded-sm border border-border-strong bg-surface-panel text-text-primary hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
        >
          Reject
        </button>
        <button
          type="button"
          disabled={actionsDisabled}
          onClick={() => onResolve(turnId, proposal.id, 'approved')}
          className="px-2.5 py-1 text-[11px] font-semibold rounded-sm border border-accent-primary bg-accent-primary text-accent-primary-fg hover:bg-accent-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
        >
          Approve &amp; Apply
        </button>
      </div>
    </div>
  );
};

interface AgentTurnBlockProps {
  turn: AgentTurn;
  chartPermission?: 'READ_ONLY' | 'READ_WRITE';
  onInspectCitation: (citation: CitationProvenance) => void;
  onResolveTier2Proposal: (
    turnId: string,
    proposalId: string,
    decision: 'approved' | 'rejected'
  ) => void;
}

const AgentTurnBlock: React.FC<AgentTurnBlockProps> = ({
  turn,
  chartPermission,
  onInspectCitation,
  onResolveTier2Proposal,
}) => {
  const isLocal = turn.providerUsed === 'ollama';

  return (
    <article data-testid={`agent-turn-${turn.id}`} className="bg-surface-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-surface-card border-b border-border-subtle">
        <p className="text-xs font-medium text-text-primary">{turn.question}</p>
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-sm border shrink-0 ${
            isLocal
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50'
              : 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/50'
          }`}
        >
          {isLocal ? (
            <ShieldCheck className="w-3 h-3 shrink-0" />
          ) : (
            <ShieldAlert className="w-3 h-3 shrink-0" />
          )}
          <span>{isLocal ? 'Zero-Egress Local (Ollama)' : 'External LLM Active (Gemini)'}</span>
        </span>
      </div>

      <div className="px-3 py-3 space-y-3">
        {turn.insufficientEvidence ? (
          <div className="p-3 rounded-sm border border-rose-300 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200 space-y-1">
            <div className="font-semibold">Insufficient Evidence</div>
            <p className="text-text-primary whitespace-pre-wrap">{turn.answerText}</p>
          </div>
        ) : (
          <GroundedAnswerProse
            answerText={turn.answerText}
            citations={turn.citations}
            onInspectCitation={onInspectCitation}
          />
        )}

        {turn.toolTraces.length > 0 && (
          <div className="space-y-1.5">
            {turn.toolTraces.map((trace, idx) => (
              <ToolTraceRow key={`${trace.tool_name}-${idx}`} trace={trace} />
            ))}
          </div>
        )}

        {turn.tier2Proposals.length > 0 && (
          <div className="space-y-2">
            {turn.tier2Proposals.map((proposal) => (
              <Tier2ProposalCard
                key={proposal.id}
                turnId={turn.id}
                proposal={proposal}
                chartPermission={chartPermission}
                onResolve={onResolveTier2Proposal}
              />
            ))}
          </div>
        )}
      </div>
    </article>
  );
};

export const AgentThreadPanel: React.FC<AgentThreadPanelProps> = ({
  turns,
  isAsking,
  providerPreference,
  scopeLabel = 'Org Reference Library',
  chartPermission,
  onAsk,
  onChangeProvider,
  onInspectCitation,
  onResolveTier2Proposal,
}) => {
  const [questionInput, setQuestionInput] = useState('');
  const [pendingGeminiQuestion, setPendingGeminiQuestion] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (questionInput.trim().length === 0) {
      onAsk(questionInput);
      return;
    }
    if (providerPreference === 'gemini') {
      setPendingGeminiQuestion(questionInput);
      return;
    }
    onAsk(questionInput);
    setQuestionInput('');
  };

  const handleConfirmGemini = () => {
    const questionToSend = pendingGeminiQuestion!;
    setPendingGeminiQuestion(null);
    setQuestionInput('');
    onAsk(questionToSend, 'gemini');
  };

  return (
    <div className="flex flex-col gap-3">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 p-3 bg-surface-panel border border-border-subtle rounded-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
            <span>Synthesis Provider:</span>
            <select
              aria-label="Synthesis Provider"
              value={providerPreference}
              onChange={(e) => onChangeProvider(e.target.value as SynthesisProvider)}
              className="text-xs px-2 py-1 bg-surface-bg border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary focus:border-accent-primary"
            >
              <option value="ollama">Ollama (Zero-Egress Local)</option>
              <option value="gemini">Gemini (External Opt-In)</option>
            </select>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder="Ask a grounded fiduciary question..."
            aria-label="Grounded Q&A question"
            className="flex-1 min-w-0 text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary placeholder:text-text-dim focus:outline-none focus:ring-1 focus:ring-accent-primary focus:border-accent-primary"
          />
          <button
            type="submit"
            disabled={isAsking}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-sm bg-accent-primary hover:bg-accent-primary-hover text-accent-primary-fg border border-accent-primary disabled:opacity-50 transition cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </div>
      </form>

      {isAsking && (
        <div className="flex items-center justify-center py-4 text-xs text-text-muted gap-2 border border-border-subtle rounded-sm bg-surface-panel">
          <Loader2 className="w-4 h-4 animate-spin text-accent-primary" />
          <span>Synthesizing grounded answer...</span>
        </div>
      )}

      {turns.length === 0 && !isAsking && (
        <div className="flex flex-col items-center justify-center py-10 text-center text-xs text-text-muted gap-2 border border-dashed border-border-subtle rounded-sm bg-surface-panel/40 px-4">
          <BookOpenCheck className="w-6 h-6 text-text-dim" />
          <p>Ask a grounded question to receive citation-verified analysis.</p>
        </div>
      )}

      {turns.length > 0 && (
        <div className="divide-y divide-border-subtle border border-border-subtle rounded-sm overflow-hidden">
          {turns.map((turn) => (
            <AgentTurnBlock
              key={turn.id}
              turn={turn}
              chartPermission={chartPermission}
              onInspectCitation={onInspectCitation}
              onResolveTier2Proposal={onResolveTier2Proposal}
            />
          ))}
        </div>
      )}

      <ExternalLlmConfirmModal
        isOpen={pendingGeminiQuestion !== null}
        scopeLabel={scopeLabel}
        questionPreview={pendingGeminiQuestion ?? ''}
        onCancel={() => setPendingGeminiQuestion(null)}
        onConfirm={handleConfirmGemini}
      />
    </div>
  );
};
