import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import * as pdfjsLib from 'pdfjs-dist';
import { TrustWorkspaceView } from '../TrustWorkspaceView';
import { DocumentUploadDrawer } from '../DocumentUploadDrawer';
import { AdminReferenceLibraryView } from '../AdminReferenceLibraryView';
import { EnterpriseDashboard } from '../../dashboard/EnterpriseDashboard';
import { useDocStore } from '../../../store/useDocStore';
import { useEnterpriseStore } from '../../../store/useEnterpriseStore';
import { useFeatureFlagsStore } from '../../../store/useFeatureFlagsStore';
import * as enterpriseApi from '../../../services/enterpriseApi';
import * as docstoreApi from '../../../services/docstoreApi';
import type { DocstoreDocument, TrustSummary } from '../../../types/docstore';
import type { EnterpriseUser } from '../../../types/enterprise';

vi.mock('../../../services/enterpriseApi');

vi.mock('../../../services/docstoreApi', () => ({
  listTrusts: vi.fn(),
  createTrust: vi.fn(),
  listTrustDocuments: vi.fn(),
  uploadTrustDocument: vi.fn(),
  deleteTrustDocument: vi.fn(),
  getDocumentLineage: vi.fn(),
  fetchDocumentContentBlob: vi.fn(),
  listReferenceDocuments: vi.fn(),
  uploadReferenceDocument: vi.fn(),
  deleteReferenceDocument: vi.fn(),
  getTrustDocumentContentUrl: (trustId: string, docId: string) =>
    `/api/v1/trusts/${trustId}/documents/${docId}/content`,
  getReferenceDocumentContentUrl: (docId: string) =>
    `/api/v1/reference-docs/${docId}/content`,
}));

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(),
}));

const adminUser: EnterpriseUser = {
  id: 'usr_admin',
  email: 'admin@acme.com',
  role: 'admin',
  is_primary_admin: true,
  status: 'active',
  organization_id: 'org_1',
  organization_name: 'Acme Trust Co',
  email_domain: 'acme.com',
};

const regularUser: EnterpriseUser = {
  id: 'usr_user',
  email: 'analyst@acme.com',
  role: 'user',
  is_primary_admin: false,
  status: 'active',
  organization_id: 'org_1',
  organization_name: 'Acme Trust Co',
  email_domain: 'acme.com',
};

const readOnlyTrust: TrustSummary = {
  id: 'trust_ro',
  name: 'Meridian Family Trust',
  code: 'MFT-01',
  jurisdiction: 'Jersey',
  status: 'ACTIVE',
  permission: 'READ_ONLY',
  created_at: '2026-01-01T00:00:00Z',
};

const readWriteTrust: TrustSummary = {
  id: 'trust_rw',
  name: 'Sterling Dynasty Trust',
  code: 'SDT-02',
  jurisdiction: 'Cayman Islands',
  status: 'ACTIVE',
  permission: 'READ_WRITE',
  created_at: '2026-02-01T00:00:00Z',
};

const docTrustRo: DocstoreDocument = {
  id: 'doc_1',
  corpus_type: 'CLIENT_TRUST',
  trust_id: 'trust_ro',
  title: 'Original Settlement Deed',
  filename: 'settlement.pdf',
  document_family: 'trust_deed',
  effective_date: '2020-05-01',
  jurisdiction: 'Jersey',
  version: 1,
  supersedes_doc_id: null,
  status: 'ACTIVE',
  mime_type: 'application/pdf',
  size_bytes: 2048,
  ingestion_status: 'READY',
};

const docOtherTrust: DocstoreDocument = {
  id: 'doc_other',
  corpus_type: 'CLIENT_TRUST',
  trust_id: 'trust_rw',
  title: 'Sterling Deed of Variation',
  filename: 'sterling_variation.pdf',
  document_family: 'deed_of_variation',
  effective_date: '2025-01-15',
  jurisdiction: 'Cayman Islands',
  version: 1,
  supersedes_doc_id: null,
  status: 'ACTIVE',
  mime_type: 'application/pdf',
  size_bytes: 4096,
  ingestion_status: 'READY',
};

const deletedTrustRoDoc: DocstoreDocument = {
  id: 'doc_deleted',
  corpus_type: 'CLIENT_TRUST',
  trust_id: 'trust_ro',
  title: 'Deleted Draft',
  filename: 'draft.pdf',
  document_family: 'general',
  effective_date: '2019-01-01',
  jurisdiction: 'Jersey',
  version: 1,
  supersedes_doc_id: null,
  status: 'DELETED',
  mime_type: 'application/pdf',
  size_bytes: 512,
  ingestion_status: 'READY',
};

const refDoc: DocstoreDocument = {
  id: 'ref_1',
  corpus_type: 'ORG_REFERENCE',
  trust_id: null,
  title: 'Jersey Trusts Law 1984',
  filename: 'jersey_trusts_law.pdf',
  document_family: 'general',
  effective_date: '2024-01-01',
  jurisdiction: 'Jersey',
  version: 1,
  supersedes_doc_id: null,
  status: 'ACTIVE',
  mime_type: 'application/pdf',
  size_bytes: 8192,
  ingestion_status: 'READY',
};

describe('TrustWorkspaceView, DocumentUploadDrawer & AdminReferenceLibraryView (TDD)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(pdfjsLib.getDocument).mockReturnValue({
      promise: Promise.resolve({
        numPages: 1,
        getPage: vi.fn().mockResolvedValue({
          getViewport: () => ({ width: 100, height: 100 }),
          render: () => ({ promise: Promise.resolve() }),
        }),
      }),
      destroy: vi.fn().mockResolvedValue(undefined),
    } as any);
    useDocStore.getState().reset();
    useEnterpriseStore.getState().reset();
    vi.mocked(docstoreApi.listTrusts).mockResolvedValue([readOnlyTrust, readWriteTrust]);
    vi.mocked(docstoreApi.listTrustDocuments).mockResolvedValue([docTrustRo]);
    vi.mocked(docstoreApi.listReferenceDocuments).mockResolvedValue([refDoc]);
    vi.mocked(docstoreApi.getDocumentLineage).mockResolvedValue([]);
  });

  describe('TrustWorkspaceView RBAC', () => {
    it('hides Upload Document and Delete buttons for READ_ONLY user', async () => {
      useEnterpriseStore.setState({ currentUser: regularUser });
      useDocStore.setState({
        trusts: [readOnlyTrust],
        selectedTrustId: 'trust_ro',
        trustDocuments: [docTrustRo],
      });

      render(<TrustWorkspaceView />);

      expect(screen.getByRole('heading', { name: 'Meridian Family Trust' })).toBeInTheDocument();
      expect(screen.getByText('Original Settlement Deed')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /preview/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /upload document/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
    });

    it('shows Upload Document and Delete buttons for READ_WRITE user', async () => {
      useEnterpriseStore.setState({ currentUser: regularUser });
      useDocStore.setState({
        trusts: [readWriteTrust],
        selectedTrustId: 'trust_rw',
        trustDocuments: [docOtherTrust],
      });

      render(<TrustWorkspaceView />);

      expect(screen.getByRole('button', { name: /upload document/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument();
    });

    it('shows Upload Document and Delete buttons for Admin even on READ_ONLY trust', async () => {
      useEnterpriseStore.setState({ currentUser: adminUser });
      useDocStore.setState({
        trusts: [readOnlyTrust],
        selectedTrustId: 'trust_ro',
        trustDocuments: [docTrustRo],
      });

      render(<TrustWorkspaceView />);

      expect(screen.getByRole('button', { name: /upload document/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument();
    });

    it('switches trusts on selector click and handles delete action', async () => {
      vi.mocked(docstoreApi.listTrustDocuments).mockResolvedValue([docOtherTrust]);
      vi.mocked(docstoreApi.deleteTrustDocument).mockResolvedValue(undefined);
      useEnterpriseStore.setState({ currentUser: adminUser });
      useDocStore.setState({
        trusts: [readOnlyTrust, readWriteTrust],
        selectedTrustId: 'trust_ro',
        trustDocuments: [docTrustRo],
      });

      render(<TrustWorkspaceView />);

      fireEvent.click(screen.getByRole('button', { name: /sterling dynasty trust/i }));
      await waitFor(() => {
        expect(docstoreApi.listTrustDocuments).toHaveBeenCalledWith('trust_rw');
      });

      fireEvent.click(screen.getByRole('button', { name: /delete/i }));
      await waitFor(() => {
        expect(docstoreApi.deleteTrustDocument).toHaveBeenCalledWith('trust_rw', 'doc_other');
      });
    });
  });

  describe('DocumentUploadDrawer', () => {
    it('requires file, title, document_family, and effective_date before enabling submit', () => {
      const onUpload = vi.fn().mockResolvedValue(undefined);
      const onClose = vi.fn();

      render(
        <DocumentUploadDrawer
          isOpen={true}
          onClose={onClose}
          activeTrustId="trust_ro"
          documents={[docTrustRo]}
          onUpload={onUpload}
        />
      );

      const submitBtn = screen.getByRole('button', { name: /^upload$/i });
      expect(submitBtn).toBeDisabled();

      const fileInput = screen.getByLabelText(/document file/i);
      const file = new File(['%PDF-1.4'], 'deed.pdf', { type: 'application/pdf' });
      fireEvent.change(fileInput, { target: { files: [file] } });
      expect(submitBtn).toBeDisabled();

      fireEvent.change(screen.getByLabelText(/title/i), {
        target: { value: 'Amended Deed' },
      });
      expect(submitBtn).toBeDisabled();

      fireEvent.change(screen.getByLabelText(/document family/i), {
        target: { value: 'deed_of_variation' },
      });
      expect(submitBtn).toBeDisabled();

      fireEvent.change(screen.getByLabelText(/effective date/i), {
        target: { value: '2026-06-01' },
      });
      expect(submitBtn).not.toBeDisabled();
    });

    it('scopes Supersedes dropdown strictly to active Trust non-deleted documents and submits FormData', async () => {
      const onUpload = vi.fn().mockResolvedValue(undefined);
      const onClose = vi.fn();

      render(
        <DocumentUploadDrawer
          isOpen={true}
          onClose={onClose}
          activeTrustId="trust_ro"
          documents={[docTrustRo, docOtherTrust, deletedTrustRoDoc]}
          onUpload={onUpload}
        />
      );

      const supersedesSelect = screen.getByLabelText(/supersedes/i);
      const options = within(supersedesSelect).getAllByRole('option');
      const optionLabels = options.map((opt) => opt.textContent);

      expect(optionLabels).toContain('Original Settlement Deed (v1)');
      expect(optionLabels.some((t) => t?.includes('Sterling Deed of Variation'))).toBe(false);
      expect(optionLabels.some((t) => t?.includes('Deleted Draft'))).toBe(false);

      const file = new File(['%PDF-1.4'], 'variation.pdf', { type: 'application/pdf' });
      fireEvent.change(screen.getByLabelText(/document file/i), { target: { files: [file] } });
      fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Deed of Variation 2026' } });
      fireEvent.change(screen.getByLabelText(/document family/i), { target: { value: 'deed_of_variation' } });
      fireEvent.change(screen.getByLabelText(/effective date/i), { target: { value: '2026-06-01' } });
      fireEvent.change(supersedesSelect, { target: { value: 'doc_1' } });

      fireEvent.click(screen.getByRole('button', { name: /^upload$/i }));

      await waitFor(() => {
        expect(onUpload).toHaveBeenCalledTimes(1);
      });

      const submittedForm = onUpload.mock.calls[0][0] as FormData;
      expect(submittedForm.get('title')).toBe('Deed of Variation 2026');
      expect(submittedForm.get('document_family')).toBe('deed_of_variation');
      expect(submittedForm.get('effective_date')).toBe('2026-06-01');
      expect(submittedForm.get('supersedes_doc_id')).toBe('doc_1');
      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('AdminReferenceLibraryView', () => {
    it('hides Upload and Delete for non-admin users while keeping Preview available', () => {
      useEnterpriseStore.setState({ currentUser: regularUser });
      useDocStore.setState({ referenceDocuments: [refDoc] });

      render(<AdminReferenceLibraryView />);

      expect(screen.getByText('Jersey Trusts Law 1984')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /preview/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /upload/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
    });

    it('shows Upload and Delete for admin users', () => {
      useEnterpriseStore.setState({ currentUser: adminUser });
      useDocStore.setState({ referenceDocuments: [refDoc] });

      render(<AdminReferenceLibraryView />);

      expect(screen.getByRole('button', { name: /upload/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument();
    });

    it('handles upload drawer, preview viewer, and delete in AdminReferenceLibraryView', async () => {
      vi.mocked(docstoreApi.uploadReferenceDocument).mockResolvedValue(refDoc);
      vi.mocked(docstoreApi.deleteReferenceDocument).mockResolvedValue(undefined);
      vi.mocked(docstoreApi.fetchDocumentContentBlob).mockResolvedValue(
        new Blob(['%PDF'], { type: 'application/pdf' })
      );

      useEnterpriseStore.setState({ currentUser: adminUser });
      useDocStore.setState({ referenceDocuments: [refDoc] });

      render(<AdminReferenceLibraryView />);

      fireEvent.click(screen.getByRole('button', { name: /upload reference document/i }));
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /close upload drawer/i }));

      fireEvent.click(screen.getByRole('button', { name: /preview/i }));
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /close viewer/i }));

      fireEvent.click(screen.getByRole('button', { name: /delete/i }));
      await waitFor(() => {
        expect(docstoreApi.deleteReferenceDocument).toHaveBeenCalledWith('ref_1');
      });
    });
  });

  describe('TrustWorkspaceView Trust Creation, Upload & Preview + FeatureGate Integration', () => {
    it('allows admin to create a trust and open upload/preview drawers', async () => {
      vi.mocked(docstoreApi.createTrust).mockResolvedValue(readWriteTrust);
      vi.mocked(docstoreApi.fetchDocumentContentBlob).mockResolvedValue(
        new Blob(['%PDF'], { type: 'application/pdf' })
      );
      useEnterpriseStore.setState({ currentUser: adminUser });
      useDocStore.setState({
        trusts: [readOnlyTrust],
        selectedTrustId: 'trust_ro',
        trustDocuments: [docTrustRo],
      });

      render(<TrustWorkspaceView />);

      fireEvent.click(screen.getByRole('button', { name: /new trust/i }));
      fireEvent.change(screen.getByLabelText(/new trust name/i), {
        target: { value: 'Sterling Dynasty Trust' },
      });
      fireEvent.click(screen.getByRole('button', { name: /create trust/i }));

      await waitFor(() => {
        expect(docstoreApi.createTrust).toHaveBeenCalledWith({ name: 'Sterling Dynasty Trust' });
      });

      fireEvent.click(screen.getByRole('button', { name: /upload document/i }));
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /close upload drawer/i }));

      fireEvent.click(screen.getByRole('button', { name: /meridian family trust/i }));
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /preview/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /preview/i }));
      await waitFor(() => {
        expect(docstoreApi.getDocumentLineage).toHaveBeenCalled();
      });
    });

    it('gates Trust Vault and Reference Library tabs in EnterpriseDashboard behind FeatureGate docstore', async () => {
      vi.mocked(enterpriseApi.listCharts).mockResolvedValue([]);
      vi.mocked(enterpriseApi.listUsers).mockResolvedValue({ users: [adminUser], admin_count: 1 });
      vi.mocked(enterpriseApi.getMfaStatus).mockResolvedValue({
        mfa_enrolled: true,
        authenticated_via_backup_code: false,
        backup_codes_remaining: 5,
        backup_codes_total: 5,
      });

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: adminUser,
      });

      useFeatureFlagsStore.setState({
        flags: { docstore: false, rag_ingestion: false, rag_search: false, kb_chat: false },
        loaded: true,
      });

      const { rerender } = render(<EnterpriseDashboard />);
      expect(screen.queryByRole('button', { name: /trust vault/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /reference library/i })).not.toBeInTheDocument();

      useFeatureFlagsStore.setState({
        flags: { docstore: true, rag_ingestion: false, rag_search: false, kb_chat: false },
        loaded: true,
      });
      rerender(<EnterpriseDashboard />);

      const trustVaultTab = screen.getByRole('button', { name: /trust vault/i });
      const refLibTab = screen.getByRole('button', { name: /reference library/i });
      expect(trustVaultTab).toBeInTheDocument();
      expect(refLibTab).toBeInTheDocument();

      fireEvent.click(trustVaultTab);
      await waitFor(() => {
        expect(docstoreApi.listTrusts).toHaveBeenCalled();
      });

      fireEvent.click(refLibTab);
      await waitFor(() => {
        expect(docstoreApi.listReferenceDocuments).toHaveBeenCalled();
      });
    });
  });
});
