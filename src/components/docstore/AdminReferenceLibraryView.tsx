/**
 * Organization Reference Library View (Admin write/delete, org-wide read preview).
 * Adheres strictly to Rule 4 (cognitive complexity < 15).
 */

import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Eye, FileText, Trash2, Upload } from 'lucide-react';
import { getReferenceDocumentContentUrl } from '../../services/docstoreApi';
import { useDocStore } from '../../store/useDocStore';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import type { DocstoreDocument } from '../../types/docstore';
import { formatDocumentFamily } from '../../utils/documentFamilies';
import { DeleteDocumentModal } from './DeleteDocumentModal';
import { DocumentStatusBadge } from './DocumentStatusBadge';
import { DocumentUploadDrawer } from './DocumentUploadDrawer';
import { SandboxedDocumentViewer } from './SandboxedDocumentViewer';

interface ReferenceDocumentRowProps {
  doc: DocstoreDocument;
  isAdmin: boolean;
  onPreview: (doc: DocstoreDocument) => void;
  onDelete: (doc: DocstoreDocument) => void;
}

const ReferenceDocumentRow: React.FC<ReferenceDocumentRowProps> = ({
  doc,
  isAdmin,
  onPreview,
  onDelete,
}) => {
  return (
    <tr className="border-b border-border-subtle hover:bg-surface-hover transition">
      <td className="px-4 py-3">
        <div className="font-semibold text-xs text-text-primary flex items-center gap-2">
          <FileText className="w-3.5 h-3.5 text-accent-primary flex-shrink-0" />
          <span>{doc.title}</span>
        </div>
        <div className="text-[11px] text-text-dim font-mono">{doc.filename}</div>
      </td>
      <td className="px-4 py-3 text-xs text-text-muted">
        {formatDocumentFamily(doc.document_family)}
      </td>
      <td className="px-4 py-3 text-xs text-text-muted font-tabular">
        {doc.effective_date || '—'}
      </td>
      <td className="px-4 py-3 text-xs text-text-dim font-mono">v{doc.version}</td>
      <td className="px-4 py-3">
        <DocumentStatusBadge status={doc.status} />
      </td>
      <td className="px-4 py-3 text-right">
        <div className="inline-flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onPreview(doc)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-sm bg-accent-primary hover:bg-accent-primary-hover text-accent-primary-fg cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview</span>
          </button>

          {isAdmin && (
            <>
              <span aria-hidden="true" className="h-4 w-px bg-border-subtle" />
              <button
                type="button"
                onClick={() => onDelete(doc)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-300 dark:text-rose-400 dark:bg-rose-950/20 dark:border-rose-900/50 rounded-sm cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
};

export const AdminReferenceLibraryView: React.FC = () => {
  const currentUser = useEnterpriseStore((state) => state.currentUser);
  const referenceDocuments = useDocStore((state) => state.referenceDocuments);
  const error = useDocStore((state) => state.error);
  const loadReferenceDocuments = useDocStore((state) => state.loadReferenceDocuments);
  const uploadReferenceDocument = useDocStore((state) => state.uploadReferenceDocument);
  const deleteReferenceDocument = useDocStore((state) => state.deleteReferenceDocument);

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocstoreDocument | null>(null);
  const [deleteTargetDoc, setDeleteTargetDoc] = useState<DocstoreDocument | null>(null);
  const hasLoadedRef = useRef(false);

  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    if (hasLoadedRef.current) {
      return;
    }
    hasLoadedRef.current = true;
    if (useDocStore.getState().referenceDocuments.length === 0) {
      void loadReferenceDocuments();
    }
  }, [loadReferenceDocuments]);

  const previewUrl = previewDoc ? getReferenceDocumentContentUrl(previewDoc.id) : null;

  return (
    <div className="space-y-4">
      {error && (
        <div className="text-xs text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 p-3 rounded-sm">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-chancery text-lg font-bold text-text-primary flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-accent-primary" />
            <span>Organization Reference Library</span>
          </h2>
          <p className="text-xs text-text-muted">
            Firm-wide statutory precedents, regulatory guidance, and standard policies
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-accent-primary hover:bg-accent-primary-hover text-accent-primary-fg border border-accent-primary cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Reference Document</span>
          </button>
        )}
      </div>

      {referenceDocuments.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-border-subtle rounded-sm bg-surface-panel/50 text-xs text-text-muted">
          No organization reference documents uploaded yet.
        </div>
      ) : (
        <div className="border border-border-subtle rounded-sm overflow-hidden bg-surface-panel shadow-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-card border-b border-border-subtle text-text-muted text-xs font-semibold uppercase tracking-wider">
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Family</th>
                <th className="px-4 py-3">Effective Date</th>
                <th className="px-4 py-3">Version</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {referenceDocuments.map((doc) => (
                <ReferenceDocumentRow
                  key={doc.id}
                  doc={doc}
                  isAdmin={isAdmin}
                  onPreview={setPreviewDoc}
                  onDelete={setDeleteTargetDoc}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {isAdmin && (
        <>
          <DocumentUploadDrawer
            isOpen={isUploadOpen}
            onClose={() => setIsUploadOpen(false)}
            activeTrustId={null}
            documents={referenceDocuments}
            corpusLabel="Reference Document"
            onUpload={async (formData) => {
              await uploadReferenceDocument(formData);
            }}
          />

          <DeleteDocumentModal
            document={deleteTargetDoc}
            onClose={() => setDeleteTargetDoc(null)}
            onConfirm={async (doc) => {
              await deleteReferenceDocument(doc.id);
            }}
          />
        </>
      )}

      <SandboxedDocumentViewer
        document={previewDoc}
        documents={referenceDocuments}
        contentUrl={previewUrl}
        onClose={() => setPreviewDoc(null)}
        onSelectDocument={setPreviewDoc}
      />
    </div>
  );
};
