/**
 * Accessible Per-Document External OCR Egress Gate Modal.
 * Adheres strictly to Sovereign Chancery styling, Rule 4 (< 15 complexity), and Rule 5.
 */

import React from 'react';
import { AlertTriangle, FileWarning, Lock, ShieldAlert, X } from 'lucide-react';
import { useAccessibleModal } from '../common/useAccessibleModal';
import type { IngestionJobItem } from '../../types/ingestion';

export interface VisionApprovalModalProps {
  isOpen: boolean;
  job: IngestionJobItem | null;
  documentTitle?: string;
  externalVisionEnabled: boolean;
  externalVisionModel?: string | null;
  isSubmitting?: boolean;
  error?: string | null;
  onClose: () => void;
  onApprove: (jobId: string) => Promise<void>;
  onDecline: (jobId: string) => Promise<void>;
}

function formatFlaggedPages(flaggedPages: number[]): string {
  if (flaggedPages.length === 0) {
    return 'All / unspecified pages';
  }
  return `Pages ${flaggedPages.join(', ')}`;
}

export const VisionApprovalModal: React.FC<VisionApprovalModalProps> = ({
  isOpen,
  job,
  documentTitle,
  externalVisionEnabled,
  externalVisionModel,
  isSubmitting = false,
  error = null,
  onClose,
  onApprove,
  onDecline,
}) => {
  const { modalRef } = useAccessibleModal({ isOpen, onClose });

  if (!isOpen || !job) {
    return null;
  }

  const displayTitle = documentTitle || job.document_id;
  const providerLabel = externalVisionModel
    ? `Gemini Vision (${externalVisionModel})`
    : 'Gemini Vision';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vision-approval-modal-title"
        className="bg-surface-panel border border-border-subtle rounded-sm shadow-2xl w-full max-w-lg overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border-subtle">
          <h2
            id="vision-approval-modal-title"
            className="font-chancery text-base font-semibold text-text-primary flex items-center gap-2"
          >
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Per-Document External OCR Egress Gate</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close egress gate dialog"
            className="p-1 rounded-sm text-text-muted hover:text-text-primary transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="bg-surface-card border border-border-subtle rounded-sm p-3 space-y-1.5">
            <div className="font-semibold text-text-primary">{displayTitle}</div>
            <div className="font-tabular text-[11px] text-text-muted flex flex-wrap gap-x-4 gap-y-1">
              <span>Document ID: {job.document_id}</span>
              <span>Job ID: {job.id}</span>
            </div>
          </div>

          <div className="bg-surface-bg border border-border-subtle rounded-sm p-3 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-text-primary">
              <FileWarning className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Local Docling Scan Diagnostic</span>
            </div>
            <p className="text-text-muted leading-relaxed">
              Local zero-egress parsing detected low text density or handwritten/degraded scan
              regions. Flagged pages:{' '}
              <span className="font-tabular font-semibold text-text-primary">
                {formatFlaggedPages(job.flagged_pages)}
              </span>
              .
            </p>
          </div>

          {externalVisionEnabled ? (
            <div className="border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200 rounded-sm p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                <span>External Egress Warning — {providerLabel}</span>
              </div>
              <p className="leading-relaxed">
                Approving this gate sends only this single document&apos;s pages to{' '}
                <span className="font-semibold">{providerLabel}</span> outside the local
                zero-egress boundary. This approval is permanently recorded in the organization
                audit log.
              </p>
            </div>
          ) : (
            <div className="border border-border-strong bg-surface-card text-text-muted rounded-sm p-3 flex items-start gap-2">
              <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                External Vision OCR is disabled by your Organization Administrator. Re-upload a
                clearer scan or contact an Admin.
              </p>
            </div>
          )}

          {error && (
            <div className="text-xs text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/60 p-2.5 rounded-sm">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-border-subtle bg-surface-bg">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void onDecline(job.id)}
            className="px-3.5 py-2 text-xs font-semibold rounded-sm border border-border-strong bg-surface-panel hover:bg-surface-hover text-text-primary disabled:opacity-50 transition cursor-pointer"
          >
            Keep Local Only
          </button>
          <button
            type="button"
            disabled={!externalVisionEnabled || isSubmitting}
            onClick={() => void onApprove(job.id)}
            className="px-3.5 py-2 text-xs font-semibold rounded-sm border border-accent-primary bg-accent-primary hover:bg-accent-primary-hover text-accent-primary-fg disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
          >
            Approve External OCR (Logged)
          </button>
        </div>
      </div>
    </div>
  );
};
