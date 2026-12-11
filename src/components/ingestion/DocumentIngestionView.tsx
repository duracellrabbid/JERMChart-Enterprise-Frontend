/**
 * Dedicated Document Ingestion Page (Sovereign Chancery Operate View).
 * Strictly enforces Trust READ_WRITE / Admin RBAC, bounded 4s polling,
 * Per-Doc Vision Egress Gate, and Admin Blue/Green Embedding Profiles.
 * Adheres strictly to Rule 4 (< 15 cognitive complexity) and Rule 5 (zero regex).
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FileUp,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import * as enterpriseApi from '../../services/enterpriseApi';
import { useDocStore } from '../../store/useDocStore';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import { hasActiveJobs, useIngestionStore } from '../../store/useIngestionStore';
import type { DocstoreDocument, TrustSummary } from '../../types/docstore';
import type { IngestionJobItem, IngestionJobStatus, IngestionTarget } from '../../types/ingestion';
import { EmbeddingProfilePanel } from './EmbeddingProfilePanel';
import { VisionApprovalModal } from './VisionApprovalModal';
import { DOCUMENT_FAMILY_OPTIONS, formatDocumentFamily } from '../../utils/documentFamilies';
import { UPLOAD_ACCEPT_ATTRIBUTE, validateUploadFile } from '../../utils/fileValidation';

const POLLING_INTERVAL_MS = 4000;

const STATUS_BADGE_STYLES: Record<IngestionJobStatus, string> = {
  QUEUED:
    'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/50',
  PARSING:
    'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/50 animate-pulse',
  EMBEDDING:
    'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/50 animate-pulse',
  INDEXED:
    'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50',
  NEEDS_VISION_APPROVAL:
    'bg-amber-50 text-amber-900 border-amber-400 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-600/70',
  LOCAL_ONLY_PARTIAL:
    'bg-surface-panel text-amber-800 border-amber-300 dark:text-amber-300 dark:border-amber-700/60',
  FAILED:
    'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700/50',
};

const STAGE_PROGRESS_MAP: Record<IngestionJobStatus, number> = {
  QUEUED: 15,
  PARSING: 45,
  EMBEDDING: 75,
  INDEXED: 100,
  NEEDS_VISION_APPROVAL: 45,
  LOCAL_ONLY_PARTIAL: 75,
  FAILED: 50,
};

function getStageProgress(job: IngestionJobItem): number {
  if (job.status === 'LOCAL_ONLY_PARTIAL') {
    return 75;
  }
  return Math.min(100, Math.max(STAGE_PROGRESS_MAP[job.status], job.stage_progress));
}

function serializeTargetValue(target: IngestionTarget | null): string {
  if (!target) {
    return '';
  }
  return target.kind === 'ORG_REFERENCE' ? 'ORG_REFERENCE' : `TRUST:${target.trustId}`;
}

function parseTargetValue(value: string): IngestionTarget | null {
  if (value === 'ORG_REFERENCE') {
    return { kind: 'ORG_REFERENCE' };
  }
  if (value.startsWith('TRUST:')) {
    return { kind: 'TRUST', trustId: value.slice('TRUST:'.length) };
  }
  return null;
}

function computeDefaultTarget(
  writableTrusts: TrustSummary[],
  isAdmin: boolean
): IngestionTarget | null {
  if (writableTrusts.length > 0) {
    return { kind: 'TRUST', trustId: writableTrusts[0].id };
  }
  if (isAdmin) {
    return { kind: 'ORG_REFERENCE' };
  }
  return null;
}

function isTargetAllowed(
  target: IngestionTarget | null,
  writableTrusts: TrustSummary[],
  isAdmin: boolean
): boolean {
  if (!target) {
    return false;
  }
  if (target.kind === 'ORG_REFERENCE') {
    return isAdmin;
  }
  return writableTrusts.some((t) => t.id === target.trustId);
}

function getProgressBarFillClass(status: IngestionJobStatus): string {
  if (status === 'INDEXED') {
    return 'bg-emerald-600 dark:bg-emerald-500';
  }
  if (status === 'LOCAL_ONLY_PARTIAL') {
    return 'bg-amber-500';
  }
  if (status === 'FAILED') {
    return 'bg-rose-600 dark:bg-rose-500';
  }
  return 'bg-accent-primary';
}

function formatTimestamp(isoString: string): string {
  return isoString.slice(0, 19).replace('T', ' ');
}

function buildIngestionFormData(fields: {
  file: File;
  title: string;
  documentFamily: string;
  effectiveDate: string;
  jurisdiction: string;
  supersedesDocId: string;
}): FormData {
  const formData = new FormData();
  formData.append('file', fields.file);
  formData.append('title', fields.title.trim());
  formData.append('document_family', fields.documentFamily);
  if (fields.effectiveDate) {
    formData.append('effective_date', fields.effectiveDate);
  }
  if (fields.jurisdiction.trim()) {
    formData.append('jurisdiction', fields.jurisdiction.trim());
  }
  if (fields.supersedesDocId) {
    formData.append('supersedes_doc_id', fields.supersedesDocId);
  }
  return formData;
}

interface IngestionSecurityBarProps {
  writableTrusts: TrustSummary[];
  isAdmin: boolean;
  selectedTarget: IngestionTarget | null;
  showEmbeddingPanel: boolean;
  onSelectTarget: (target: IngestionTarget | null) => void;
  onToggleEmbeddingPanel: () => void;
}

const IngestionSecurityBar: React.FC<IngestionSecurityBarProps> = ({
  writableTrusts,
  isAdmin,
  selectedTarget,
  showEmbeddingPanel,
  onSelectTarget,
  onToggleEmbeddingPanel,
}) => {
  const selectValue = serializeTargetValue(selectedTarget);
  const hasAnyTarget = writableTrusts.length > 0 || isAdmin;

  return (
    <div className="bg-surface-panel border border-border-subtle rounded-sm px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label
            htmlFor="ingestion-target-corpus"
            className="text-xs font-semibold text-text-muted uppercase tracking-wider"
          >
            Target Corpus
          </label>
          <select
            id="ingestion-target-corpus"
            aria-label="Target Corpus"
            value={selectValue}
            disabled={!hasAnyTarget}
            onChange={(e) => onSelectTarget(parseTargetValue(e.target.value))}
            className="text-xs px-3 py-1.5 bg-surface-bg border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
          >
            {!hasAnyTarget && <option value="">No writable corpus available</option>}
            {writableTrusts.map((trust) => (
              <option key={trust.id} value={`TRUST:${trust.id}`}>
                {trust.name} (Read/Write)
              </option>
            ))}
            {isAdmin && (
              <option value="ORG_REFERENCE">Org Reference Library (Admin)</option>
            )}
          </select>
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-sm border bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Zero-Egress Pipeline (Local Document Parser + Private Local AI)</span>
        </span>
      </div>

      {isAdmin && (
        <button
          type="button"
          onClick={onToggleEmbeddingPanel}
          aria-expanded={showEmbeddingPanel}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm border transition cursor-pointer ${
            showEmbeddingPanel
              ? 'bg-accent-primary text-accent-primary-fg border-accent-primary'
              : 'bg-surface-card text-text-primary border-border-subtle hover:bg-surface-hover'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>Search Index Model</span>
        </button>
      )}
    </div>
  );
};

interface IngestionUploadPanelProps {
  selectedTarget: IngestionTarget | null;
  scopedDocuments: DocstoreDocument[];
  onUpload: (target: IngestionTarget, formData: FormData) => Promise<void>;
}

const IngestionUploadPanel: React.FC<IngestionUploadPanelProps> = ({
  selectedTarget,
  scopedDocuments,
  onUpload,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [documentFamily, setDocumentFamily] = useState('trust_deed');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [supersedesDocId, setSupersedesDocId] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeCandidates = useMemo(
    () => scopedDocuments.filter((doc) => doc.status !== 'DELETED'),
    [scopedDocuments]
  );

  const handleFileChange = (nextFile: File | null) => {
    if (!nextFile) {
      setFile(null);
      setValidationError(null);
      return;
    }
    const err = validateUploadFile(nextFile);
    if (err) {
      setFile(null);
      setValidationError(err);
      fileInputRef.current!.value = '';
      return;
    }
    setFile(nextFile);
    setValidationError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTarget || !file || !title.trim()) {
      return;
    }
    setIsSubmitting(true);
    setValidationError(null);
    try {
      const formData = buildIngestionFormData({
        file,
        title,
        documentFamily,
        effectiveDate,
        jurisdiction,
        supersedesDocId,
      });
      await onUpload(selectedTarget, formData);
      setFile(null);
      fileInputRef.current!.value = '';
      setTitle('');
      setEffectiveDate('');
      setJurisdiction('');
      setSupersedesDocId('');
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Failed to enqueue document');
    } finally {
      setIsSubmitting(false);
    }
  };

  const canSubmit = Boolean(selectedTarget && file && title.trim() && !isSubmitting);

  return (
    <section
      aria-label="Upload and Enqueue Document"
      className="bg-surface-panel border border-border-subtle rounded-sm p-5 space-y-4"
    >
      <div className="border-b border-border-subtle pb-3">
        <h2 className="font-chancery text-sm font-semibold text-text-primary flex items-center gap-2">
          <FileUp className="w-4 h-4 text-accent-primary" />
          <span>Secure Document Upload</span>
        </h2>
        <p className="text-[11px] text-text-muted mt-0.5">
          Encrypts with envelope KMS and enqueues Private Local AI indexing via Local Document Parser.
        </p>
      </div>

      <form noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        {validationError && (
          <div className="text-xs text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/60 p-2.5 rounded-sm">
            {validationError}
          </div>
        )}

        <div>
          <label htmlFor="ingestion-file" className="block text-xs font-medium text-text-muted mb-1">
            Document File <span className="text-accent-primary">*</span>
          </label>
          <input
            ref={fileInputRef}
            id="ingestion-file"
            type="file"
            accept={UPLOAD_ACCEPT_ATTRIBUTE}
            disabled={!selectedTarget || isSubmitting}
            onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
            className="w-full text-xs text-text-primary file:mr-3 file:py-1.5 file:px-3 file:rounded-sm file:border file:border-border-subtle file:text-xs file:font-semibold file:bg-surface-card file:text-text-primary hover:file:bg-surface-hover"
          />
          {file && (
            <div className="font-tabular text-[11px] text-text-muted mt-1">
              Selected: {file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)
            </div>
          )}
        </div>

        <div>
          <label htmlFor="ingestion-title" className="block text-xs font-medium text-text-muted mb-1">
            Document Title <span className="text-accent-primary">*</span>
          </label>
          <input
            id="ingestion-title"
            type="text"
            value={title}
            disabled={!selectedTarget || isSubmitting}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Restated Trust Deed 2026"
            className="w-full text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary placeholder:text-text-dim focus:outline-none focus:ring-1 focus:ring-accent-primary"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="ingestion-family" className="block text-xs font-medium text-text-muted mb-1">
              Document Family
            </label>
            <select
              id="ingestion-family"
              value={documentFamily}
              disabled={!selectedTarget || isSubmitting}
              onChange={(e) => setDocumentFamily(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
            >
              {DOCUMENT_FAMILY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ingestion-effective-date"
              className="block text-xs font-medium text-text-muted mb-1"
            >
              Effective Date
            </label>
            <input
              id="ingestion-effective-date"
              type="date"
              value={effectiveDate}
              disabled={!selectedTarget || isSubmitting}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full text-xs font-tabular px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="ingestion-jurisdiction"
              className="block text-xs font-medium text-text-muted mb-1"
            >
              Jurisdiction (Optional)
            </label>
            <input
              id="ingestion-jurisdiction"
              type="text"
              value={jurisdiction}
              disabled={!selectedTarget || isSubmitting}
              onChange={(e) => setJurisdiction(e.target.value)}
              placeholder="e.g. Jersey"
              className="w-full text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary placeholder:text-text-dim focus:outline-none focus:ring-1 focus:ring-accent-primary"
            />
          </div>

          <div>
            <label
              htmlFor="ingestion-supersedes"
              className="block text-xs font-medium text-text-muted mb-1"
            >
              Supersedes Document
            </label>
            <select
              id="ingestion-supersedes"
              value={supersedesDocId}
              disabled={!selectedTarget || isSubmitting}
              onChange={(e) => setSupersedesDocId(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
            >
              <option value="">None (New Document)</option>
              {activeCandidates.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {`${doc.title} (v${doc.version})`}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={!canSubmit}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-sm border border-accent-primary bg-accent-primary hover:bg-accent-primary-hover text-accent-primary-fg disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{isSubmitting ? 'Uploading...' : 'Upload & Enqueue'}</span>
        </button>
      </form>
    </section>
  );
};

interface LocalPartialNoticeProps {
  job: IngestionJobItem;
  externalVisionEnabled: boolean;
  onOpenVisionGate: (job: IngestionJobItem) => void;
}

const LocalPartialNotice: React.FC<LocalPartialNoticeProps> = ({
  job,
  externalVisionEnabled,
  onOpenVisionGate,
}) => (
  <div className="border border-amber-300 bg-amber-50/80 dark:border-amber-700/60 dark:bg-amber-950/30 rounded-sm p-2.5 flex flex-wrap items-center justify-between gap-2">
    <div className="space-y-0.5 text-xs text-amber-900 dark:text-amber-200">
      <div className="flex items-center gap-1.5 font-semibold">
        <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 text-amber-600 dark:text-amber-400" />
        <span>Partial — Unreadable Pages Excluded (Local Only)</span>
      </div>
      {!externalVisionEnabled && (
        <p className="text-[11px] text-amber-800 dark:text-amber-300 pl-5">
          External OCR is disabled by your Organization Administrator.
        </p>
      )}
    </div>
    {externalVisionEnabled && (
      <button
        type="button"
        onClick={() => onOpenVisionGate(job)}
        className="px-2.5 py-1 text-[11px] font-semibold rounded-sm border border-amber-700 bg-amber-600 hover:bg-amber-700 text-white transition cursor-pointer"
      >
        Review Egress Gate
      </button>
    )}
  </div>
);

interface IngestionJobCardProps {
  job: IngestionJobItem;
  document?: DocstoreDocument;
  corpusLabel: string;
  externalVisionEnabled: boolean;
  isSubmittingAction: boolean;
  onRetry: (jobId: string) => Promise<void>;
  onOpenVisionGate: (job: IngestionJobItem) => void;
}

const IngestionJobCard: React.FC<IngestionJobCardProps> = ({
  job,
  document,
  corpusLabel,
  externalVisionEnabled,
  isSubmittingAction,
  onRetry,
  onOpenVisionGate,
}) => {
  const progressWidth = getStageProgress(job);
  const progressClass = getProgressBarFillClass(job.status);

  return (
    <article className="bg-surface-card border border-border-subtle rounded-sm p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-semibold text-xs text-text-primary truncate">
            {document?.title ?? job.document_id}
          </span>
          {document?.document_family && (
            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-sm border border-border-subtle bg-surface-panel text-text-muted">
              {formatDocumentFamily(document.document_family)}
            </span>
          )}
        </div>

        <span
          className={`px-2 py-0.5 text-[11px] font-semibold rounded-sm border ${STATUS_BADGE_STYLES[job.status]}`}
        >
          {job.status}
        </span>
      </div>

      <div className="space-y-1">
        <div className="h-1.5 w-full bg-border-subtle rounded-sm overflow-hidden">
          <div
            role="progressbar"
            aria-label="Pipeline progress"
            aria-valuenow={progressWidth}
            aria-valuemin={0}
            aria-valuemax={100}
            className={`h-full transition-all ${progressClass}`}
            style={{ width: `${progressWidth}%` }}
          />
        </div>
        <div className="flex justify-between font-tabular text-[10px] text-text-dim">
          <span>Queue</span>
          <span>Parse</span>
          <span>Embed</span>
          <span>Index</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 font-tabular text-[11px] text-text-muted pt-0.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{corpusLabel}</span>
          {document?.effective_date && <span>Eff: {document.effective_date}</span>}
          <span>{job.chunk_count} chunks</span>
        </div>
        <span>Updated {formatTimestamp(job.updated_at)}</span>
      </div>

      {job.status === 'NEEDS_VISION_APPROVAL' && (
        <div className="border border-amber-300 bg-amber-50 dark:border-amber-700/60 dark:bg-amber-950/40 rounded-sm p-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Local Document Parser detected low text density
              {job.flagged_pages.length > 0 ? (
                <span className="font-tabular"> (pages {job.flagged_pages.join(', ')})</span>
              ) : null}
              .
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenVisionGate(job)}
            className="px-2.5 py-1 text-[11px] font-semibold rounded-sm border border-amber-700 bg-amber-600 hover:bg-amber-700 text-white transition cursor-pointer"
          >
            Review Egress Gate
          </button>
        </div>
      )}

      {job.status === 'LOCAL_ONLY_PARTIAL' && (
        <LocalPartialNotice
          job={job}
          externalVisionEnabled={externalVisionEnabled}
          onOpenVisionGate={onOpenVisionGate}
        />
      )}

      {job.status === 'FAILED' && (
        <div className="border border-rose-300 bg-rose-50 dark:border-rose-800/60 dark:bg-rose-950/40 rounded-sm p-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-rose-800 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{job.error_message || 'Document ingestion failed.'}</span>
          </div>
          <button
            type="button"
            disabled={isSubmittingAction}
            onClick={() => void onRetry(job.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-sm border border-rose-600 bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-50 transition cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Retry</span>
          </button>
        </div>
      )}
    </article>
  );
};

interface IngestionQueueProps {
  jobs: IngestionJobItem[];
  documentsById: Map<string, DocstoreDocument>;
  corpusLabel: string;
  externalVisionEnabled: boolean;
  isLoadingJobs: boolean;
  isSubmittingAction: boolean;
  onRefresh: () => Promise<void>;
  onRetry: (jobId: string) => Promise<void>;
  onOpenVisionGate: (job: IngestionJobItem) => void;
}

const IngestionQueue: React.FC<IngestionQueueProps> = ({
  jobs,
  documentsById,
  corpusLabel,
  externalVisionEnabled,
  isLoadingJobs,
  isSubmittingAction,
  onRefresh,
  onRetry,
  onOpenVisionGate,
}) => {
  return (
    <section
      aria-label="Live Ingestion Queue"
      className="bg-surface-panel border border-border-subtle rounded-sm p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border-subtle pb-3">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="font-chancery text-sm font-semibold text-text-primary">
            Ingestion Queue
          </h2>
          <span className="font-tabular text-[11px] px-2 py-0.5 rounded-sm bg-surface-card border border-border-subtle text-text-muted">
            {jobs.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void onRefresh()}
          disabled={isLoadingJobs}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-sm border border-border-subtle bg-surface-card hover:bg-surface-hover text-text-primary disabled:opacity-50 transition cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${isLoadingJobs ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {jobs.length === 0 ? (
        <div className="text-center py-10 border border-dashed border-border-subtle rounded-sm bg-surface-bg text-xs text-text-muted">
          No ingestion jobs recorded for {corpusLabel} yet.
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <IngestionJobCard
              key={job.id}
              job={job}
              document={documentsById.get(job.document_id)}
              corpusLabel={corpusLabel}
              externalVisionEnabled={externalVisionEnabled}
              isSubmittingAction={isSubmittingAction}
              onRetry={onRetry}
              onOpenVisionGate={onOpenVisionGate}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export const DocumentIngestionView: React.FC = () => {
  const currentUser = useEnterpriseStore((s) => s.currentUser);
  const trusts = useDocStore((s) => s.trusts);
  const trustDocuments = useDocStore((s) => s.trustDocuments);
  const referenceDocuments = useDocStore((s) => s.referenceDocuments);
  const loadTrusts = useDocStore((s) => s.loadTrusts);
  const selectTrust = useDocStore((s) => s.selectTrust);
  const loadReferenceDocuments = useDocStore((s) => s.loadReferenceDocuments);
  const uploadTrustDocument = useDocStore((s) => s.uploadTrustDocument);
  const uploadReferenceDocument = useDocStore((s) => s.uploadReferenceDocument);

  const selectedTarget = useIngestionStore((s) => s.selectedTarget);
  const jobs = useIngestionStore((s) => s.jobs);
  const isLoadingJobs = useIngestionStore((s) => s.isLoadingJobs);
  const isSubmittingAction = useIngestionStore((s) => s.isSubmittingAction);
  const embeddingStatus = useIngestionStore((s) => s.embeddingStatus);
  const error = useIngestionStore((s) => s.error);
  const pollError = useIngestionStore((s) => s.pollError);
  const setSelectedTarget = useIngestionStore((s) => s.setSelectedTarget);
  const fetchJobs = useIngestionStore((s) => s.fetchJobs);
  const retryJob = useIngestionStore((s) => s.retryJob);
  const approveVision = useIngestionStore((s) => s.approveVision);
  const declineVision = useIngestionStore((s) => s.declineVision);
  const fetchEmbeddingStatus = useIngestionStore((s) => s.fetchEmbeddingStatus);
  const startReindex = useIngestionStore((s) => s.startReindex);
  const cutoverProfile = useIngestionStore((s) => s.cutoverProfile);
  const clearError = useIngestionStore((s) => s.clearError);
  const clearPollError = useIngestionStore((s) => s.clearPollError);

  const [showEmbeddingPanel, setShowEmbeddingPanel] = useState(false);
  const [visionModalJob, setVisionModalJob] = useState<IngestionJobItem | null>(null);
  const [externalVisionEnabled, setExternalVisionEnabled] = useState(false);
  const [externalVisionModel, setExternalVisionModel] = useState<string | null>(null);
  const [trustsInitialized, setTrustsInitialized] = useState(trusts.length > 0);

  const isAdmin = currentUser?.role === 'admin';
  const writableTrusts = useMemo(
    () => trusts.filter((trust) => trust.permission === 'READ_WRITE'),
    [trusts]
  );

  useEffect(() => {
    let active = true;
    void loadTrusts().finally(() => {
      if (active) {
        setTrustsInitialized(true);
      }
    });
    enterpriseApi
      .getLlmStatus()
      .then((llmStatus) => {
        if (active) {
          setExternalVisionEnabled(
            Boolean(llmStatus.gemini_configured && llmStatus.allow_gemini_vision_fallback)
          );
          setExternalVisionModel(llmStatus.gemini_model ?? null);
        }
      })
      .catch(() => {
        if (active) {
          setExternalVisionEnabled(false);
          setExternalVisionModel(null);
        }
      });
    return () => {
      active = false;
    };
  }, [loadTrusts]);

  useEffect(() => {
    if (!trustsInitialized) {
      return;
    }
    if (!isTargetAllowed(selectedTarget, writableTrusts, isAdmin)) {
      setSelectedTarget(computeDefaultTarget(writableTrusts, isAdmin));
    }
  }, [trustsInitialized, selectedTarget, writableTrusts, isAdmin, setSelectedTarget]);

  useEffect(() => {
    if (!selectedTarget) {
      return;
    }
    void fetchJobs(selectedTarget);
    if (selectedTarget.kind === 'TRUST') {
      void selectTrust(selectedTarget.trustId);
    } else {
      void loadReferenceDocuments();
    }
  }, [selectedTarget, fetchJobs, selectTrust, loadReferenceDocuments]);

  const activePolling = hasActiveJobs(jobs);

  useEffect(() => {
    if (!selectedTarget || !activePolling) {
      return;
    }
    const intervalId = window.setInterval(() => {
      void fetchJobs(selectedTarget);
    }, POLLING_INTERVAL_MS);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [selectedTarget, activePolling, fetchJobs]);

  useEffect(() => {
    if (isAdmin && showEmbeddingPanel) {
      void fetchEmbeddingStatus();
    }
  }, [isAdmin, showEmbeddingPanel, fetchEmbeddingStatus]);

  const scopedDocuments =
    selectedTarget?.kind === 'ORG_REFERENCE' ? referenceDocuments : trustDocuments;

  const documentsById = useMemo(
    () => new Map(scopedDocuments.map((doc) => [doc.id, doc])),
    [scopedDocuments]
  );

  const corpusLabel = useMemo(() => {
    if (!selectedTarget) {
      return 'No Target';
    }
    if (selectedTarget.kind === 'ORG_REFERENCE') {
      return 'Org Reference Library';
    }
    const match = writableTrusts.find((t) => t.id === selectedTarget.trustId);
    return match ? match.name : selectedTarget.trustId;
  }, [selectedTarget, writableTrusts]);

  const handleUpload = useCallback(
    async (target: IngestionTarget, formData: FormData) => {
      if (target.kind === 'TRUST') {
        await uploadTrustDocument(target.trustId, formData);
      } else {
        await uploadReferenceDocument(formData);
      }
      await fetchJobs(target);
    },
    [uploadTrustDocument, uploadReferenceDocument, fetchJobs]
  );

  const handleOpenVisionGate = (job: IngestionJobItem) => {
    clearError();
    setVisionModalJob(job);
  };

  const handleCloseVisionGate = () => {
    clearError();
    setVisionModalJob(null);
  };

  const handleApproveVision = async (jobId: string) => {
    try {
      await approveVision(jobId);
      setVisionModalJob(null);
    } catch {
      // Error is captured in useIngestionStore and displayed inside VisionApprovalModal
    }
  };

  const handleDeclineVision = async (jobId: string) => {
    try {
      await declineVision(jobId);
      setVisionModalJob(null);
    } catch {
      // Error is captured in useIngestionStore and displayed inside VisionApprovalModal
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      await retryJob(jobId);
    } catch {
      // Error is captured in useIngestionStore and displayed in the page error banner
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-chancery text-xl font-bold text-text-primary">Document Ingestion</h1>
        <p className="text-xs text-text-muted mt-0.5">
          Zero-egress fiduciary document parsing, chunking, and Private Local AI vector indexing
        </p>
      </div>

      <IngestionSecurityBar
        writableTrusts={writableTrusts}
        isAdmin={isAdmin}
        selectedTarget={selectedTarget}
        showEmbeddingPanel={showEmbeddingPanel}
        onSelectTarget={setSelectedTarget}
        onToggleEmbeddingPanel={() => {
          clearError();
          setShowEmbeddingPanel((prev) => !prev);
        }}
      />

      {pollError && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 p-3 rounded-sm"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 text-amber-600 dark:text-amber-400" />
            <span>Live queue sync interrupted: {pollError}. Retrying automatically…</span>
          </div>
          <button
            type="button"
            onClick={clearPollError}
            aria-label="Dismiss sync warning"
            className="text-amber-800 hover:text-amber-950 dark:text-amber-300 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 text-xs text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/60 p-3 rounded-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={clearError}
            aria-label="Dismiss error"
            className="text-rose-700 hover:text-rose-900 dark:text-rose-400 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {isAdmin && showEmbeddingPanel && (
        <EmbeddingProfilePanel
          status={embeddingStatus}
          isSubmitting={isSubmittingAction}
          error={error}
          onRefresh={fetchEmbeddingStatus}
          onStartReindex={startReindex}
          onCutover={cutoverProfile}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5">
          <IngestionUploadPanel
            selectedTarget={selectedTarget}
            scopedDocuments={scopedDocuments}
            onUpload={handleUpload}
          />
        </div>
        <div className="lg:col-span-7">
          <IngestionQueue
            jobs={jobs}
            documentsById={documentsById}
            corpusLabel={corpusLabel}
            externalVisionEnabled={externalVisionEnabled}
            isLoadingJobs={isLoadingJobs}
            isSubmittingAction={isSubmittingAction}
            onRefresh={() => fetchJobs(selectedTarget)}
            onRetry={handleRetryJob}
            onOpenVisionGate={handleOpenVisionGate}
          />
        </div>
      </div>

      <VisionApprovalModal
        isOpen={Boolean(visionModalJob)}
        job={visionModalJob}
        documentTitle={visionModalJob ? documentsById.get(visionModalJob.document_id)?.title : undefined}
        externalVisionEnabled={externalVisionEnabled}
        externalVisionModel={externalVisionModel}
        isSubmitting={isSubmittingAction}
        error={error}
        onClose={handleCloseVisionGate}
        onApprove={handleApproveVision}
        onDecline={handleDeclineVision}
      />
    </div>
  );
};
