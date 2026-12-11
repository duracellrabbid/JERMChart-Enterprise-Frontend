/**
 * Shared KnowledgeHarness Core mounted across both standalone KnowledgeResearchPage
 * and ChartKnowledgePane dock. Enforces strict single-Trust scope isolation,
 * plain-text rendering, and READ_ONLY awareness.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Maximize2, MessageSquareText, Search, Shield, X } from 'lucide-react';
import { useFeatureFlagsStore } from '../../store/useFeatureFlagsStore';
import { selectActiveSession, useKnowledgeStore } from '../../store/useKnowledgeStore';
import type { TrustSummary } from '../../types/docstore';
import type { CitationProvenance, KnowledgeScope, RetrievalHit } from '../../types/knowledge';
import { FeatureGate } from '../common/FeatureGate';
import { AgentThreadPanel } from './AgentThreadPanel';
import { RetrievalResultList } from './RetrievalResultList';
import { ScopeSecurityHeader } from './ScopeSecurityHeader';

export interface KnowledgeHarnessProps {
  surface: 'standalone' | 'chart-pane';
  trusts: TrustSummary[];
  lockedTrustId?: string;
  lockedTrustName?: string;
  chartPermission?: 'READ_ONLY' | 'READ_WRITE';
  onInspectCitation: (hit: RetrievalHit) => void;
  onExpandToStandalone?: () => void;
}

function resolveScope(
  activeScopeKey: string,
  trusts: TrustSummary[],
  lockedTrustId?: string,
  lockedTrustName?: string
): KnowledgeScope {
  if (lockedTrustId) {
    const matched = trusts.find((t) => t.id === lockedTrustId);
    return {
      kind: 'TRUST',
      trustId: lockedTrustId,
      trustName: matched?.name || lockedTrustName || 'Active Trust',
    };
  }

  if (activeScopeKey !== 'ORG_REFERENCE') {
    const matched = trusts.find((t) => t.id === activeScopeKey);
    if (matched) {
      return {
        kind: 'TRUST',
        trustId: matched.id,
        trustName: matched.name,
      };
    }
  }

  return { kind: 'ORG_REFERENCE' };
}

const ChartPaneHeader: React.FC<{
  chartPermission?: 'READ_ONLY' | 'READ_WRITE';
  onExpandToStandalone?: () => void;
}> = ({ chartPermission, onExpandToStandalone }) => (
  <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-surface-panel border-b border-border-subtle">
    <div className="flex items-center gap-2">
      <h2 className="font-chancery text-xs font-bold text-text-primary">Knowledge Dossier</h2>
      {chartPermission === 'READ_ONLY' && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-sm bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/50">
          <Shield className="w-3 h-3" />
          <span>Read-Only</span>
        </span>
      )}
    </div>
    {onExpandToStandalone && (
      <button
        type="button"
        onClick={onExpandToStandalone}
        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-sm border border-border-subtle bg-surface-card hover:bg-surface-hover text-accent-link transition cursor-pointer"
      >
        <Maximize2 className="w-3 h-3" />
        <span>Open in Full Research</span>
      </button>
    )}
  </div>
);

function tabClassName(active: boolean): string {
  const base =
    'inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-sm border transition cursor-pointer';
  return active
    ? `${base} border-accent-primary bg-surface-card text-text-primary`
    : `${base} border-border-subtle bg-transparent text-text-muted hover:text-text-primary hover:bg-surface-hover`;
}

const KnowledgeModeTabs: React.FC<{
  activeMode: 'search' | 'qa';
  onChangeMode: (mode: 'search' | 'qa') => void;
}> = ({ activeMode, onChangeMode }) => (
  <div
    role="tablist"
    aria-label="Knowledge mode"
    className="flex items-center gap-1.5 px-4 py-2 bg-surface-panel border-b border-border-subtle"
  >
    <button
      type="button"
      role="tab"
      aria-selected={activeMode === 'search'}
      onClick={() => onChangeMode('search')}
      className={tabClassName(activeMode === 'search')}
    >
      <Search className="w-3 h-3" />
      <span>Search</span>
    </button>

    <FeatureGate feature="kb_chat">
      <button
        type="button"
        role="tab"
        aria-selected={activeMode === 'qa'}
        onClick={() => onChangeMode('qa')}
        className={tabClassName(activeMode === 'qa')}
      >
        <MessageSquareText className="w-3 h-3" />
        <span>Grounded Q&amp;A</span>
      </button>
    </FeatureGate>
  </div>
);

const KnowledgeErrorBanner: React.FC<{
  error: string;
  onDismiss: () => void;
}> = ({ error, onDismiss }) => (
  <div
    role="alert"
    className="flex items-center justify-between gap-2 px-3 py-2 text-xs rounded-sm border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300"
  >
    <div className="flex items-center gap-2 min-w-0">
      <AlertCircle className="w-4 h-4 shrink-0" />
      <span className="truncate">{error}</span>
    </div>
    <button
      type="button"
      onClick={onDismiss}
      aria-label="Dismiss knowledge error"
      className="text-rose-700 hover:text-rose-900 dark:text-rose-300 dark:hover:text-white cursor-pointer shrink-0"
    >
      <X className="w-3.5 h-3.5" />
    </button>
  </div>
);

export const KnowledgeHarness: React.FC<KnowledgeHarnessProps> = ({
  surface,
  trusts,
  lockedTrustId,
  lockedTrustName,
  chartPermission,
  onInspectCitation,
  onExpandToStandalone,
}) => {
  const activeScopeKey = useKnowledgeStore((state) => state.activeScopeKey);
  const session = useKnowledgeStore(selectActiveSession);
  const kbChatEnabled = useFeatureFlagsStore((state) => Boolean(state.flags.kb_chat));
  const setScope = useKnowledgeStore((state) => state.setScope);
  const setIncludeSuperseded = useKnowledgeStore((state) => state.setIncludeSuperseded);
  const setDocumentFamily = useKnowledgeStore((state) => state.setDocumentFamily);
  const setProviderPreference = useKnowledgeStore((state) => state.setProviderPreference);
  const search = useKnowledgeStore((state) => state.search);
  const ask = useKnowledgeStore((state) => state.ask);
  const resolveTier2Proposal = useKnowledgeStore((state) => state.resolveTier2Proposal);
  const selectCitation = useKnowledgeStore((state) => state.selectCitation);
  const clearError = useKnowledgeStore((state) => state.clearError);

  const [queryInput, setQueryInput] = useState(session.query);
  const [mode, setMode] = useState<'search' | 'qa'>('search');
  const activeMode = kbChatEnabled ? mode : 'search';

  useEffect(() => {
    if (lockedTrustId) {
      setScope(lockedTrustId, true);
    } else {
      setScope(activeScopeKey, false);
    }
  }, [lockedTrustId, activeScopeKey, setScope]);

  useEffect(() => {
    setQueryInput(session.query);
  }, [activeScopeKey, session.query]);

  const activeScope = useMemo(
    () => resolveScope(activeScopeKey, trusts, lockedTrustId, lockedTrustName),
    [activeScopeKey, trusts, lockedTrustId, lockedTrustName]
  );

  const qaScopeLabel =
    activeScope.kind === 'TRUST'
      ? `Trust: ${activeScope.trustName}`
      : 'Org Reference Library';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void search(queryInput, activeScope);
  };

  const handleScopeChange = (nextScopeKey: string) => {
    setQueryInput('');
    setScope(nextScopeKey, false);
  };

  const handleInspect = (hit: RetrievalHit) => {
    selectCitation({
      chunkId: hit.chunk_id,
      docId: hit.provenance.doc_id,
      docTitle: hit.provenance.doc_title,
      corpusType: hit.provenance.corpus_type,
      trustId: activeScope.kind === 'TRUST' ? activeScope.trustId : null,
      page: hit.provenance.page_start,
      bbox: hit.provenance.bbox,
      clauseRef: hit.provenance.clause_ref,
      isSuperseded: hit.provenance.is_superseded,
    });
    onInspectCitation(hit);
  };

  const handleInspectProvenance = (citation: CitationProvenance) => {
    const matchedClaim = session.turns
      .flatMap((turn) => turn.claims)
      .find((claim) => claim.doc_id === citation.doc_id && claim.page_start === citation.page_start);
    handleInspect({
      chunk_id: matchedClaim?.chunk_id ?? `citation:${citation.doc_id}:${citation.page_start}`,
      relevance_score: 1,
      provenance: citation,
    });
  };

  return (
    <div className="h-full flex flex-col bg-surface-bg overflow-hidden">
      {surface === 'chart-pane' && (
        <ChartPaneHeader
          chartPermission={chartPermission}
          onExpandToStandalone={onExpandToStandalone}
        />
      )}

      <ScopeSecurityHeader
        trusts={trusts}
        activeScope={activeScope}
        lockedTrustId={lockedTrustId}
        egressMode={session.egressMode}
        activeMode={activeMode}
        providerPreference={session.providerPreference}
        includeSuperseded={session.includeSuperseded}
        documentFamily={session.documentFamily}
        onChangeScope={lockedTrustId ? undefined : handleScopeChange}
        onToggleIncludeSuperseded={setIncludeSuperseded}
        onChangeDocumentFamily={setDocumentFamily}
      />

      <KnowledgeModeTabs activeMode={activeMode} onChangeMode={setMode} />

      {activeMode === 'search' && (
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 px-4 py-3 bg-surface-panel border-b border-border-subtle"
        >
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Search trust deeds, clauses, or fiduciary guidance..."
            aria-label="Knowledge search query"
            className="flex-1 min-w-0 text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary placeholder:text-text-dim focus:outline-none focus:ring-1 focus:ring-accent-primary focus:border-accent-primary"
          />
          <button
            type="submit"
            disabled={session.isSearching}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-sm bg-accent-primary hover:bg-accent-primary-hover text-accent-primary-fg border border-accent-primary disabled:opacity-50 transition cursor-pointer shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search</span>
          </button>
        </form>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {session.error && <KnowledgeErrorBanner error={session.error} onDismiss={clearError} />}

        {activeMode === 'search' ? (
          <RetrievalResultList
            hits={session.hits}
            activeCitationChunkId={session.activeCitation?.chunkId ?? null}
            hasSearched={session.hasSearched}
            isSearching={session.isSearching}
            onInspectCitation={handleInspect}
          />
        ) : (
          <AgentThreadPanel
            turns={session.turns}
            isAsking={session.isAsking}
            providerPreference={session.providerPreference}
            scopeLabel={qaScopeLabel}
            chartPermission={chartPermission}
            onAsk={(question, provider) => void ask(question, activeScope, provider)}
            onChangeProvider={setProviderPreference}
            onInspectCitation={handleInspectProvenance}
            onResolveTier2Proposal={resolveTier2Proposal}
          />
        )}
      </div>
    </div>
  );
};
