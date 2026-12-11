/**
 * Volatile in-memory Zustand store for Document Ingestion Jobs and Admin Embedding Profiles.
 * Never persists sensitive metadata or job diagnostics to localStorage/sessionStorage.
 * Adheres strictly to Rule 4 (cognitive complexity < 15).
 */

import { create } from 'zustand';
import * as ingestionApi from '../services/ingestionApi';
import type {
  EmbeddingProfileStatus,
  IngestionJobItem,
  IngestionJobStatus,
  IngestionTarget,
  StartReindexPayload,
} from '../types/ingestion';

const ACTIVE_JOB_STATUSES = new Set<IngestionJobStatus>(['QUEUED', 'PARSING', 'EMBEDDING']);

export function hasActiveJobs(jobs: IngestionJobItem[]): boolean {
  return jobs.some((job) => ACTIVE_JOB_STATUSES.has(job.status));
}

function extractError(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function replaceJobInList(jobs: IngestionJobItem[], updated: IngestionJobItem): IngestionJobItem[] {
  return jobs.map((job) => (job.id === updated.id ? updated : job));
}

let fetchJobsRequestSeq = 0;

function isSameTarget(a: IngestionTarget | null, b: IngestionTarget): boolean {
  if (!a || a.kind !== b.kind) {
    return false;
  }
  return a.kind === 'ORG_REFERENCE'
    ? true
    : a.trustId === (b as Extract<IngestionTarget, { kind: 'TRUST' }>).trustId;
}

export interface IngestionStoreState {
  selectedTarget: IngestionTarget | null;
  jobs: IngestionJobItem[];
  isLoadingJobs: boolean;
  isSubmittingAction: boolean;
  embeddingStatus: EmbeddingProfileStatus | null;
  error: string | null;
  pollError: string | null;

  setSelectedTarget: (target: IngestionTarget | null) => void;
  fetchJobs: (targetOverride?: IngestionTarget | null) => Promise<void>;
  retryJob: (jobId: string) => Promise<IngestionJobItem>;
  approveVision: (jobId: string) => Promise<IngestionJobItem>;
  declineVision: (jobId: string) => Promise<IngestionJobItem>;
  fetchEmbeddingStatus: () => Promise<void>;
  startReindex: (payload: StartReindexPayload) => Promise<void>;
  cutoverProfile: (targetProfileId?: string) => Promise<void>;
  clearError: () => void;
  clearPollError: () => void;
  reset: () => void;
}

const initialState = {
  selectedTarget: null as IngestionTarget | null,
  jobs: [] as IngestionJobItem[],
  isLoadingJobs: false,
  isSubmittingAction: false,
  embeddingStatus: null as EmbeddingProfileStatus | null,
  error: null as string | null,
  pollError: null as string | null,
};

export const useIngestionStore = create<IngestionStoreState>((set, get) => ({
  ...initialState,

  setSelectedTarget: (target) => {
    fetchJobsRequestSeq += 1;
    set({ selectedTarget: target, jobs: [], error: null, pollError: null });
  },

  fetchJobs: async (targetOverride) => {
    fetchJobsRequestSeq += 1;
    const reqId = fetchJobsRequestSeq;
    const target = targetOverride !== undefined ? targetOverride : get().selectedTarget;
    if (!target) {
      set({ jobs: [], isLoadingJobs: false });
      return;
    }

    set({ isLoadingJobs: true, pollError: null });
    try {
      const jobs =
        target.kind === 'TRUST'
          ? await ingestionApi.listTrustIngestionJobs(target.trustId)
          : await ingestionApi.listReferenceIngestionJobs();
      if (reqId !== fetchJobsRequestSeq || !isSameTarget(get().selectedTarget, target)) {
        return;
      }
      set({ jobs, isLoadingJobs: false, pollError: null });
    } catch (err) {
      if (reqId !== fetchJobsRequestSeq || !isSameTarget(get().selectedTarget, target)) {
        return;
      }
      set({
        isLoadingJobs: false,
        pollError: extractError(err, 'Failed to load ingestion jobs'),
      });
    }
  },

  retryJob: async (jobId) => {
    set({ isSubmittingAction: true, error: null });
    try {
      const updated = await ingestionApi.retryIngestionJob(jobId);
      set((state) => ({
        jobs: replaceJobInList(state.jobs, updated),
        isSubmittingAction: false,
      }));
      return updated;
    } catch (err) {
      set({
        isSubmittingAction: false,
        error: extractError(err, 'Failed to retry ingestion job'),
      });
      throw err;
    }
  },

  approveVision: async (jobId) => {
    set({ isSubmittingAction: true, error: null });
    try {
      const updated = await ingestionApi.approveVisionEgress(jobId);
      set((state) => ({
        jobs: replaceJobInList(state.jobs, updated),
        isSubmittingAction: false,
      }));
      return updated;
    } catch (err) {
      set({
        isSubmittingAction: false,
        error: extractError(err, 'Failed to approve external vision OCR'),
      });
      throw err;
    }
  },

  declineVision: async (jobId) => {
    set({ isSubmittingAction: true, error: null });
    try {
      const updated = await ingestionApi.declineVisionEgress(jobId);
      set((state) => ({
        jobs: replaceJobInList(state.jobs, updated),
        isSubmittingAction: false,
      }));
      return updated;
    } catch (err) {
      set({
        isSubmittingAction: false,
        error: extractError(err, 'Failed to keep document local-only'),
      });
      throw err;
    }
  },

  fetchEmbeddingStatus: async () => {
    set({ error: null });
    try {
      const embeddingStatus = await ingestionApi.getEmbeddingProfileStatus();
      set({ embeddingStatus });
    } catch (err) {
      set({ error: extractError(err, 'Failed to load embedding profile status') });
    }
  },

  startReindex: async (payload) => {
    set({ isSubmittingAction: true, error: null });
    try {
      await ingestionApi.startEmbeddingReindex(payload);
      await get().fetchEmbeddingStatus();
      set({ isSubmittingAction: false });
    } catch (err) {
      set({
        isSubmittingAction: false,
        error: extractError(err, 'Failed to start search index re-index'),
      });
      throw err;
    }
  },

  cutoverProfile: async (targetProfileId) => {
    set({ isSubmittingAction: true, error: null });
    try {
      await ingestionApi.cutoverEmbeddingProfile(targetProfileId);
      await get().fetchEmbeddingStatus();
      set({ isSubmittingAction: false });
    } catch (err) {
      set({
        isSubmittingAction: false,
        error: extractError(err, 'Failed to cut over active embedding profile'),
      });
      throw err;
    }
  },

  clearError: () => set({ error: null }),
  clearPollError: () => set({ pollError: null }),

  reset: () => {
    fetchJobsRequestSeq += 1;
    set({ ...initialState });
  },
}));
