/**
 * Document Upload Drawer enforcing required metadata and strictly scoped Supersedes lineage selection.
 * Adheres strictly to Rule 4 (cognitive complexity < 15).
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Upload, X } from 'lucide-react';
import type { DocstoreDocument } from '../../types/docstore';
import { useAccessibleModal } from '../common/useAccessibleModal';

const DOCUMENT_FAMILY_OPTIONS = [
  { value: 'trust_deed', label: 'Trust Deed' },
  { value: 'deed_of_variation', label: 'Deed of Variation' },
  { value: 'minutes', label: 'Minutes & Resolutions' },
  { value: 'correspondence', label: 'Correspondence' },
  { value: 'general', label: 'General' },
] as const;

export interface DocumentUploadDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTrustId: string | null;
  documents: DocstoreDocument[];
  onUpload: (formData: FormData) => Promise<void>;
  corpusLabel?: string;
}

function filterSupersessionCandidates(
  documents: DocstoreDocument[],
  activeTrustId: string | null
): DocstoreDocument[] {
  return documents.filter((doc) => {
    if (doc.status === 'DELETED') {
      return false;
    }
    if (activeTrustId !== null) {
      return doc.trust_id === activeTrustId;
    }
    return doc.corpus_type === 'ORG_REFERENCE' && doc.trust_id === null;
  });
}

function buildUploadFormData(fields: {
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
  formData.append('effective_date', fields.effectiveDate);
  if (fields.jurisdiction.trim()) {
    formData.append('jurisdiction', fields.jurisdiction.trim());
  }
  if (fields.supersedesDocId) {
    formData.append('supersedes_doc_id', fields.supersedesDocId);
  }
  return formData;
}

export const DocumentUploadDrawer: React.FC<DocumentUploadDrawerProps> = ({
  isOpen,
  onClose,
  activeTrustId,
  documents,
  onUpload,
  corpusLabel = 'Trust Document',
}) => {
  const { modalRef } = useAccessibleModal({ isOpen, onClose });
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [documentFamily, setDocumentFamily] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [supersedesDocId, setSupersedesDocId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setFile(null);
      setTitle('');
      setDocumentFamily('');
      setEffectiveDate('');
      setJurisdiction('');
      setSupersedesDocId('');
      setError(null);
      setIsSubmitting(false);
    }
  }, [isOpen]);

  const scopedCandidates = useMemo(
    () => filterSupersessionCandidates(documents, activeTrustId),
    [documents, activeTrustId]
  );

  if (!isOpen) {
    return null;
  }

  const isFormValid = Boolean(file && title.trim() && documentFamily && effectiveDate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !isFormValid) {
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const formData = buildUploadFormData({
        file,
        title,
        documentFamily,
        effectiveDate,
        jurisdiction,
        supersedesDocId,
      });
      await onUpload(formData);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload document');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-drawer-title"
        className="w-full max-w-md h-full bg-surface-panel border-l border-border-subtle shadow-2xl flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2
            id="upload-drawer-title"
            className="font-chancery text-base font-semibold text-text-primary flex items-center gap-2"
          >
            <Upload className="w-4 h-4 text-accent-primary" />
            <span>Upload {corpusLabel}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload drawer"
            className="p-1 rounded-sm text-text-muted hover:text-text-primary transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="text-xs text-rose-800 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/50 p-2.5 rounded-sm">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="doc-upload-file"
              className="block text-xs font-medium text-text-muted mb-1"
            >
              Document File <span className="text-accent-primary">*</span>
            </label>
            <input
              id="doc-upload-file"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.docx,.txt"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full text-xs text-text-primary file:mr-3 file:py-1.5 file:px-3 file:rounded-sm file:border file:border-border-subtle file:text-xs file:font-semibold file:bg-surface-card file:text-text-primary hover:file:bg-surface-hover"
              required
            />
          </div>

          <div>
            <label
              htmlFor="doc-upload-title"
              className="block text-xs font-medium text-text-muted mb-1"
            >
              Title <span className="text-accent-primary">*</span>
            </label>
            <input
              id="doc-upload-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Deed of Variation 2026"
              className="w-full text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary placeholder:text-text-dim focus:outline-none focus:ring-1 focus:ring-accent-primary"
              required
            />
          </div>

          <div>
            <label
              htmlFor="doc-upload-family"
              className="block text-xs font-medium text-text-muted mb-1"
            >
              Document Family <span className="text-accent-primary">*</span>
            </label>
            <select
              id="doc-upload-family"
              value={documentFamily}
              onChange={(e) => setDocumentFamily(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
              required
            >
              <option value="">Select document family...</option>
              {DOCUMENT_FAMILY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="doc-upload-effective-date"
              className="block text-xs font-medium text-text-muted mb-1"
            >
              Effective Date <span className="text-accent-primary">*</span>
            </label>
            <input
              id="doc-upload-effective-date"
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
              required
            />
          </div>

          <div>
            <label
              htmlFor="doc-upload-jurisdiction"
              className="block text-xs font-medium text-text-muted mb-1"
            >
              Jurisdiction (Optional)
            </label>
            <input
              id="doc-upload-jurisdiction"
              type="text"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              placeholder="e.g. Jersey, Cayman Islands"
              className="w-full text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary placeholder:text-text-dim focus:outline-none focus:ring-1 focus:ring-accent-primary"
            />
          </div>

          <div>
            <label
              htmlFor="doc-upload-supersedes"
              className="block text-xs font-medium text-text-muted mb-1"
            >
              Supersedes (Optional)
            </label>
            <select
              id="doc-upload-supersedes"
              value={supersedesDocId}
              onChange={(e) => setSupersedesDocId(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
            >
              <option value="">None (New Document)</option>
              {scopedCandidates.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {`${doc.title} (v${doc.version})`}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-subtle">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-text-muted hover:text-text-primary transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isFormValid || isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-accent-primary-fg bg-accent-primary hover:bg-accent-primary-hover rounded-sm disabled:opacity-50 transition cursor-pointer border border-accent-primary"
            >
              {isSubmitting ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
