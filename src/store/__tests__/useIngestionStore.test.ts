import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useIngestionStore, hasActiveJobs } from '../useIngestionStore';
import * as ingestionApi from '../../services/ingestionApi';
import type { EmbeddingProfileStatus, IngestionJobItem } from '../../types/ingestion';

vi.mock('../../services/ingestionApi', () => ({
  listTrustIngestionJobs: vi.fn(),
  listReferenceIngestionJobs: vi.fn(),
  retryIngestionJob: vi.fn(),
  approveVisionEgress: vi.fn(),
  declineVisionEgress: vi.fn(),
  getEmbeddingProfileStatus: vi.fn(),
  startEmbeddingReindex: vi.fn(),
  cutoverEmbeddingProfile: vi.fn(),
}));

const makeJob = (overrides: Partial<IngestionJobItem> = {}): IngestionJobItem => ({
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
  ...overrides,
});

const profileStatus: EmbeddingProfileStatus = {
  active_profile: {
    id: 'prof_1',
    organization_id: 'org_1',
    provider: 'ollama',
    model_name: 'nomic-embed-text',
    dimensions: 768,
    status: 'active',
    created_at: '2026-12-08T00:00:00Z',
    activated_at: '2026-12-08T00:00:00Z',
  },
  candidate_profile: {
    id: 'prof_2',
    organization_id: 'org_1',
    provider: 'ollama',
    model_name: 'bge-m3',
    dimensions: 1024,
    status: 'backfilling',
    created_at: '2026-12-08T01:00:00Z',
    activated_at: null,
  },
  total_chunks: 10,
  reindexed_chunks: 10,
  progress_pct: 100,
};

describe('useIngestionStore (TDD)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useIngestionStore.getState().reset();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('hasActiveJobs detects QUEUED, PARSING, and EMBEDDING only', () => {
    expect(hasActiveJobs([])).toBe(false);
    expect(hasActiveJobs([makeJob({ status: 'INDEXED' })])).toBe(false);
    expect(hasActiveJobs([makeJob({ status: 'NEEDS_VISION_APPROVAL' })])).toBe(false);
    expect(hasActiveJobs([makeJob({ status: 'LOCAL_ONLY_PARTIAL' })])).toBe(false);
    expect(hasActiveJobs([makeJob({ status: 'FAILED' })])).toBe(false);

    expect(hasActiveJobs([makeJob({ status: 'QUEUED' })])).toBe(true);
    expect(hasActiveJobs([makeJob({ status: 'PARSING' })])).toBe(true);
    expect(hasActiveJobs([makeJob({ status: 'EMBEDDING' })])).toBe(true);
  });

  it('switches targets cleanly, fetches trust and org-reference jobs, and never writes to browser storage', async () => {
    const localSetSpy = vi.spyOn(Storage.prototype, 'setItem');
    const trustJob = makeJob({ id: 'job_trust', trust_id: 'trust_1', status: 'INDEXED' });
    const refJob = makeJob({ id: 'job_ref', trust_id: null, status: 'PARSING' });

    vi.mocked(ingestionApi.listTrustIngestionJobs).mockResolvedValueOnce([trustJob]);
    vi.mocked(ingestionApi.listReferenceIngestionJobs).mockResolvedValueOnce([refJob]);

    await useIngestionStore.getState().fetchJobs();
    expect(useIngestionStore.getState().jobs).toEqual([]);

    useIngestionStore.getState().setSelectedTarget({ kind: 'TRUST', trustId: 'trust_1' });
    await useIngestionStore.getState().fetchJobs();
    expect(ingestionApi.listTrustIngestionJobs).toHaveBeenCalledWith('trust_1');
    expect(useIngestionStore.getState().jobs).toEqual([trustJob]);

    // Switching target clears stale jobs before loading new target
    useIngestionStore.getState().setSelectedTarget({ kind: 'ORG_REFERENCE' });
    expect(useIngestionStore.getState().jobs).toEqual([]);
    await useIngestionStore.getState().fetchJobs();
    expect(ingestionApi.listReferenceIngestionJobs).toHaveBeenCalled();
    expect(useIngestionStore.getState().jobs).toEqual([refJob]);

    expect(localSetSpy).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    localSetSpy.mockRestore();
  });

  it('handles retryJob, approveVision, and declineVision state updates and errors', async () => {
    const failedJob = makeJob({ id: 'job_fail', status: 'FAILED', error_message: 'OCR timeout' });
    const visionJob = makeJob({ id: 'job_vis', status: 'NEEDS_VISION_APPROVAL', flagged_pages: [2, 4] });
    useIngestionStore.setState({ jobs: [failedJob, visionJob] });

    const retried = makeJob({ id: 'job_fail', status: 'QUEUED', error_message: null });
    vi.mocked(ingestionApi.retryIngestionJob).mockResolvedValueOnce(retried);
    await useIngestionStore.getState().retryJob('job_fail');
    expect(useIngestionStore.getState().jobs.find((j) => j.id === 'job_fail')?.status).toBe('QUEUED');

    const approved = makeJob({
      id: 'job_vis',
      status: 'QUEUED',
      vision_provider_used: 'gemini',
      flagged_pages: [2, 4],
    });
    vi.mocked(ingestionApi.approveVisionEgress).mockResolvedValueOnce(approved);
    await useIngestionStore.getState().approveVision('job_vis');
    expect(useIngestionStore.getState().jobs.find((j) => j.id === 'job_vis')?.vision_provider_used).toBe('gemini');

    const declined = makeJob({ id: 'job_vis', status: 'LOCAL_ONLY_PARTIAL' });
    vi.mocked(ingestionApi.declineVisionEgress).mockResolvedValueOnce(declined);
    await useIngestionStore.getState().declineVision('job_vis');
    expect(useIngestionStore.getState().jobs.find((j) => j.id === 'job_vis')?.status).toBe('LOCAL_ONLY_PARTIAL');

    vi.mocked(ingestionApi.retryIngestionJob).mockRejectedValueOnce(new Error('Retry denied'));
    await expect(useIngestionStore.getState().retryJob('job_fail')).rejects.toThrow('Retry denied');
    expect(useIngestionStore.getState().error).toBe('Retry denied');

    useIngestionStore.getState().clearError();
    expect(useIngestionStore.getState().error).toBeNull();
  });

  it('handles fetchJobs pollError separately from action error, vision action errors, and embedding profile lifecycle', async () => {
    useIngestionStore.getState().setSelectedTarget({ kind: 'TRUST', trustId: 'trust_1' });
    vi.mocked(ingestionApi.listTrustIngestionJobs).mockRejectedValueOnce(new Error('Network error'));
    await useIngestionStore.getState().fetchJobs();
    expect(useIngestionStore.getState().pollError).toBe('Network error');
    expect(useIngestionStore.getState().error).toBeNull();
    expect(useIngestionStore.getState().isLoadingJobs).toBe(false);

    vi.mocked(ingestionApi.listTrustIngestionJobs).mockRejectedValueOnce('unknown-err');
    await useIngestionStore.getState().fetchJobs();
    expect(useIngestionStore.getState().pollError).toBe('Failed to load ingestion jobs');

    // Background polling success/failure must not wipe an existing action error (retryJob / approveVision)
    vi.mocked(ingestionApi.retryIngestionJob).mockRejectedValueOnce(new Error('Action error preserved'));
    await expect(useIngestionStore.getState().retryJob('j1')).rejects.toThrow('Action error preserved');
    expect(useIngestionStore.getState().error).toBe('Action error preserved');

    vi.mocked(ingestionApi.listTrustIngestionJobs).mockResolvedValueOnce([]);
    await useIngestionStore.getState().fetchJobs();
    expect(useIngestionStore.getState().pollError).toBeNull();
    expect(useIngestionStore.getState().error).toBe('Action error preserved');

    vi.mocked(ingestionApi.listTrustIngestionJobs).mockRejectedValueOnce(new Error('Poll blip'));
    await useIngestionStore.getState().fetchJobs();
    expect(useIngestionStore.getState().pollError).toBe('Poll blip');
    expect(useIngestionStore.getState().error).toBe('Action error preserved');

    useIngestionStore.getState().clearPollError();
    expect(useIngestionStore.getState().pollError).toBeNull();
    expect(useIngestionStore.getState().error).toBe('Action error preserved');
    useIngestionStore.getState().clearError();
    expect(useIngestionStore.getState().error).toBeNull();

    vi.mocked(ingestionApi.approveVisionEgress).mockRejectedValueOnce('string-err');
    await expect(useIngestionStore.getState().approveVision('j1')).rejects.toBe('string-err');
    expect(useIngestionStore.getState().error).toBe('Failed to approve external vision OCR');

    vi.mocked(ingestionApi.declineVisionEgress).mockRejectedValueOnce(new Error('Decline failed'));
    await expect(useIngestionStore.getState().declineVision('j1')).rejects.toThrow('Decline failed');
    expect(useIngestionStore.getState().error).toBe('Decline failed');

    vi.mocked(ingestionApi.getEmbeddingProfileStatus)
      .mockResolvedValueOnce(profileStatus)
      .mockResolvedValueOnce(profileStatus)
      .mockResolvedValueOnce({ ...profileStatus, candidate_profile: null });
    vi.mocked(ingestionApi.startEmbeddingReindex).mockResolvedValueOnce({
      candidate_profile: profileStatus.candidate_profile!,
      active_profile_id: 'prof_1',
    });
    vi.mocked(ingestionApi.cutoverEmbeddingProfile).mockResolvedValueOnce({
      active_profile: profileStatus.candidate_profile!,
      total_chunks: 10,
      reindexed_chunks: 10,
    });

    await useIngestionStore.getState().fetchEmbeddingStatus();
    expect(useIngestionStore.getState().embeddingStatus?.progress_pct).toBe(100);

    await useIngestionStore.getState().startReindex({ model_name: 'bge-m3', dimensions: 1024 });
    expect(ingestionApi.startEmbeddingReindex).toHaveBeenCalledWith({
      model_name: 'bge-m3',
      dimensions: 1024,
    });

    await useIngestionStore.getState().cutoverProfile('prof_2');
    expect(ingestionApi.cutoverEmbeddingProfile).toHaveBeenCalledWith('prof_2');
    expect(useIngestionStore.getState().embeddingStatus?.candidate_profile).toBeNull();

    vi.mocked(ingestionApi.getEmbeddingProfileStatus).mockRejectedValueOnce(new Error('Profile fetch failed'));
    await useIngestionStore.getState().fetchEmbeddingStatus();
    expect(useIngestionStore.getState().error).toBe('Profile fetch failed');

    vi.mocked(ingestionApi.startEmbeddingReindex).mockRejectedValueOnce(new Error('Reindex conflict'));
    await expect(useIngestionStore.getState().startReindex({ model_name: 'bge-m3' })).rejects.toThrow('Reindex conflict');
    expect(useIngestionStore.getState().error).toBe('Reindex conflict');

    vi.mocked(ingestionApi.cutoverEmbeddingProfile).mockRejectedValueOnce(new Error('Backfill incomplete'));
    await expect(useIngestionStore.getState().cutoverProfile('prof_2')).rejects.toThrow('Backfill incomplete');
    expect(useIngestionStore.getState().error).toBe('Backfill incomplete');

    useIngestionStore.getState().reset();
    expect(useIngestionStore.getState().selectedTarget).toBeNull();
    expect(useIngestionStore.getState().jobs).toEqual([]);
    expect(useIngestionStore.getState().embeddingStatus).toBeNull();
    expect(useIngestionStore.getState().error).toBeNull();
  });

  it('ignores out-of-order fetchJobs resolutions and rejections when target changes or newer fetch completes', async () => {
    let resolveSlow: (val: IngestionJobItem[]) => void = () => {};
    let rejectSlow: (err: unknown) => void = () => {};

    const slowTrust1Job = makeJob({ id: 'job_slow_t1', trust_id: 'trust_1' });
    const fastTrust2Job = makeJob({ id: 'job_fast_t2', trust_id: 'trust_2' });

    // 1. Overlap via setSelectedTarget: trust_1 slow resolves after trust_2 fast
    vi.mocked(ingestionApi.listTrustIngestionJobs)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSlow = resolve;
          })
      )
      .mockResolvedValueOnce([fastTrust2Job]);

    useIngestionStore.getState().setSelectedTarget({ kind: 'TRUST', trustId: 'trust_1' });
    const p1 = useIngestionStore.getState().fetchJobs();

    useIngestionStore.getState().setSelectedTarget({ kind: 'TRUST', trustId: 'trust_2' });
    const p2 = useIngestionStore.getState().fetchJobs();
    await p2;

    expect(useIngestionStore.getState().jobs).toEqual([fastTrust2Job]);

    resolveSlow([slowTrust1Job]);
    await p1;
    expect(useIngestionStore.getState().jobs).toEqual([fastTrust2Job]);

    // 2. Direct setState target switch while fetchJobs is in-flight (covers target mismatch branch)
    vi.mocked(ingestionApi.listTrustIngestionJobs).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSlow = resolve;
        })
    );
    const p3 = useIngestionStore.getState().fetchJobs();
    useIngestionStore.setState({ selectedTarget: { kind: 'ORG_REFERENCE' } });
    resolveSlow([slowTrust1Job]);
    await p3;
    expect(useIngestionStore.getState().jobs).toEqual([fastTrust2Job]);

    // 3. Slow rejection after reset/target switch does not write stale error
    vi.mocked(ingestionApi.listReferenceIngestionJobs).mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectSlow = reject;
        })
    );
    const p4 = useIngestionStore.getState().fetchJobs();
    useIngestionStore.getState().reset();
    rejectSlow(new Error('Stale fetchJobs error'));
    await p4;
    expect(useIngestionStore.getState().error).toBeNull();
    expect(useIngestionStore.getState().pollError).toBeNull();
    expect(useIngestionStore.getState().jobs).toEqual([]);
  });
});
