/**
 * Shell 2: Collapsible 420px Right-Hand Structured Chancery Dossier inside EnterpriseChartWorkspace.
 * Hard-locks KnowledgeHarness to active chart's trust_id and opens SandboxedDocumentViewer
 * in an accessible wide split-capable modal with Esc dismissal and provenance context rail.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Lock, Maximize2, Shield, X } from 'lucide-react';
import { useDocStore } from '../../store/useDocStore';
import type { DocstoreDocument } from '../../types/docstore';
import type { ChartPermission } from '../../types/enterprise';
import type { RetrievalHit, ViewerHighlightCitation } from '../../types/knowledge';
import { useAccessibleModal } from '../common/useAccessibleModal';
import { SandboxedDocumentViewer } from '../docstore/SandboxedDocumentViewer';
import { KnowledgeHarness } from './KnowledgeHarness';
import {
  buildContentUrlForDocument,
  hitToCitationTarget,
  resolveCitationForViewer,
} from './citationDocumentResolver';

export interface ChartKnowledgePaneProps {
  isOpen: boolean;
  trustId?: string | null;
  trustName?: string;
  permission: ChartPermission;
  onClose: () => void;
  onExpandToStandalone: () => void;
}

interface ChartDockHeaderProps {
  title: string;
  permission: ChartPermission;
  onExpandToStandalone: () => void;
  onClose: () => void;
}

const ChartDockHeader: React.FC<ChartDockHeaderProps> = ({
  title,
  permission,
  onExpandToStandalone,
  onClose,
}) => (
  <div className="flex items-center justify-between gap-2 px-3 py-2 bg-surface-panel border-b border-border-subtle">
    <div className="flex items-center gap-1.5 min-w-0">
      <h2 className="font-chancery text-xs font-bold text-text-primary truncate">{title}</h2>
      {permission === 'READ_ONLY' && (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold rounded-sm bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/50 shrink-0">
          <Shield className="w-3 h-3" />
          <span>Read-Only</span>
        </span>
      )}
    </div>

    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={onExpandToStandalone}
        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-sm border border-border-subtle bg-surface-card hover:bg-surface-hover text-accent-link transition cursor-pointer"
      >
        <Maximize2 className="w-3 h-3" />
        <span>Open in Full Research</span>
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close knowledge pane"
        className="p-1 rounded-sm text-text-muted hover:text-text-primary hover:bg-surface-hover transition cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  </div>
);

interface CitationPreviewModalProps {
  hit: RetrievalHit | null;
  document: DocstoreDocument | null;
  documents: DocstoreDocument[];
  contentUrl: string | null;
  highlightCitation: ViewerHighlightCitation | null;
  onClose: () => void;
  onSelectDocument: (doc: DocstoreDocument) => void;
}

const CitationPreviewModal: React.FC<CitationPreviewModalProps> = ({
  hit,
  document: doc,
  documents,
  contentUrl,
  highlightCitation,
  onClose,
  onSelectDocument,
}) => {
  const isOpen = Boolean(doc && contentUrl && hit);
  const { modalRef } = useAccessibleModal({ isOpen, onClose });

  if (!doc || !contentUrl || !hit) {
    return null;
  }

  const { provenance } = hit;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label="Citation Document Preview"
        data-testid="chart-citation-modal"
        className="w-full max-w-5xl h-[85vh] bg-surface-panel border border-border-subtle rounded-sm shadow-2xl flex overflow-hidden"
      >
        <aside
          data-testid="citation-provenance-rail"
          className="w-72 shrink-0 border-r border-border-subtle bg-surface-card p-4 flex flex-col gap-3 overflow-y-auto"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-border-subtle">
            <span className="font-chancery text-xs font-bold text-text-primary">
              Cited Provenance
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

          <div className="space-y-1">
            <h3 className="font-chancery text-xs font-semibold text-text-primary leading-snug">
              {provenance.doc_title}
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-muted font-tabular">
              {provenance.clause_ref && (
                <span className="font-medium text-text-primary">{provenance.clause_ref}</span>
              )}
              <span>p.{provenance.page_start}</span>
            </div>
          </div>

          <div className="rounded-sm border border-border-subtle bg-surface-panel p-3">
            <p className="text-xs leading-relaxed text-text-primary whitespace-pre-wrap">
              {provenance.verbatim_quote}
            </p>
          </div>
        </aside>

        <div className="flex-1 min-w-0 h-full overflow-hidden">
          <SandboxedDocumentViewer
            inline={true}
            document={doc}
            documents={documents}
            contentUrl={contentUrl}
            highlightCitation={highlightCitation}
            onClose={onClose}
            onSelectDocument={onSelectDocument}
          />
        </div>
      </div>
    </div>
  );
};

export const ChartKnowledgePane: React.FC<ChartKnowledgePaneProps> = ({
  isOpen,
  trustId,
  trustName,
  permission,
  onClose,
  onExpandToStandalone,
}) => {
  const trusts = useDocStore((state) => state.trusts);
  const trustDocuments = useDocStore((state) => state.trustDocuments);
  const referenceDocuments = useDocStore((state) => state.referenceDocuments);

  const [activeCitationHit, setActiveCitationHit] = useState<RetrievalHit | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<DocstoreDocument | null>(null);
  const [viewerDocs, setViewerDocs] = useState<DocstoreDocument[]>([]);
  const [contentUrl, setContentUrl] = useState<string | null>(null);
  const [highlightCitation, setHighlightCitation] = useState<ViewerHighlightCitation | null>(null);

  const handleCloseModal = useCallback(() => {
    setActiveCitationHit(null);
    setSelectedDoc(null);
    setContentUrl(null);
    setHighlightCitation(null);
  }, []);

  useEffect(() => {
    handleCloseModal();
  }, [trustId, handleCloseModal]);

  if (!isOpen) {
    return null;
  }

  const resolvedTrustName =
    trustName || trusts.find((t) => t.id === trustId)?.name || null;
  const headerTitle =
    trustId && resolvedTrustName ? `Knowledge · ${resolvedTrustName}` : 'Knowledge Dossier';

  const handleInspectCitation = async (hit: RetrievalHit) => {
    const resolved = await resolveCitationForViewer(
      hitToCitationTarget(hit, trustId),
      trustDocuments,
      referenceDocuments
    );
    setActiveCitationHit(hit);
    setSelectedDoc(resolved.document);
    setViewerDocs(resolved.documentsPool);
    setContentUrl(resolved.contentUrl);
    setHighlightCitation(resolved.highlight);
  };

  const handleSelectDocument = (doc: DocstoreDocument) => {
    setSelectedDoc(doc);
    setContentUrl(buildContentUrlForDocument(doc));
    setHighlightCitation(null);
  };

  return (
    <aside
      aria-label="Chart Knowledge Pane"
      data-testid="chart-knowledge-pane"
      className="w-[420px] shrink-0 h-full bg-surface-panel border-l border-border-strong flex flex-col relative overflow-hidden"
    >
      <ChartDockHeader
        title={headerTitle}
        permission={permission}
        onExpandToStandalone={onExpandToStandalone}
        onClose={onClose}
      />

      {trustId ? (
        <div className="flex-1 min-h-0 overflow-hidden">
          <KnowledgeHarness
            surface="chart-pane"
            trusts={trusts}
            lockedTrustId={trustId}
            lockedTrustName={trustName}
            chartPermission={permission}
            onInspectCitation={(hit) => void handleInspectCitation(hit)}
            onExpandToStandalone={onExpandToStandalone}
          />
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-text-muted gap-3">
          <Lock className="w-6 h-6 text-accent-primary" />
          <p className="font-chancery font-semibold text-text-primary">Trust Scope Required</p>
          <p>
            This chart is not linked to a Trust Vault yet. Link a Trust to enable scoped document
            retrieval.
          </p>
        </div>
      )}

      <CitationPreviewModal
        hit={activeCitationHit}
        document={selectedDoc}
        documents={viewerDocs}
        contentUrl={contentUrl}
        highlightCitation={highlightCitation}
        onClose={handleCloseModal}
        onSelectDocument={handleSelectDocument}
      />
    </aside>
  );
};
