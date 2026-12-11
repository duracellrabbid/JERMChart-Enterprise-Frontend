/**
 * Persistent Security Context Header for KnowledgeHarness.
 * Displays locked or selectable single-Trust scope pill, live Data-Egress pill,
 * and explicit retrieval filters (Include Superseded Deeds, Document Family).
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

import React, { useState } from 'react';
import { Lock, ShieldAlert, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import type { TrustSummary } from '../../types/docstore';
import type { KnowledgeScope, SynthesisProvider } from '../../types/knowledge';
import { DOCUMENT_FAMILY_OPTIONS } from '../../utils/documentFamilies';

export interface ScopeSecurityHeaderProps {
  surface?: 'standalone' | 'chart-pane';
  trusts: TrustSummary[];
  activeScope: KnowledgeScope;
  lockedTrustId?: string;
  egressMode: string;
  activeMode?: 'search' | 'qa';
  providerPreference?: SynthesisProvider;
  includeSuperseded: boolean;
  documentFamily: string | null;
  onChangeScope?: (scopeKey: string) => void;
  onToggleIncludeSuperseded: (val: boolean) => void;
  onChangeDocumentFamily: (family: string | null) => void;
}

function resolveEgressPill(
  egressMode: string,
  activeMode?: 'search' | 'qa',
  providerPreference?: SynthesisProvider
): { isLocal: boolean; label: string } {
  if (egressMode === 'external_llm_gemini') {
    return { isLocal: false, label: 'External LLM Active (Gemini)' };
  }
  if (activeMode === 'qa' && providerPreference === 'gemini') {
    return { isLocal: false, label: 'External LLM Armed (Gemini)' };
  }
  return { isLocal: true, label: 'Zero-Egress Local' };
}

const ScopeSelect: React.FC<{
  trusts: TrustSummary[];
  currentScopeKey: string;
  onChangeScope: (scopeKey: string) => void;
}> = ({ trusts, currentScopeKey, onChangeScope }) => (
  <label className="flex items-center gap-1.5 text-text-muted">
    <span className="text-[11px] font-medium">Scope:</span>
    <select
      aria-label="Research Scope"
      value={currentScopeKey}
      onChange={(e) => onChangeScope(e.target.value)}
      className="text-xs px-2 py-1 bg-surface-bg border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary focus:border-accent-primary"
    >
      <option value="ORG_REFERENCE">Org Reference Only</option>
      {trusts.map((trust) => (
        <option key={trust.id} value={trust.id}>
          {trust.name}
        </option>
      ))}
    </select>
  </label>
);

const FilterControls: React.FC<{
  includeSuperseded: boolean;
  documentFamily: string | null;
  stacked?: boolean;
  onToggleIncludeSuperseded: (val: boolean) => void;
  onChangeDocumentFamily: (family: string | null) => void;
}> = ({
  includeSuperseded,
  documentFamily,
  stacked = false,
  onToggleIncludeSuperseded,
  onChangeDocumentFamily,
}) => (
  <div className={stacked ? 'flex flex-col gap-2.5' : 'flex flex-wrap items-center gap-3'}>
    <label className="flex items-center gap-1.5 text-text-muted">
      <span className="text-[11px] font-medium shrink-0">Family:</span>
      <select
        aria-label="Document Family"
        value={documentFamily || ''}
        onChange={(e) => onChangeDocumentFamily(e.target.value || null)}
        className="w-full text-xs px-2 py-1 bg-surface-bg border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary focus:border-accent-primary"
      >
        <option value="">All Document Families</option>
        {DOCUMENT_FAMILY_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>

    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-text-muted cursor-pointer select-none">
      <input
        type="checkbox"
        checked={includeSuperseded}
        onChange={(e) => onToggleIncludeSuperseded(e.target.checked)}
        className="rounded-sm border-border-strong text-accent-primary focus:ring-accent-primary"
      />
      <span>Include Superseded Deeds</span>
    </label>
  </div>
);

const FiltersPopover: React.FC<{
  isOpen: boolean;
  activeCount: number;
  includeSuperseded: boolean;
  documentFamily: string | null;
  onToggleOpen: () => void;
  onToggleIncludeSuperseded: (val: boolean) => void;
  onChangeDocumentFamily: (family: string | null) => void;
}> = ({
  isOpen,
  activeCount,
  includeSuperseded,
  documentFamily,
  onToggleOpen,
  onToggleIncludeSuperseded,
  onChangeDocumentFamily,
}) => (
  <div className="relative ml-auto">
    <button
      type="button"
      aria-expanded={isOpen}
      onClick={onToggleOpen}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-sm border border-border-subtle bg-surface-card hover:bg-surface-hover text-text-primary transition cursor-pointer"
    >
      <SlidersHorizontal className="w-3 h-3 text-text-muted" />
      <span>Filters</span>
      {activeCount > 0 && (
        <span
          data-testid="active-filters-badge"
          className="px-1.5 py-0.5 text-[10px] leading-none font-tabular font-semibold rounded-sm bg-accent-primary text-accent-primary-fg"
        >
          {activeCount}
        </span>
      )}
    </button>

    {isOpen && (
      <div
        data-testid="scope-filters-popover"
        className="absolute right-0 top-full mt-1.5 z-20 w-72 bg-surface-panel border border-border-strong rounded-sm shadow-lg p-3"
      >
        <FilterControls
          stacked={true}
          includeSuperseded={includeSuperseded}
          documentFamily={documentFamily}
          onToggleIncludeSuperseded={onToggleIncludeSuperseded}
          onChangeDocumentFamily={onChangeDocumentFamily}
        />
      </div>
    )}
  </div>
);

export const ScopeSecurityHeader: React.FC<ScopeSecurityHeaderProps> = ({
  surface = 'standalone',
  trusts,
  activeScope,
  lockedTrustId,
  egressMode,
  activeMode,
  providerPreference,
  includeSuperseded,
  documentFamily,
  onChangeScope,
  onToggleIncludeSuperseded,
  onChangeDocumentFamily,
}) => {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const isLocked = Boolean(lockedTrustId);
  const egressPill = resolveEgressPill(egressMode, activeMode, providerPreference);
  const scopeLabel =
    activeScope.kind === 'TRUST'
      ? `Trust: ${activeScope.trustName} + Org Reference`
      : 'Org Reference Only';
  const currentScopeKey = activeScope.kind === 'TRUST' ? activeScope.trustId : 'ORG_REFERENCE';
  const activeFilterCount = (documentFamily ? 1 : 0) + (includeSuperseded ? 1 : 0);

  return (
    <div className="bg-surface-panel border-b border-border-subtle px-4 py-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          title={isLocked ? "Locked to Active Chart's Trust" : undefined}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-sm border border-border-strong bg-surface-card text-text-primary"
        >
          {isLocked && <Lock className="w-3 h-3 text-accent-primary shrink-0" />}
          <span>{scopeLabel}</span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-sm border ${
            egressPill.isLocal
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50'
              : 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/50'
          }`}
        >
          {egressPill.isLocal ? (
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{egressPill.label}</span>
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        {!isLocked && onChangeScope && (
          <ScopeSelect
            trusts={trusts}
            currentScopeKey={currentScopeKey}
            onChangeScope={onChangeScope}
          />
        )}

        {surface === 'chart-pane' ? (
          <FiltersPopover
            isOpen={filtersOpen}
            activeCount={activeFilterCount}
            includeSuperseded={includeSuperseded}
            documentFamily={documentFamily}
            onToggleOpen={() => setFiltersOpen((prev) => !prev)}
            onToggleIncludeSuperseded={onToggleIncludeSuperseded}
            onChangeDocumentFamily={onChangeDocumentFamily}
          />
        ) : (
          <FilterControls
            includeSuperseded={includeSuperseded}
            documentFamily={documentFamily}
            onToggleIncludeSuperseded={onToggleIncludeSuperseded}
            onChangeDocumentFamily={onChangeDocumentFamily}
          />
        )}
      </div>
    </div>
  );
};
