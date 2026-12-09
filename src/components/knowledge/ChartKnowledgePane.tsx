/**
 * Shell 2: Collapsible 420px Right-Hand Structured Chancery Dossier inside EnterpriseChartWorkspace.
 * Hard-locks KnowledgeHarness to active chart's trust_id and opens SandboxedDocumentViewer
 * in an accessible slide-over drawer when a citation is clicked.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

import React, { useEffect, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { useDocStore } from '../../store/useDocStore';
import type { DocstoreDocument } from '../../types/docstore';
import type { ChartPermission } from '../../types/enterprise';
import type { RetrievalHit, ViewerHighlightCitation } from '../../types/knowledge';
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

  const [selectedDoc, setSelectedDoc] = useState<DocstoreDocument | null>(null);
  const [viewerDocs, setViewerDocs] = useState<DocstoreDocument[]>([]);
  const [contentUrl, setContentUrl] = useState<string | null>(null);
  const [highlightCitation, setHighlightCitation] = useState<ViewerHighlightCitation | null>(null);

  useEffect(() => {
    setSelectedDoc(null);
    setContentUrl(null);
    setHighlightCitation(null);
  }, [trustId]);

  if (!isOpen) {
    return null;
  }

  const handleInspectCitation = async (hit: RetrievalHit) => {
    const resolved = await resolveCitationForViewer(
      hitToCitationTarget(hit, trustId),
      trustDocuments,
      referenceDocuments
    );
    setSelectedDoc(resolved.document);
    setViewerDocs(resolved.documentsPool);
    setContentUrl(resolved.contentUrl);
    setHighlightCitation(resolved.highlight);
  };

  const handleCloseDrawer = () => {
    setSelectedDoc(null);
    setContentUrl(null);
    setHighlightCitation(null);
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
      <div className="flex items-center justify-between px-4 py-2 bg-surface-card border-b border-border-subtle">
        <span className="font-chancery text-xs font-semibold text-text-primary">
          Chart Knowledge
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close knowledge pane"
          className="p-1 rounded-sm text-text-muted hover:text-text-primary hover:bg-surface-hover transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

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
          <button
            type="button"
            onClick={onExpandToStandalone}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm border border-border-subtle bg-surface-card hover:bg-surface-hover text-accent-link transition cursor-pointer"
          >
            <span>Open in Full Research</span>
          </button>
        </div>
      )}

      {selectedDoc && contentUrl && (
        <div
          role="region"
          aria-label="Citation Document Preview"
          data-testid="chart-citation-drawer"
          className="absolute inset-0 z-20 bg-surface-panel flex flex-col overflow-hidden"
        >
          <SandboxedDocumentViewer
            inline={true}
            document={selectedDoc}
            documents={viewerDocs}
            contentUrl={contentUrl}
            highlightCitation={highlightCitation}
            onClose={handleCloseDrawer}
            onSelectDocument={handleSelectDocument}
          />
        </div>
      )}
    </aside>
  );
};
