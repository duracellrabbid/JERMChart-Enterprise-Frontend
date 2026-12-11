/**
 * Accessible External LLM (Google Gemini) Q&A Egress Confirmation Modal.
 * Adheres strictly to Sovereign Chancery styling, Rule 4 (< 15 complexity), and Rule 5 (zero regex).
 */

import React from 'react';
import { AlertTriangle, ShieldAlert, X } from 'lucide-react';
import { useAccessibleModal } from '../common/useAccessibleModal';

export interface ExternalLlmConfirmModalProps {
  isOpen: boolean;
  scopeLabel: string;
  questionPreview: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ExternalLlmConfirmModal: React.FC<ExternalLlmConfirmModalProps> = ({
  isOpen,
  scopeLabel,
  questionPreview,
  onCancel,
  onConfirm,
}) => {
  const { modalRef } = useAccessibleModal({ isOpen, onClose: onCancel });

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="external-llm-confirm-modal-title"
        className="bg-surface-panel border border-border-subtle rounded-sm shadow-2xl w-full max-w-lg overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border-subtle">
          <h2
            id="external-llm-confirm-modal-title"
            className="font-chancery text-base font-semibold text-text-primary flex items-center gap-2"
          >
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>External LLM Egress Confirmation</span>
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel external LLM confirmation"
            className="p-1 rounded-sm text-text-muted hover:text-text-primary transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="bg-surface-card border border-border-subtle rounded-sm p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-text-muted">Target Scope</span>
              <span className="font-semibold text-text-primary">{scopeLabel}</span>
            </div>
            <div className="space-y-1">
              <div className="text-[11px] font-medium text-text-muted">Question Preview</div>
              <p className="text-xs text-text-primary bg-surface-bg border border-border-subtle rounded-sm p-2 whitespace-pre-wrap break-words">
                {questionPreview}
              </p>
            </div>
          </div>

          <div className="border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200 rounded-sm p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Leaving Local Zero-Egress Boundary — Google Gemini</span>
            </div>
            <p className="leading-relaxed">
              Approving this Q&amp;A dispatch sends your question and retrieved context from{' '}
              <span className="font-semibold">{scopeLabel}</span> outside the local zero-egress
              boundary to Google Gemini. This request is permanently recorded in the
              organization&apos;s audit log.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-border-subtle bg-surface-bg">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 text-xs font-semibold rounded-sm border border-border-strong bg-surface-panel hover:bg-surface-hover text-text-primary transition cursor-pointer"
          >
            Cancel (Keep Local)
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-3.5 py-2 text-xs font-semibold rounded-sm border border-accent-primary bg-accent-primary hover:bg-accent-primary-hover text-accent-primary-fg transition cursor-pointer"
          >
            Approve External Q&amp;A (Logged)
          </button>
        </div>
      </div>
    </div>
  );
};
