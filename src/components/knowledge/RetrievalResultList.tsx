/**
 * Structured Chancery Retrieval Result List.
 * Renders ranked hits with Trust Vault vs Org Reference provenance badges,
 * ACTIVE vs SUPERSEDED lifecycle pills, plain-text XSS-safe quotes,
 * 2px Sovereign Gold active rail, and Sky Jump to p.X citation triggers.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

import React from 'react';
import { BookOpenCheck, ExternalLink, Loader2, Search } from 'lucide-react';
import type { RetrievalHit } from '../../types/knowledge';

export interface RetrievalResultListProps {
  hits: RetrievalHit[];
  activeCitationChunkId: string | null;
  hasSearched: boolean;
  isSearching: boolean;
  onInspectCitation: (hit: RetrievalHit) => void;
}

interface RetrievalHitCardProps {
  hit: RetrievalHit;
  isActive: boolean;
  onInspectCitation: (hit: RetrievalHit) => void;
}

const RetrievalHitCard: React.FC<RetrievalHitCardProps> = ({
  hit,
  isActive,
  onInspectCitation,
}) => {
  const { provenance } = hit;
  const isTrustVault = provenance.corpus_type === 'CLIENT_TRUST';
  const activeRailClass = isActive ? 'border-l-2 border-l-accent-primary' : '';

  return (
    <article
      data-testid={`retrieval-hit-${hit.chunk_id}`}
      className={`bg-surface-card border border-border-subtle rounded-sm p-3.5 space-y-2 transition ${activeRailClass}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-chancery text-xs font-semibold text-text-primary leading-snug">
          {provenance.doc_title}
        </h3>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`px-2 py-0.5 text-[11px] font-semibold rounded-sm border ${
              isTrustVault
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50'
                : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700'
            }`}
          >
            {isTrustVault ? 'Trust Vault' : 'Org Reference'}
          </span>
          <span
            className={`px-2 py-0.5 text-[11px] font-semibold rounded-sm border ${
              provenance.is_superseded
                ? 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/50'
                : 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50'
            }`}
          >
            {provenance.is_superseded ? 'SUPERSEDED' : 'ACTIVE'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-muted font-tabular">
        <span className="px-1.5 py-0.5 rounded-sm bg-surface-panel border border-border-subtle">
          {hit.relevance_score.toFixed(2)}
        </span>
        {provenance.clause_ref && (
          <span className="font-medium text-text-primary">{provenance.clause_ref}</span>
        )}
        <span>p.{provenance.page_start}</span>
      </div>

      <p className="text-xs leading-relaxed text-text-primary whitespace-pre-wrap">
        {provenance.verbatim_quote}
      </p>

      <div className="flex items-center justify-end pt-1 border-t border-border-subtle">
        <button
          type="button"
          onClick={() => onInspectCitation(hit)}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold font-tabular rounded-sm border border-sky-300 dark:border-sky-700/60 bg-sky-50/70 dark:bg-sky-950/30 text-accent-link hover:bg-sky-100 dark:hover:bg-sky-900/40 transition cursor-pointer"
        >
          <ExternalLink className="w-3 h-3" />
          <span>Jump to p.{provenance.page_start}</span>
        </button>
      </div>
    </article>
  );
};

export const RetrievalResultList: React.FC<RetrievalResultListProps> = ({
  hits,
  activeCitationChunkId,
  hasSearched,
  isSearching,
  onInspectCitation,
}) => {
  if (isSearching) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-xs text-text-muted gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-accent-primary" />
        <span>Searching encrypted corpus...</span>
      </div>
    );
  }

  if (hits.length === 0 && hasSearched) {
    return (
      <div className="p-4 rounded-sm border border-rose-300 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200 space-y-1">
        <div className="font-semibold">Insufficient Evidence</div>
        <p className="text-text-muted">
          No matching clauses found in the active scope. Try broadening your terms or enabling
          superseded deeds.
        </p>
      </div>
    );
  }

  if (hits.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-text-muted gap-2 border border-dashed border-border-subtle rounded-sm bg-surface-panel/40 px-4">
        <BookOpenCheck className="w-6 h-6 text-text-dim" />
        <p>Enter a legal or fiduciary query to search the active corpus.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3" aria-label="Retrieval results">
      <div className="flex items-center justify-between text-[11px] text-text-muted font-tabular px-0.5">
        <span className="inline-flex items-center gap-1">
          <Search className="w-3 h-3" />
          <span>{hits.length} grounded chunks</span>
        </span>
      </div>
      {hits.map((hit) => (
        <RetrievalHitCard
          key={hit.chunk_id}
          hit={hit}
          isActive={hit.chunk_id === activeCitationChunkId}
          onInspectCitation={onInspectCitation}
        />
      ))}
    </div>
  );
};
