/**
 * Trust Workspace View with Trust selector, RBAC-gated upload/delete, and Sandboxed Viewer.
 * Adheres strictly to Rule 4 (cognitive complexity < 15).
 */

import React, { useEffect, useRef, useState } from 'react';
import { Eye, FileText, FolderLock, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { getTrustDocumentContentUrl } from '../../services/docstoreApi';
import { useDocStore } from '../../store/useDocStore';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import type { DocstoreDocument, TrustSummary } from '../../types/docstore';
import { DeleteDocumentModal } from './DeleteDocumentModal';
import { DocumentUploadDrawer } from './DocumentUploadDrawer';
import { SandboxedDocumentViewer } from './SandboxedDocumentViewer';

function StatusBadge({ status }: { status: DocstoreDocument['status'] }) {
  const styles =
    status === 'SUPERSEDED'
      ? 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/50'
      : 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50';
  return (
    <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-sm border ${styles}`}>
      {status}
    </span>
  );
}

interface TrustSelectorSidebarProps {
  trusts: TrustSummary[];
  selectedTrustId: string | null;
  isAdmin: boolean;
  onSelectTrust: (trustId: string) => void;
  onCreateTrust: (name: string) => Promise<void>;
}

const TrustSelectorSidebar: React.FC<TrustSelectorSidebarProps> = ({
  trusts,
  selectedTrustId,
  isAdmin,
  onSelectTrust,
  onCreateTrust,
}) => {
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTrustName, setNewTrustName] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTrustName.trim()) {
      return;
    }
    try {
      await onCreateTrust(newTrustName.trim());
      setNewTrustName('');
      setShowNewForm(false);
    } catch {
      // Error captured in useDocStore.error
    }
  };

  return (
    <aside className="w-full lg:w-64 flex-shrink-0 border border-border-subtle rounded-sm bg-surface-panel p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-chancery text-sm font-semibold text-text-primary flex items-center gap-1.5">
          <FolderLock className="w-4 h-4 text-accent-primary" />
          <span>Trusts</span>
        </h2>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowNewForm((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-sm border border-border-subtle bg-surface-card hover:bg-surface-hover text-text-primary cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>New Trust</span>
          </button>
        )}
      </div>

      {showNewForm && (
        <form onSubmit={handleCreate} className="space-y-2 pt-1 pb-2 border-b border-border-subtle">
          <input
            type="text"
            value={newTrustName}
            onChange={(e) => setNewTrustName(e.target.value)}
            placeholder="Trust name..."
            aria-label="New trust name"
            className="w-full text-xs px-2.5 py-1.5 bg-surface-bg border border-border-strong rounded-sm text-text-primary"
          />
          <button
            type="submit"
            disabled={!newTrustName.trim()}
            className="w-full py-1.5 text-xs font-semibold rounded-sm bg-accent-primary text-accent-primary-fg disabled:opacity-50 cursor-pointer"
          >
            Create Trust
          </button>
        </form>
      )}

      <div className="space-y-1.5">
        {trusts.length === 0 ? (
          <p className="text-xs text-text-muted">No trusts assigned.</p>
        ) : (
          trusts.map((trust) => {
            const isSelected = trust.id === selectedTrustId;
            return (
              <button
                key={trust.id}
                type="button"
                onClick={() => onSelectTrust(trust.id)}
                className={`w-full text-left px-3 py-2 rounded-sm border text-xs transition cursor-pointer ${
                  isSelected
                    ? 'bg-amber-50/70 dark:bg-amber-950/30 border-accent-primary text-text-primary font-semibold'
                    : 'bg-surface-bg border-border-subtle hover:bg-surface-hover text-text-muted'
                }`}
              >
                <div className="truncate">{trust.name}</div>
                <div className="text-[10px] text-text-dim mt-0.5">
                  {trust.permission === 'READ_WRITE' ? 'Read/Write' : 'Read-Only'}
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
};

interface TrustDocumentRowProps {
  doc: DocstoreDocument;
  canWrite: boolean;
  onPreview: (doc: DocstoreDocument) => void;
  onDelete: (doc: DocstoreDocument) => void;
}

const TrustDocumentRow: React.FC<TrustDocumentRowProps> = ({
  doc,
  canWrite,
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
      <td className="px-4 py-3 text-xs text-text-muted">{doc.document_family}</td>
      <td className="px-4 py-3 text-xs text-text-muted font-tabular">
        {doc.effective_date || '—'}
      </td>
      <td className="px-4 py-3 text-xs text-text-dim font-mono">v{doc.version}</td>
      <td className="px-4 py-3">
        <StatusBadge status={doc.status} />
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

          {canWrite && (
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

interface TrustDocumentsPanelProps {
  loading: boolean;
  activeTrust: TrustSummary | null;
  trustDocuments: DocstoreDocument[];
  canWrite: boolean;
  onPreview: (trustId: string, doc: DocstoreDocument) => void;
  onRequestDelete: (doc: DocstoreDocument) => void;
}

const TrustDocumentsPanel: React.FC<TrustDocumentsPanelProps> = ({
  loading,
  activeTrust,
  trustDocuments,
  canWrite,
  onPreview,
  onRequestDelete,
}) => {
  if (!activeTrust) {
    return (
      <div className="text-center py-12 border border-dashed border-border-subtle rounded-sm bg-surface-panel/50 text-xs text-text-muted">
        No documents stored in this trust vault yet.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 border border-border-subtle rounded-sm bg-surface-panel/50 text-xs text-text-muted">
        <Loader2 className="w-4 h-4 animate-spin text-accent-primary" />
        <span>Loading trust documents...</span>
      </div>
    );
  }

  if (trustDocuments.length === 0) {
    return (
      <div className="text-center py-12 border border-dashed border-border-subtle rounded-sm bg-surface-panel/50 text-xs text-text-muted">
        No documents stored in this trust vault yet.
      </div>
    );
  }

  return (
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
          {trustDocuments.map((doc) => (
            <TrustDocumentRow
              key={doc.id}
              doc={doc}
              canWrite={canWrite}
              onPreview={(d) => onPreview(activeTrust.id, d)}
              onDelete={onRequestDelete}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const TrustWorkspaceView: React.FC = () => {
  const currentUser = useEnterpriseStore((state) => state.currentUser);
  const trusts = useDocStore((state) => state.trusts);
  const selectedTrustId = useDocStore((state) => state.selectedTrustId);
  const trustDocuments = useDocStore((state) => state.trustDocuments);
  const lineage = useDocStore((state) => state.lineage);
  const loading = useDocStore((state) => state.loading);
  const error = useDocStore((state) => state.error);
  const loadTrusts = useDocStore((state) => state.loadTrusts);
  const selectTrust = useDocStore((state) => state.selectTrust);
  const createTrust = useDocStore((state) => state.createTrust);
  const uploadTrustDocument = useDocStore((state) => state.uploadTrustDocument);
  const deleteTrustDocument = useDocStore((state) => state.deleteTrustDocument);
  const loadLineage = useDocStore((state) => state.loadLineage);

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocstoreDocument | null>(null);
  const [deleteTargetDoc, setDeleteTargetDoc] = useState<DocstoreDocument | null>(null);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    if (hasLoadedRef.current) {
      return;
    }
    hasLoadedRef.current = true;
    if (useDocStore.getState().trusts.length === 0) {
      void loadTrusts();
    }
  }, [loadTrusts]);

  const activeTrust = trusts.find((t) => t.id === selectedTrustId) ?? trusts[0] ?? null;
  const isAdmin = currentUser?.role === 'admin';
  const canWrite = Boolean(activeTrust && (isAdmin || activeTrust.permission === 'READ_WRITE'));

  const handleSelectTrust = (trustId: string) => {
    setPreviewDoc(null);
    setDeleteTargetDoc(null);
    void selectTrust(trustId);
  };

  const handleOpenPreview = (trustId: string, doc: DocstoreDocument) => {
    setPreviewDoc(doc);
    void loadLineage(trustId, doc.id);
  };

  const previewUrl =
    previewDoc && activeTrust
      ? getTrustDocumentContentUrl(activeTrust.id, previewDoc.id)
      : null;

  return (
    <div className="space-y-4">
      {error && (
        <div className="text-xs text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 p-3 rounded-sm">
          {error}
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        <TrustSelectorSidebar
          trusts={trusts}
          selectedTrustId={activeTrust?.id ?? null}
          isAdmin={isAdmin}
          onSelectTrust={handleSelectTrust}
          onCreateTrust={async (name) => {
            await createTrust({ name });
          }}
        />

        <div className="flex-1 min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-chancery text-lg font-bold text-text-primary">
                {activeTrust ? activeTrust.name : 'Trust Document Vault'}
              </h2>
              <p className="text-xs text-text-muted">
                Zero-knowledge encrypted trust deeds, variations, and fiduciary records
              </p>
            </div>

            {canWrite && (
              <button
                type="button"
                onClick={() => setIsUploadOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-accent-primary hover:bg-accent-primary-hover text-accent-primary-fg border border-accent-primary cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Upload Document</span>
              </button>
            )}
          </div>

          <TrustDocumentsPanel
            loading={loading}
            activeTrust={activeTrust}
            trustDocuments={trustDocuments}
            canWrite={canWrite}
            onPreview={handleOpenPreview}
            onRequestDelete={setDeleteTargetDoc}
          />
        </div>
      </div>

      {activeTrust && (
        <>
          {canWrite && (
            <>
              <DocumentUploadDrawer
                isOpen={isUploadOpen}
                onClose={() => setIsUploadOpen(false)}
                activeTrustId={activeTrust.id}
                documents={trustDocuments}
                onUpload={async (formData) => {
                  await uploadTrustDocument(activeTrust.id, formData);
                }}
              />

              <DeleteDocumentModal
                document={deleteTargetDoc}
                onClose={() => setDeleteTargetDoc(null)}
                onConfirm={async (doc) => {
                  await deleteTrustDocument(activeTrust.id, doc.id);
                }}
              />
            </>
          )}

          <SandboxedDocumentViewer
            document={previewDoc}
            documents={trustDocuments}
            lineage={lineage}
            contentUrl={previewUrl}
            onClose={() => setPreviewDoc(null)}
            onSelectDocument={(governingDoc) => handleOpenPreview(activeTrust.id, governingDoc)}
          />
        </>
      )}
    </div>
  );
};
