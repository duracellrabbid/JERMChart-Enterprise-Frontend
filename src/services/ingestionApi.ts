/**
 * Enterprise Document Ingestion & Admin Blue/Green Embedding Profile API client.
 * Uses HttpOnly cookie credentials and adheres strictly to Rule 4 (< 15 complexity) and Rule 5.
 */

import type {
  CutoverProfileResponse,
  EmbeddingProfileStatus,
  IngestionJobItem,
  StartReindexPayload,
  StartReindexResponse,
} from '../types/ingestion';

async function extractErrorMessage(response: Response): Promise<string> {
  const fallback = response.statusText || `Request failed (${response.status})`;
  try {
    const payload: unknown = await response.json();
    if (payload && typeof payload === 'object') {
      const record = payload as { detail?: unknown; message?: unknown };
      if (typeof record.detail === 'string' && record.detail.length > 0) {
        return record.detail;
      }
      if (typeof record.message === 'string' && record.message.length > 0) {
        return record.message;
      }
    }
  } catch {
    // Non-JSON error body; fall back to statusText
  }
  return fallback;
}

async function ingestionJsonFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (typeof options.body === 'string' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response));
  }

  if (response.status === 204) {
    return {} as T;
  }

  return (await response.json()) as T;
}

export async function listTrustIngestionJobs(trustId: string): Promise<IngestionJobItem[]> {
  return ingestionJsonFetch<IngestionJobItem[]>(
    `/api/v1/trusts/${encodeURIComponent(trustId)}/ingestion-jobs`
  );
}

export async function listReferenceIngestionJobs(): Promise<IngestionJobItem[]> {
  return ingestionJsonFetch<IngestionJobItem[]>('/api/v1/reference-docs/ingestion-jobs');
}

export async function retryIngestionJob(jobId: string): Promise<IngestionJobItem> {
  return ingestionJsonFetch<IngestionJobItem>(
    `/api/v1/docstore/ingestion/jobs/${encodeURIComponent(jobId)}/retry`,
    { method: 'POST' }
  );
}

export async function approveVisionEgress(jobId: string): Promise<IngestionJobItem> {
  return ingestionJsonFetch<IngestionJobItem>(
    `/api/v1/docstore/ingestion/jobs/${encodeURIComponent(jobId)}/approve-vision`,
    { method: 'POST' }
  );
}

export async function declineVisionEgress(jobId: string): Promise<IngestionJobItem> {
  return ingestionJsonFetch<IngestionJobItem>(
    `/api/v1/docstore/ingestion/jobs/${encodeURIComponent(jobId)}/decline-vision`,
    { method: 'POST' }
  );
}

export async function getEmbeddingProfileStatus(): Promise<EmbeddingProfileStatus> {
  return ingestionJsonFetch<EmbeddingProfileStatus>('/api/v1/admin/embedding-profile');
}

export async function startEmbeddingReindex(
  payload: StartReindexPayload
): Promise<StartReindexResponse> {
  return ingestionJsonFetch<StartReindexResponse>('/api/v1/admin/embedding-profile/reindex', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function cutoverEmbeddingProfile(
  targetProfileId?: string
): Promise<CutoverProfileResponse> {
  return ingestionJsonFetch<CutoverProfileResponse>('/api/v1/admin/embedding-profile/cutover', {
    method: 'POST',
    body: JSON.stringify({ target_profile_id: targetProfileId ?? null }),
  });
}
