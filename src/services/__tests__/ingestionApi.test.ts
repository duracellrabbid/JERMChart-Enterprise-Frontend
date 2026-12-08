import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  listTrustIngestionJobs,
  listReferenceIngestionJobs,
  retryIngestionJob,
  approveVisionEgress,
  declineVisionEgress,
  getEmbeddingProfileStatus,
  startEmbeddingReindex,
  cutoverEmbeddingProfile,
} from '../ingestionApi';
import { getLlmStatus } from '../enterpriseApi';
import type { EmbeddingProfileStatus, IngestionJobItem } from '../../types/ingestion';

const sampleJob: IngestionJobItem = {
  id: 'job_1',
  organization_id: 'org_1',
  trust_id: 'trust_1',
  document_id: 'doc_1',
  status: 'QUEUED',
  stage_progress: 0,
  chunk_count: 0,
  flagged_pages: [],
  vision_approved_by_user_id: null,
  vision_approved_at: null,
  vision_provider_used: null,
  error_message: null,
  created_at: '2026-12-08T00:00:00Z',
  updated_at: '2026-12-08T00:00:00Z',
  completed_at: null,
};

const sampleProfileStatus: EmbeddingProfileStatus = {
  active_profile: {
    id: 'prof_1',
    organization_id: 'org_1',
    provider: 'ollama',
    model_name: 'nomic-embed-text',
    dimensions: 768,
    status: 'active',
    created_at: '2026-12-08T00:00:00Z',
    activated_at: '2026-12-08T00:01:00Z',
  },
  candidate_profile: null,
  total_chunks: 120,
  reindexed_chunks: 0,
  progress_pct: 0,
};

describe('ingestionApi service', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('lists trust ingestion jobs with HttpOnly credentials', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => [sampleJob],
    } as Response);

    const res = await listTrustIngestionJobs('trust/1');
    expect(res).toEqual([sampleJob]);
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/v1/trusts/trust%2F1/ingestion-jobs',
      expect.objectContaining({ credentials: 'include' })
    );
  });

  it('lists reference ingestion jobs', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => [sampleJob],
    } as Response);

    const res = await listReferenceIngestionJobs();
    expect(res).toEqual([sampleJob]);
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/v1/reference-docs/ingestion-jobs',
      expect.objectContaining({ credentials: 'include' })
    );
  });

  it('retries, approves vision, and declines vision for a job', async () => {
    vi.mocked(global.fetch)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => sampleJob,
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ...sampleJob, vision_provider_used: 'gemini' }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ...sampleJob, status: 'LOCAL_ONLY_PARTIAL' }),
      } as Response);

    const retried = await retryIngestionJob('job_1');
    expect(retried.status).toBe('QUEUED');
    expect(global.fetch).toHaveBeenNthCalledWith(
      1,
      '/api/v1/docstore/ingestion/jobs/job_1/retry',
      expect.objectContaining({ method: 'POST', credentials: 'include' })
    );

    const approved = await approveVisionEgress('job_1');
    expect(approved.vision_provider_used).toBe('gemini');
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      '/api/v1/docstore/ingestion/jobs/job_1/approve-vision',
      expect.objectContaining({ method: 'POST', credentials: 'include' })
    );

    const declined = await declineVisionEgress('job_1');
    expect(declined.status).toBe('LOCAL_ONLY_PARTIAL');
    expect(global.fetch).toHaveBeenNthCalledWith(
      3,
      '/api/v1/docstore/ingestion/jobs/job_1/decline-vision',
      expect.objectContaining({ method: 'POST', credentials: 'include' })
    );
  });

  it('manages admin embedding profiles (status, reindex, cutover)', async () => {
    vi.mocked(global.fetch)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => sampleProfileStatus,
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 202,
        json: async () => ({
          candidate_profile: { ...sampleProfileStatus.active_profile, id: 'prof_2', status: 'backfilling' },
          active_profile_id: 'prof_1',
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          active_profile: { ...sampleProfileStatus.active_profile, id: 'prof_2' },
          total_chunks: 120,
          reindexed_chunks: 120,
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          active_profile: { ...sampleProfileStatus.active_profile, id: 'prof_2' },
          total_chunks: 120,
          reindexed_chunks: 120,
        }),
      } as Response);

    const status = await getEmbeddingProfileStatus();
    expect(status.total_chunks).toBe(120);

    const reindexRes = await startEmbeddingReindex({
      model_name: 'bge-m3',
      dimensions: 1024,
      provider: 'ollama',
    });
    expect(reindexRes.candidate_profile.id).toBe('prof_2');
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      '/api/v1/admin/embedding-profile/reindex',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_name: 'bge-m3', dimensions: 1024, provider: 'ollama' }),
      })
    );

    await cutoverEmbeddingProfile('prof_2');
    expect(global.fetch).toHaveBeenNthCalledWith(
      3,
      '/api/v1/admin/embedding-profile/cutover',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ target_profile_id: 'prof_2' }),
      })
    );

    await cutoverEmbeddingProfile();
    expect(global.fetch).toHaveBeenNthCalledWith(
      4,
      '/api/v1/admin/embedding-profile/cutover',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ target_profile_id: null }),
      })
    );
  });

  it('extracts detail, message, or fallback errors and handles 204 responses', async () => {
    vi.mocked(global.fetch)
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        statusText: 'Forbidden',
        json: async () => ({ detail: 'EXTERNAL_VISION_DISABLED' }),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        statusText: 'Conflict',
        json: async () => ({ message: 'BACKFILL_INCOMPLETE' }),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        json: async () => {
          throw new Error('invalid json');
        },
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: '',
        json: async () => null,
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: '',
        json: async () => ({}),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 204,
      } as Response);

    await expect(approveVisionEgress('job_1')).rejects.toThrow('EXTERNAL_VISION_DISABLED');
    await expect(cutoverEmbeddingProfile()).rejects.toThrow('BACKFILL_INCOMPLETE');
    await expect(listReferenceIngestionJobs()).rejects.toThrow('Bad Gateway');
    await expect(listTrustIngestionJobs('trust_1')).rejects.toThrow('Request failed (500)');
    await expect(listTrustIngestionJobs('trust_2')).rejects.toThrow('Request failed (500)');
    await expect(retryIngestionJob('job_1')).resolves.toEqual({});
  });

  it('exposes enterpriseApi.getLlmStatus with vision fallback and embedding fields', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        gemini_configured: true,
        ollama_configured: true,
        gemini_model: 'gemini-3.8-flash',
        ollama_model: 'llama3.2-vision:latest',
        ollama_embedding_model: 'nomic-embed-text',
        allow_gemini_vision_fallback: true,
        default_provider: 'ollama',
      }),
    } as Response);

    const status = await getLlmStatus();
    expect(status.allow_gemini_vision_fallback).toBe(true);
    expect(status.ollama_embedding_model).toBe('nomic-embed-text');
  });
});
