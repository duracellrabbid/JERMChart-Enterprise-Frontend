/**
 * TypeScript domain contracts for Scoped Hybrid Retrieval & Grounded Knowledge Research.
 */

import type { CorpusType } from './docstore';

export type CitationBBox = Record<string, number> | [number, number, number, number];

export interface ScopedSearchRequest {
  query: string;
  top_k?: number;
  include_superseded?: boolean;
  document_family?: string | null;
  jurisdiction?: string | null;
  effective_year?: number | null;
}

export interface CitationProvenance {
  doc_id: string;
  doc_title: string;
  corpus_type: CorpusType;
  document_family: string;
  effective_date: string | null;
  page_start: number;
  page_end: number;
  clause_ref: string | null;
  verbatim_quote: string;
  is_superseded: boolean;
  bbox: CitationBBox | null;
}

export interface RetrievalHit {
  chunk_id: string;
  relevance_score: number;
  provenance: CitationProvenance;
}

export interface ScopedSearchResponse {
  corpus_type: CorpusType;
  trust_id: string | null;
  egress_mode: string;
  hits: RetrievalHit[];
}

export interface CitationTarget {
  chunkId?: string;
  docId: string;
  docTitle: string;
  corpusType: CorpusType;
  trustId?: string | null;
  page: number;
  bbox?: CitationBBox | null;
  clauseRef?: string | null;
  isSuperseded: boolean;
}

export type KnowledgeScope =
  | { kind: 'TRUST'; trustId: string; trustName: string }
  | { kind: 'ORG_REFERENCE' };

export interface ViewerHighlightCitation {
  page: number;
  bbox?: CitationBBox | null;
  clauseRef?: string | null;
  corpusType?: CorpusType;
}
