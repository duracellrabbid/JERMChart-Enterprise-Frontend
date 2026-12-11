/**
 * Admin-Only Blue/Green Embedding Profile Re-Index & Cutover Panel.
 * Adheres strictly to Sovereign Chancery styling and Rule 4 (< 15 complexity).
 */

import React, { useState } from 'react';
import { ArrowRightLeft, Cpu, RefreshCw } from 'lucide-react';
import type { EmbeddingProfileStatus, StartReindexPayload } from '../../types/ingestion';

export interface EmbeddingProfilePanelProps {
  status: EmbeddingProfileStatus | null;
  isSubmitting?: boolean;
  error?: string | null;
  onRefresh: () => Promise<void>;
  onStartReindex: (payload: StartReindexPayload) => Promise<void>;
  onCutover: (targetProfileId?: string) => Promise<void>;
}

function isCutoverReady(status: EmbeddingProfileStatus | null): boolean {
  const candidate = status?.candidate_profile;
  if (!candidate) {
    return false;
  }
  if (status.total_chunks > 0) {
    return status.reindexed_chunks >= status.total_chunks;
  }
  return status.progress_pct >= 100;
}

export const EmbeddingProfilePanel: React.FC<EmbeddingProfilePanelProps> = ({
  status,
  isSubmitting = false,
  error = null,
  onRefresh,
  onStartReindex,
  onCutover,
}) => {
  const [modelName, setModelName] = useState('');
  const [dimensions, setDimensions] = useState('1024');

  const activeProfile = status?.active_profile ?? null;
  const candidateProfile = status?.candidate_profile ?? null;
  const cutoverEnabled = isCutoverReady(status) && !isSubmitting;
  const progressPct = Math.min(100, Math.max(0, status?.progress_pct ?? 0));

  const handleStartReindex = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedModel = modelName.trim();
    const parsedDims = Number(dimensions);
    if (!trimmedModel || !Number.isFinite(parsedDims) || parsedDims < 1) {
      return;
    }
    try {
      await onStartReindex({
        model_name: trimmedModel,
        dimensions: parsedDims,
        provider: 'ollama',
      });
      setModelName('');
    } catch {
      // Error captured in useIngestionStore and surfaced via panel error prop
    }
  };

  const handleCutover = async (targetProfileId: string) => {
    try {
      await onCutover(targetProfileId);
    } catch {
      // Error captured in useIngestionStore and surfaced via panel error prop
    }
  };

  return (
    <section
      aria-label="Search Index Model"
      className="bg-surface-panel border border-border-subtle rounded-sm p-4 space-y-4"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border-subtle pb-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-accent-primary" />
          <h2 className="font-chancery text-sm font-semibold text-text-primary">
            Search Index Model
          </h2>
        </div>
        <button
          type="button"
          onClick={() => void onRefresh()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-sm border border-border-subtle bg-surface-card hover:bg-surface-hover text-text-primary transition cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Refresh Status</span>
        </button>
      </div>

      {error && (
        <div className="text-xs text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/60 p-2.5 rounded-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-surface-card border border-border-subtle rounded-sm p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Active Profile
            </span>
            {activeProfile && (
              <span className="px-2 py-0.5 text-[11px] font-semibold rounded-sm border bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50 uppercase">
                {activeProfile.status}
              </span>
            )}
          </div>
          {activeProfile && status ? (
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-text-primary">{activeProfile.model_name}</div>
              <div className="font-tabular text-[11px] text-text-muted flex flex-wrap gap-x-3">
                <span>Provider: {activeProfile.provider}</span>
                <span>{activeProfile.dimensions} dimensions</span>
                <span>{status.total_chunks} indexed chunks</span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-text-muted">
              No active search index model configured yet.
            </p>
          )}
        </div>

        <form
          onSubmit={(e) => void handleStartReindex(e)}
          className="bg-surface-card border border-border-subtle rounded-sm p-3.5 space-y-2.5"
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            Stage Candidate Re-Index (Private Local AI)
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label htmlFor="candidate-model-name" className="sr-only">
                Candidate Model Name
              </label>
              <input
                id="candidate-model-name"
                type="text"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="e.g. bge-m3"
                disabled={Boolean(candidateProfile) || isSubmitting}
                className="w-full text-xs px-2.5 py-1.5 bg-surface-bg border border-border-strong rounded-sm text-text-primary placeholder:text-text-dim disabled:opacity-50"
              />
            </div>
            <div>
              <label htmlFor="candidate-dimensions" className="sr-only">
                Vector Dimensions
              </label>
              <input
                id="candidate-dimensions"
                type="number"
                min={1}
                max={8192}
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                disabled={Boolean(candidateProfile) || isSubmitting}
                className="w-full text-xs font-tabular px-2.5 py-1.5 bg-surface-bg border border-border-strong rounded-sm text-text-primary disabled:opacity-50"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={!modelName.trim() || Boolean(candidateProfile) || isSubmitting}
            className="w-full px-3 py-1.5 text-xs font-semibold rounded-sm border border-accent-primary bg-accent-primary hover:bg-accent-primary-hover text-accent-primary-fg disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
          >
            Start Search Index Re-Index
          </button>
        </form>
      </div>

      {candidateProfile && status && (
        <div className="bg-surface-bg border border-border-subtle rounded-sm p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs">
              <span className="font-semibold text-text-primary">
                Candidate: {candidateProfile.model_name}
              </span>
              <span className="font-tabular text-[11px] text-text-muted ml-2">
                ({candidateProfile.dimensions} dimensions · {candidateProfile.status})
              </span>
            </div>
            <span className="font-tabular text-xs font-semibold text-text-primary">
              {status.reindexed_chunks} / {status.total_chunks} chunks ({status.progress_pct}%)
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1.5 w-full bg-border-subtle rounded-sm overflow-hidden"
          >
            <div
              className={`h-full transition-all ${
                cutoverEnabled ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-accent-primary'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!cutoverEnabled}
              onClick={() => void handleCutover(candidateProfile.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm border border-emerald-600 bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Cut Over Active Profile</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
