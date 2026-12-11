/**
 * Accessible Permanent Document Deletion Confirmation Modal.
 * Adheres strictly to Sovereign Chancery styling, Rule 4 (< 15 complexity), and Rule 5 (zero regex).
 */

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useAccessibleModal } from '../common/useAccessibleModal';
import type { DocstoreDocument } from '../../types/docstore';

export interface DeleteDocumentModalProps {
  document: DocstoreDocument | null;
  onClose: () => void;
  onConfirm: (doc: DocstoreDocument) => Promise<void>;
}

function getDeleteErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Failed to delete document';
}

export const DeleteDocumentModal: React.FC<DeleteDocumentModalProps> = ({
  document,
  onClose,
  onConfirm,
}) => {
  const isOpen = Boolean(document);
  const { modalRef } = useAccessibleModal({ isOpen, onClose });
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsDeleting(false);
    setError(null);
  }, [document]);

  if (!document) {
    return null;
  }

  const hasLineageImpact =
    document.status === 'ACTIVE' || Boolean(document.supersedes_doc_id);
  const statusClass =
    document.status === 'ACTIVE'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50'
      : 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/50';

  const handleConfirm = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await onConfirm(document);
      onClose();
    } catch (err) {
      setError(getDeleteErrorMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-document-modal-title"
        className="bg-surface-panel border border-border-subtle rounded-sm shadow-2xl w-full max-w-md overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border-subtle">
          <h2
            id="delete-document-modal-title"
            className="font-chancery text-base font-semibold text-text-primary flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <span>Confirm Permanent Document Deletion</span>
          </h2>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            aria-label="Close delete confirmation dialog"
            className="p-1 rounded-sm text-text-muted hover:text-text-primary disabled:opacity-50 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="bg-surface-card border border-border-subtle rounded-sm p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-text-primary">{document.title}</span>
              <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-sm border ${statusClass}`}>
                {document.status}
              </span>
            </div>
            <div className="font-tabular text-[11px] text-text-muted flex flex-wrap gap-x-4 gap-y-1">
              <span className="font-mono">{document.filename}</span>
              <span className="font-mono">v{document.version}</span>
            </div>
          </div>

          {hasLineageImpact ? (
            <div className="border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200 rounded-sm p-3 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Active / Lineage Warning</span>
              </div>
              <p className="leading-relaxed">
                Deleting this instrument permanently erases its encrypted file, removes all search
                index chunks, and breaks supersession lineage. This action cannot be undone.
              </p>
            </div>
          ) : (
            <p className="text-text-muted leading-relaxed">
              This permanently deletes the encrypted document file and removes its search index
              chunks from the vault. This action cannot be undone.
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="text-xs text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/60 p-2.5 rounded-sm"
            >
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-border-subtle bg-surface-bg">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold rounded-sm border border-border-strong bg-surface-panel hover:bg-surface-hover text-text-primary disabled:opacity-50 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => void handleConfirm()}
            className="px-3.5 py-2 text-xs font-semibold rounded-sm border border-rose-700 bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {isDeleting ? 'Deleting...' : 'Confirm Permanent Delete'}
          </button>
        </div>
      </div>
    </div>
  );
};
