/**
 * Persistent Security Context Header for KnowledgeHarness.
 * Displays locked or selectable single-Trust scope pill, live Data-Egress pill,
 * and explicit retrieval filters (Include Superseded Deeds, Document Family).
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

import React from 'react';
import { Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { TrustSummary } from '../../types/docstore';
import type { KnowledgeScope, SynthesisProvider } from '../../types/knowledge';
import { DOCUMENT_FAMILY_OPTIONS } from '../../utils/documentFamilies';

export interface ScopeSecurityHeaderProps {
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

export const ScopeSecurityHeader: React.FC<ScopeSecurityHeaderProps> = ({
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
  const isLocked = Boolean(lockedTrustId);
  const egressPill = resolveEgressPill(egressMode, activeMode, providerPreference);
  const scopeLabel =
    activeScope.kind === 'TRUST'
      ? `Trust: ${activeScope.trustName} + Org Reference`
      : 'Org Reference Only';
  const currentScopeKey = activeScope.kind === 'TRUST' ? activeScope.trustId : 'ORG_REFERENCE';

  return (
    <div className="bg-surface-panel border-b border-border-subtle px-4 py-3 space-y-2.5">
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

      <div className="flex flex-wrap items-center gap-3 text-xs">
        {!isLocked && onChangeScope && (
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
        )}

        <label className="flex items-center gap-1.5 text-text-muted">
          <span className="text-[11px] font-medium">Family:</span>
          <select
            aria-label="Document Family"
            value={documentFamily || ''}
            onChange={(e) => onChangeDocumentFamily(e.target.value || null)}
            className="text-xs px-2 py-1 bg-surface-bg border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary focus:border-accent-primary"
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
    </div>
  );
};
