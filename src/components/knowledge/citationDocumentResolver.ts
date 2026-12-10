/**
 * Shared citation-to-document resolution helper for KnowledgeResearchPage & ChartKnowledgePane.
 * Adheres strictly to Rule 4 (cognitive complexity < 15) and Rule 5 (zero regex).
 */

import * as docstoreApi from '../../services/docstoreApi';
import type { DocstoreDocument } from '../../types/docstore';
import type { CitationTarget, RetrievalHit, ViewerHighlightCitation } from '../../types/knowledge';

export interface ResolvedCitationView {
  document: DocstoreDocument;
  documentsPool: DocstoreDocument[];
  contentUrl: string | null;
  highlight: ViewerHighlightCitation;
}

function buildFallbackDocument(citation: CitationTarget): DocstoreDocument {
  return {
    id: citation.docId,
    corpus_type: citation.corpusType,
    trust_id: citation.corpusType === 'CLIENT_TRUST' ? (citation.trustId ?? null) : null,
    title: citation.docTitle,
    filename: `${citation.docTitle}.pdf`,
    document_family: 'general',
    effective_date: null,
    jurisdiction: null,
    version: 1,
    supersedes_doc_id: null,
    status: citation.isSuperseded ? 'SUPERSEDED' : 'ACTIVE',
    mime_type: 'application/pdf',
    size_bytes: 0,
    ingestion_status: 'INDEXED',
  };
}

export function hitToCitationTarget(hit: RetrievalHit, activeTrustId?: string | null): CitationTarget {
  return {
    chunkId: hit.chunk_id,
    docId: hit.provenance.doc_id,
    docTitle: hit.provenance.doc_title,
    corpusType: hit.provenance.corpus_type,
    trustId: hit.provenance.corpus_type === 'CLIENT_TRUST' ? (activeTrustId ?? null) : null,
    page: hit.provenance.page_start,
    bbox: hit.provenance.bbox,
    clauseRef: hit.provenance.clause_ref,
    isSuperseded: hit.provenance.is_superseded,
  };
}

async function fetchCorpusDocumentPool(
  corpusType: CitationTarget['corpusType'],
  trustId: string | null | undefined,
  cachedTrustDocs: DocstoreDocument[],
  cachedRefDocs: DocstoreDocument[]
): Promise<DocstoreDocument[]> {
  if (corpusType === 'CLIENT_TRUST') {
    if (!trustId) {
      return [];
    }
    const matchingCached = cachedTrustDocs.filter((d) => d.trust_id === trustId);
    if (matchingCached.length > 0) {
      return matchingCached;
    }
    try {
      return await docstoreApi.listTrustDocuments(trustId);
    } catch {
      return [];
    }
  }

  if (cachedRefDocs.length > 0) {
    return cachedRefDocs;
  }
  try {
    return await docstoreApi.listReferenceDocuments();
  } catch {
    return cachedRefDocs;
  }
}

export function buildContentUrlForDocument(doc: DocstoreDocument): string | null {
  if (doc.corpus_type === 'CLIENT_TRUST') {
    return doc.trust_id ? docstoreApi.getTrustDocumentContentUrl(doc.trust_id, doc.id) : null;
  }
  return docstoreApi.getReferenceDocumentContentUrl(doc.id);
}

export async function resolveCitationForViewer(
  citation: CitationTarget,
  cachedTrustDocs: DocstoreDocument[],
  cachedRefDocs: DocstoreDocument[]
): Promise<ResolvedCitationView> {
  const pool = await fetchCorpusDocumentPool(
    citation.corpusType,
    citation.trustId,
    cachedTrustDocs,
    cachedRefDocs
  );
  const matched = pool.find((d) => d.id === citation.docId);
  const doc = matched ?? buildFallbackDocument(citation);
  const contentUrl = buildContentUrlForDocument(doc);

  return {
    document: doc,
    documentsPool: pool,
    contentUrl,
    highlight: {
      page: citation.page,
      bbox: citation.bbox,
      clauseRef: citation.clauseRef,
      corpusType: citation.corpusType,
    },
  };
}
