/**
 * Shell 1: Standalone Knowledge Research Page (55% KnowledgeHarness + 45% inline SandboxedDocumentViewer).
 * Supports single-Trust scope selection, instant PDF citation jump, and Legal Highlighter Gold bbox.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

import React, { useCallback, useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { useDocStore } from '../../store/useDocStore';
import { selectActiveSession, useKnowledgeStore } from '../../store/useKnowledgeStore';
import type { DocstoreDocument } from '../../types/docstore';
import type { CitationTarget, RetrievalHit, ViewerHighlightCitation } from '../../types/knowledge';
import { SandboxedDocumentViewer } from '../docstore/SandboxedDocumentViewer';
import { KnowledgeHarness } from './KnowledgeHarness';
import {
  buildContentUrlForDocument,
  hitToCitationTarget,
  resolveCitationForViewer,
} from './citationDocumentResolver';

export const KnowledgeResearchPage: React.FC = () => {
  const trusts = useDocStore((state) => state.trusts);
  const trustDocuments = useDocStore((state) => state.trustDocuments);
  const referenceDocuments = useDocStore((state) => state.referenceDocuments);
  const loadTrusts = useDocStore((state) => state.loadTrusts);

  const activeScopeKey = useKnowledgeStore((state) => state.activeScopeKey);
  const activeSession = useKnowledgeStore(selectActiveSession);
  const selectCitation = useKnowledgeStore((state) => state.selectCitation);

  const [selectedDoc, setSelectedDoc] = useState<DocstoreDocument | null>(null);
  const [viewerDocs, setViewerDocs] = useState<DocstoreDocument[]>([]);
  const [contentUrl, setContentUrl] = useState<string | null>(null);
  const [highlightCitation, setHighlightCitation] = useState<ViewerHighlightCitation | null>(null);

  useEffect(() => {
    if (trusts.length === 0) {
      void loadTrusts();
    }
  }, [trusts.length, loadTrusts]);

  const openCitation = useCallback(
    async (citation: CitationTarget) => {
      const resolved = await resolveCitationForViewer(
        citation,
        trustDocuments,
        referenceDocuments
      );
      setSelectedDoc(resolved.document);
      setViewerDocs(resolved.documentsPool);
      setContentUrl(resolved.contentUrl);
      setHighlightCitation(resolved.highlight);
    },
    [trustDocuments, referenceDocuments]
  );

  // Restore highlighted citation if navigated from ChartKnowledgePane or switching back to a scope
  useEffect(() => {
    if (activeSession.activeCitation) {
      void openCitation(activeSession.activeCitation);
      return;
    }
    setSelectedDoc((prev) => {
      if (!prev) {
        return null;
      }
      if (prev.corpus_type === 'CLIENT_TRUST' && prev.trust_id !== activeScopeKey) {
        return null;
      }
      return prev;
    });
  }, [activeScopeKey, activeSession.activeCitation, openCitation]);

  const handleInspectCitation = (hit: RetrievalHit) => {
    const trustId = activeScopeKey === 'ORG_REFERENCE' ? null : activeScopeKey;
    void openCitation(hitToCitationTarget(hit, trustId));
  };

  const handleCloseViewer = () => {
    setSelectedDoc(null);
    setContentUrl(null);
    setHighlightCitation(null);
    selectCitation(null);
  };

  const handleSelectDocument = (doc: DocstoreDocument) => {
    setSelectedDoc(doc);
    setContentUrl(buildContentUrlForDocument(doc));
    setHighlightCitation(null);
  };

  return (
    <div
      data-testid="knowledge-research-page"
      className="h-[calc(100vh-10rem)] min-h-[540px] flex flex-col lg:flex-row border border-border-subtle rounded-sm bg-surface-panel overflow-hidden"
    >
      <section
        aria-label="Knowledge Retrieval Pane"
        className="w-full lg:w-[55%] h-full min-w-0 overflow-hidden"
      >
        <KnowledgeHarness
          surface="standalone"
          trusts={trusts}
          onInspectCitation={handleInspectCitation}
        />
      </section>

      <section
        aria-label="Source Provenance Viewer"
        className="w-full lg:w-[45%] h-full min-w-0 border-t lg:border-t-0 lg:border-l border-border-strong bg-surface-bg overflow-hidden flex flex-col"
      >
        {selectedDoc && contentUrl ? (
          <SandboxedDocumentViewer
            inline={true}
            document={selectedDoc}
            documents={viewerDocs}
            contentUrl={contentUrl}
            highlightCitation={highlightCitation}
            onClose={handleCloseViewer}
            onSelectDocument={handleSelectDocument}
          />
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 text-xs text-text-muted gap-2">
            <FileText className="w-8 h-8 text-text-dim" />
            <p className="font-chancery font-semibold text-text-primary">Source Provenance Viewer</p>
            <p>Select a citation to inspect source provenance and page highlights.</p>
          </div>
        )}
      </section>
    </div>
  );
};
