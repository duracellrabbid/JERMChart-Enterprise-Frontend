/**
 * TypeScript domain contracts for Document Ingestion Jobs, Per-Doc Vision Egress Gate,
 * and Admin Blue/Green Embedding Profiles matching backend/app/docstore/jobs_router.py.
 */

export type IngestionJobStatus =
  | 'QUEUED'
  | 'PARSING'
  | 'EMBEDDING'
  | 'INDEXED'
  | 'NEEDS_VISION_APPROVAL'
  | 'LOCAL_ONLY_PARTIAL'
  | 'FAILED';

export interface IngestionJobItem {
  id: string;
  organization_id: string;
  trust_id: string | null;
  document_id: string;
  status: IngestionJobStatus;
  stage_progress: number;
  chunk_count: number;
  flagged_pages: number[];
  vision_approved_by_user_id: string | null;
  vision_approved_at: string | null;
  vision_provider_used: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export type EmbeddingProfileLifecycle = 'active' | 'backfilling' | 'retired';

export interface EmbeddingProfileItem {
  id: string;
  organization_id: string;
  provider: 'ollama';
  model_name: string;
  dimensions: number;
  status: EmbeddingProfileLifecycle;
  created_at: string;
  activated_at: string | null;
}

export interface EmbeddingProfileStatus {
  active_profile: EmbeddingProfileItem | null;
  candidate_profile: EmbeddingProfileItem | null;
  total_chunks: number;
  reindexed_chunks: number;
  progress_pct: number;
}

export interface StartReindexPayload {
  model_name: string;
  dimensions?: number;
  provider?: 'ollama';
}

export interface StartReindexResponse {
  candidate_profile: EmbeddingProfileItem;
  active_profile_id: string | null;
}

export interface CutoverProfileResponse {
  active_profile: EmbeddingProfileItem;
  total_chunks: number;
  reindexed_chunks: number;
}

export type IngestionTarget =
  | { kind: 'TRUST'; trustId: string }
  | { kind: 'ORG_REFERENCE' };
