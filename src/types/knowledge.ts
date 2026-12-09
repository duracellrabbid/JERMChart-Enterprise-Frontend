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

export type SynthesisProvider = 'ollama' | 'gemini';

export interface KbAskRequest {
  question: string;
  top_k?: number;
  include_superseded?: boolean;
  document_family?: string | null;
  provider?: SynthesisProvider;
}

export interface GroundedClaim {
  statement: string;
  doc_id: string;
  chunk_id: string;
  page_start: number;
  clause_ref: string | null;
}

export interface KbAskResponse {
  corpus_type: CorpusType;
  trust_id: string | null;
  answer_text: string;
  insufficient_evidence: boolean;
  claims: GroundedClaim[];
  citations: CitationProvenance[];
  provider_used: SynthesisProvider;
  egress_mode: string;
}

export interface ToolExecutionTrace {
  tool_name: string;
  tier: 'tier1_read_only';
  scope_label: string;
  result_count: number;
  duration_ms: number;
}

export interface Tier2Proposal {
  id: string;
  toolName: string;
  summary: string;
  diffPreview: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface AgentTurn {
  id: string;
  question: string;
  answerText: string;
  insufficientEvidence: boolean;
  claims: GroundedClaim[];
  citations: CitationProvenance[];
  providerUsed: SynthesisProvider;
  egressMode: string;
  toolTraces: ToolExecutionTrace[];
  tier2Proposals: Tier2Proposal[];
}
