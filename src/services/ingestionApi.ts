/**
 * Enterprise Document Ingestion & Admin Blue/Green Embedding Profile API client.
 * Uses HttpOnly cookie credentials and adheres strictly to Rule 4 (< 15 complexity) and Rule 5.
 */

import { jsonRequest } from './apiClient';
import type {
  CutoverProfileResponse,
  EmbeddingProfileStatus,
  IngestionJobItem,
  StartReindexPayload,
  StartReindexResponse,
} from '../types/ingestion';

export async function listTrustIngestionJobs(trustId: string): Promise<IngestionJobItem[]> {
  return jsonRequest<IngestionJobItem[]>(
    `/api/v1/trusts/${encodeURIComponent(trustId)}/ingestion-jobs`
  );
}

export async function listReferenceIngestionJobs(): Promise<IngestionJobItem[]> {
  return jsonRequest<IngestionJobItem[]>('/api/v1/reference-docs/ingestion-jobs');
}

export async function retryIngestionJob(jobId: string): Promise<IngestionJobItem> {
  return jsonRequest<IngestionJobItem>(
    `/api/v1/docstore/ingestion/jobs/${encodeURIComponent(jobId)}/retry`,
    { method: 'POST' }
  );
}

export async function approveVisionEgress(jobId: string): Promise<IngestionJobItem> {
  return jsonRequest<IngestionJobItem>(
    `/api/v1/docstore/ingestion/jobs/${encodeURIComponent(jobId)}/approve-vision`,
    { method: 'POST' }
  );
}

export async function declineVisionEgress(jobId: string): Promise<IngestionJobItem> {
  return jsonRequest<IngestionJobItem>(
    `/api/v1/docstore/ingestion/jobs/${encodeURIComponent(jobId)}/decline-vision`,
    { method: 'POST' }
  );
}

export async function getEmbeddingProfileStatus(): Promise<EmbeddingProfileStatus> {
  return jsonRequest<EmbeddingProfileStatus>('/api/v1/admin/embedding-profile');
}

export async function startEmbeddingReindex(
  payload: StartReindexPayload
): Promise<StartReindexResponse> {
  return jsonRequest<StartReindexResponse>('/api/v1/admin/embedding-profile/reindex', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function cutoverEmbeddingProfile(
  targetProfileId?: string
): Promise<CutoverProfileResponse> {
  return jsonRequest<CutoverProfileResponse>('/api/v1/admin/embedding-profile/cutover', {
    method: 'POST',
    body: JSON.stringify({ target_profile_id: targetProfileId ?? null }),
  });
}
