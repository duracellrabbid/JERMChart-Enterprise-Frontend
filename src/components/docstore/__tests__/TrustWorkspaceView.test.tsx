import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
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
      expect(screen.getByText('Trust Deed')).toBeInTheDocument();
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
      const deleteDialog = screen.getByRole('dialog');
      expect(within(deleteDialog).getByText('Sterling Deed of Variation')).toBeInTheDocument();
      expect(docstoreApi.deleteTrustDocument).not.toHaveBeenCalled();

      fireEvent.click(within(deleteDialog).getByRole('button', { name: /confirm permanent delete/i }));
      await waitFor(() => {
        expect(docstoreApi.deleteTrustDocument).toHaveBeenCalledWith('trust_rw', 'doc_other');
      });
    });
  });

  describe('DocumentUploadDrawer', () => {
    it('shows inline validation feedback when submit is attempted with missing fields, validates files, and resets file input on close/upload', () => {
      const onUpload = vi.fn().mockResolvedValue(undefined);
      const onClose = vi.fn();

      const { rerender } = render(
        <DocumentUploadDrawer
          isOpen={true}
          onClose={onClose}
          activeTrustId="trust_ro"
          documents={[docTrustRo]}
          corpusLabel="Trust: Meridian Family Trust"
          onUpload={onUpload}
        />
      );

      expect(screen.getByRole('heading', { name: /upload trust: meridian family trust/i })).toBeInTheDocument();

      const submitBtn = screen.getByRole('button', { name: /^upload$/i });
      expect(submitBtn).not.toBeDisabled();

      // Submitting empty form surfaces clear inline validation feedback
      fireEvent.click(submitBtn);
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent(/document file/i);
      expect(alert).toHaveTextContent(/title/i);
      expect(alert).toHaveTextContent(/document family/i);
      expect(alert).toHaveTextContent(/effective date/i);
      expect(onUpload).not.toHaveBeenCalled();

      // Unsupported file extension is rejected immediately and clears file input value
      const fileInput = screen.getByLabelText(/document file/i) as HTMLInputElement;
      fireEvent.change(fileInput, {
        target: { files: [new File(['bad'], 'malware.exe', { type: 'application/octet-stream' })] },
      });
      expect(screen.getByRole('alert')).toHaveTextContent(/unsupported file type/i);

      const file = new File(['%PDF-1.4'], 'deed.pdf', { type: 'application/pdf' });
      fireEvent.change(fileInput, { target: { files: [file] } });
      fireEvent.click(submitBtn);
      expect(screen.getByRole('alert')).toHaveTextContent(/title/i);

      fireEvent.change(screen.getByLabelText(/title/i), {
        target: { value: 'Amended Deed' },
      });
      fireEvent.change(screen.getByLabelText(/document family/i), {
        target: { value: 'deed_of_variation' },
      });
      fireEvent.click(submitBtn);
      expect(screen.getByRole('alert')).toHaveTextContent(/effective date/i);

      fireEvent.change(screen.getByLabelText(/effective date/i), {
        target: { value: '2026-06-01' },
      });

      // Closing drawer resets file input value
      rerender(
        <DocumentUploadDrawer
          isOpen={false}
          onClose={onClose}
          activeTrustId="trust_ro"
          documents={[docTrustRo]}
          corpusLabel="Trust: Meridian Family Trust"
          onUpload={onUpload}
        />
      );
      expect(fileInput.value).toBe('');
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
    it('hides Upload and Delete for non-admin users while keeping Preview available and renders formatted family and StatusBadge', () => {
      useEnterpriseStore.setState({ currentUser: regularUser });
      useDocStore.setState({ referenceDocuments: [refDoc] });

      render(<AdminReferenceLibraryView />);

      expect(screen.getByText('Jersey Trusts Law 1984')).toBeInTheDocument();
      expect(screen.getByText('General')).toBeInTheDocument();
      const statusPill = screen.getByText('ACTIVE');
      expect(statusPill.className).toContain('rounded-sm');
      expect(statusPill.className).toContain('border');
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
      vi.mocked(docstoreApi.listReferenceDocuments).mockResolvedValue([refDoc]);
      vi.mocked(docstoreApi.deleteReferenceDocument).mockResolvedValue(undefined);
      vi.mocked(docstoreApi.fetchDocumentContentBlob).mockResolvedValue(
        new Blob(['%PDF'], { type: 'application/pdf' })
      );

      useEnterpriseStore.setState({ currentUser: adminUser });
      useDocStore.setState({ referenceDocuments: [refDoc] });

      render(
        <React.StrictMode>
          <AdminReferenceLibraryView />
        </React.StrictMode>
      );

      fireEvent.click(screen.getByRole('button', { name: /upload reference document/i }));
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      const file = new File(['%PDF-1.4'], 'ref.pdf', { type: 'application/pdf' });
      fireEvent.change(screen.getByLabelText(/document file/i), { target: { files: [file] } });
      fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'New Ref' } });
      fireEvent.change(screen.getByLabelText(/document family/i), { target: { value: 'general' } });
      fireEvent.change(screen.getByLabelText(/effective date/i), { target: { value: '2026-08-01' } });
      fireEvent.click(screen.getByRole('button', { name: /^upload$/i }));
      await waitFor(() => {
        expect(docstoreApi.uploadReferenceDocument).toHaveBeenCalledTimes(1);
      });

      fireEvent.click(screen.getByRole('button', { name: /preview/i }));
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /close viewer/i }));

      fireEvent.click(screen.getByRole('button', { name: /delete/i }));
      const deleteDialog = screen.getByRole('dialog');
      expect(within(deleteDialog).getByText('Jersey Trusts Law 1984')).toBeInTheDocument();
      expect(docstoreApi.deleteReferenceDocument).not.toHaveBeenCalled();

      fireEvent.click(within(deleteDialog).getByRole('button', { name: /confirm permanent delete/i }));
      await waitFor(() => {
        expect(docstoreApi.deleteReferenceDocument).toHaveBeenCalledWith('ref_1');
      });
    });
  });

  describe('TrustWorkspaceView Trust Creation, Upload & Preview + FeatureGate Integration', () => {
    it('allows admin to create a trust and open upload/preview drawers', async () => {
      const supersededDoc: DocstoreDocument = {
        ...docTrustRo,
        id: 'doc_sup_1',
        title: 'Old Settlement Deed',
        status: 'SUPERSEDED',
      };
      const activeDoc: DocstoreDocument = {
        ...docTrustRo,
        id: 'doc_act_2',
        title: 'Active Restated Deed',
        version: 2,
        supersedes_doc_id: 'doc_sup_1',
        status: 'ACTIVE',
      };
      vi.mocked(docstoreApi.createTrust).mockResolvedValue(readWriteTrust);
      vi.mocked(docstoreApi.uploadTrustDocument).mockResolvedValue(activeDoc);
      vi.mocked(docstoreApi.listTrustDocuments).mockResolvedValue([supersededDoc, activeDoc]);
      vi.mocked(docstoreApi.fetchDocumentContentBlob).mockResolvedValue(
        new Blob(['%PDF'], { type: 'application/pdf' })
      );
      useEnterpriseStore.setState({ currentUser: adminUser });
      useDocStore.setState({
        trusts: [readOnlyTrust],
        selectedTrustId: 'trust_ro',
        trustDocuments: [supersededDoc, activeDoc],
      });

      render(
        <React.StrictMode>
          <TrustWorkspaceView />
        </React.StrictMode>
      );

      fireEvent.click(screen.getByRole('button', { name: /new trust/i }));
      fireEvent.change(screen.getByLabelText(/new trust name/i), {
        target: { value: 'Sterling Dynasty Trust' },
      });
      fireEvent.click(screen.getByRole('button', { name: /create trust/i }));

      await waitFor(() => {
        expect(docstoreApi.createTrust).toHaveBeenCalledWith({ name: 'Sterling Dynasty Trust' });
      });

      fireEvent.click(screen.getByRole('button', { name: /upload document/i }));
      const uploadDialog = screen.getByRole('dialog');
      expect(uploadDialog).toBeInTheDocument();
      expect(within(uploadDialog).getByRole('heading', { name: /upload trust: sterling dynasty trust/i })).toBeInTheDocument();
      const file = new File(['%PDF-1.4'], 'trust.pdf', { type: 'application/pdf' });
      fireEvent.change(screen.getByLabelText(/document file/i), { target: { files: [file] } });
      fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Uploaded Trust Doc' } });
      fireEvent.change(screen.getByLabelText(/document family/i), { target: { value: 'trust_deed' } });
      fireEvent.change(screen.getByLabelText(/effective date/i), { target: { value: '2026-08-01' } });
      fireEvent.click(screen.getByRole('button', { name: /^upload$/i }));
      await waitFor(() => {
        expect(docstoreApi.uploadTrustDocument).toHaveBeenCalledWith('trust_rw', expect.any(FormData));
      });

      fireEvent.click(screen.getByRole('button', { name: /meridian family trust/i }));
      await waitFor(() => {
        expect(screen.getAllByRole('button', { name: /preview/i }).length).toBeGreaterThan(0);
      });

      fireEvent.click(screen.getAllByRole('button', { name: /preview/i })[0]);
      await waitFor(() => {
        expect(docstoreApi.getDocumentLineage).toHaveBeenCalled();
      });

      fireEvent.click(screen.getByRole('button', { name: /jump to governing document/i }));
      expect(screen.getByRole('heading', { name: 'Active Restated Deed' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /close viewer/i }));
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

      fireEvent.click(screen.getByRole('button', { name: /structure charts/i }));
      expect(screen.getByRole('heading', { name: 'Structure Charts' })).toBeInTheDocument();
    });
  });

  describe('Edge Cases, Error Handling & Empty States (100% Coverage)', () => {
    it('does not redundantly re-fetch when deleting the last trust or reference document', async () => {
      vi.mocked(docstoreApi.deleteTrustDocument).mockResolvedValue(undefined);
      vi.mocked(docstoreApi.deleteReferenceDocument).mockResolvedValue(undefined);
      useEnterpriseStore.setState({ currentUser: adminUser });
      useDocStore.setState({
        trusts: [readWriteTrust],
        selectedTrustId: 'trust_rw',
        trustDocuments: [docOtherTrust],
        referenceDocuments: [refDoc],
      });

      const { unmount } = render(<TrustWorkspaceView />);
      fireEvent.click(screen.getByRole('button', { name: /delete/i }));
      fireEvent.click(screen.getByRole('button', { name: /confirm permanent delete/i }));
      await waitFor(() => {
        expect(useDocStore.getState().trustDocuments).toEqual([]);
      });
      expect(docstoreApi.listTrusts).not.toHaveBeenCalled();
      expect(docstoreApi.listTrustDocuments).not.toHaveBeenCalled();
      unmount();

      render(<AdminReferenceLibraryView />);
      fireEvent.click(screen.getByRole('button', { name: /delete/i }));
      fireEvent.click(screen.getByRole('button', { name: /confirm permanent delete/i }));
      await waitFor(() => {
        expect(useDocStore.getState().referenceDocuments).toEqual([]);
      });
      expect(docstoreApi.listReferenceDocuments).not.toHaveBeenCalled();
    });

    it('renders store errors, SUPERSEDED status badge, null effective_date fallback, and empty states', async () => {
      vi.mocked(docstoreApi.createTrust).mockRejectedValue(new Error('TRUST_CREATE_FAILED'));
      vi.mocked(docstoreApi.deleteTrustDocument).mockRejectedValue(new Error('DOC_DELETE_FAILED'));
      vi.mocked(docstoreApi.deleteReferenceDocument).mockRejectedValue(new Error('REF_DELETE_FAILED'));

      const supersededTrustDoc: DocstoreDocument = {
        ...docTrustRo,
        id: 'doc_sup',
        status: 'SUPERSEDED',
        effective_date: null,
      };
      const nullDateRefDoc: DocstoreDocument = {
        ...refDoc,
        effective_date: null,
      };

      useEnterpriseStore.setState({ currentUser: adminUser });
      useDocStore.setState({
        trusts: [readOnlyTrust],
        selectedTrustId: 'trust_ro',
        trustDocuments: [supersededTrustDoc],
        referenceDocuments: [nullDateRefDoc],
        error: 'STORE_BANNER_ERR',
      });

      const { unmount } = render(<TrustWorkspaceView />);
      expect(screen.getByText('STORE_BANNER_ERR')).toBeInTheDocument();
      expect(screen.getByText('SUPERSEDED')).toBeInTheDocument();
      expect(screen.getByText('—')).toBeInTheDocument();

      // New trust empty submit guard + error catch
      fireEvent.click(screen.getByRole('button', { name: /new trust/i }));
      fireEvent.submit(screen.getByLabelText(/new trust name/i).closest('form')!);
      expect(docstoreApi.createTrust).not.toHaveBeenCalled();

      fireEvent.change(screen.getByLabelText(/new trust name/i), { target: { value: 'Fail Trust' } });
      fireEvent.click(screen.getByRole('button', { name: /create trust/i }));
      await waitFor(() => {
        expect(docstoreApi.createTrust).toHaveBeenCalled();
      });

      // Delete failure handled gracefully with inline alert in confirmation modal
      fireEvent.click(screen.getByRole('button', { name: /delete/i }));
      fireEvent.click(screen.getByRole('button', { name: /confirm permanent delete/i }));
      await waitFor(() => {
        expect(docstoreApi.deleteTrustDocument).toHaveBeenCalled();
      });
      expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent('DOC_DELETE_FAILED');
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^cancel$/i }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      unmount();

      // Empty trust list state
      useDocStore.setState({ trusts: [], selectedTrustId: null, trustDocuments: [], error: null });
      const { unmount: unmountEmptyTrusts } = render(<TrustWorkspaceView />);
      expect(screen.getByText('No trusts assigned.')).toBeInTheDocument();
      expect(screen.getByText('No documents stored in this trust vault yet.')).toBeInTheDocument();
      unmountEmptyTrusts();

      // AdminReferenceLibraryView error, null date, delete error, and empty state
      useDocStore.setState({ referenceDocuments: [nullDateRefDoc], error: 'REF_ERR' });
      const { unmount: unmountRef } = render(<AdminReferenceLibraryView />);
      expect(screen.getByText('REF_ERR')).toBeInTheDocument();
      expect(screen.getByText('—')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /delete/i }));
      fireEvent.click(screen.getByRole('button', { name: /confirm permanent delete/i }));
      await waitFor(() => {
        expect(docstoreApi.deleteReferenceDocument).toHaveBeenCalled();
      });
      expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent('REF_DELETE_FAILED');
      unmountRef();

      useDocStore.setState({ referenceDocuments: [], error: null });
      render(<AdminReferenceLibraryView />);
      expect(screen.getByText('No organization reference documents uploaded yet.')).toBeInTheDocument();
    });

    it('covers DocumentUploadDrawer jurisdiction, empty supersedes, org reference scoping, and upload errors', async () => {
      const onUpload = vi
        .fn()
        .mockRejectedValueOnce(new Error('UPLOAD_FAILED'))
        .mockRejectedValueOnce('string-failure')
        .mockResolvedValueOnce(undefined);
      const onClose = vi.fn();

      const { rerender } = render(
        <DocumentUploadDrawer
          isOpen={false}
          onClose={onClose}
          activeTrustId={null}
          documents={[docTrustRo, refDoc, deletedTrustRoDoc]}
          onUpload={onUpload}
        />
      );
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      rerender(
        <DocumentUploadDrawer
          isOpen={true}
          onClose={onClose}
          activeTrustId={null}
          documents={[docTrustRo, refDoc, deletedTrustRoDoc]}
          onUpload={onUpload}
          corpusLabel="Reference Document"
        />
      );

      // Org reference scoping should only include refDoc
      const supersedesSelect = screen.getByLabelText(/supersedes/i);
      const optionTexts = within(supersedesSelect)
        .getAllByRole('option')
        .map((o) => o.textContent);
      expect(optionTexts).toContain('Jersey Trusts Law 1984 (v1)');
      expect(optionTexts.some((t) => t?.includes('Original Settlement Deed'))).toBe(false);

      // Invalid form submit early return
      fireEvent.submit(screen.getByLabelText(/title/i).closest('form')!);
      expect(onUpload).not.toHaveBeenCalled();

      const file = new File(['%PDF-1.4'], 'law.pdf', { type: 'application/pdf' });
      fireEvent.change(screen.getByLabelText(/document file/i), { target: { files: [] } });
      fireEvent.change(screen.getByLabelText(/document file/i), { target: { files: [file] } });
      fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Jersey Law Update' } });
      fireEvent.change(screen.getByLabelText(/document family/i), { target: { value: 'general' } });
      fireEvent.change(screen.getByLabelText(/effective date/i), { target: { value: '2026-07-01' } });
      fireEvent.change(screen.getByLabelText(/jurisdiction/i), { target: { value: 'Jersey' } });

      // First submit: Error rejection
      fireEvent.click(screen.getByRole('button', { name: /^upload$/i }));
      expect(await screen.findByText('UPLOAD_FAILED')).toBeInTheDocument();

      // Second submit: non-Error rejection
      fireEvent.click(screen.getByRole('button', { name: /^upload$/i }));
      expect(await screen.findByText('Failed to upload document')).toBeInTheDocument();

      // Third submit: success with jurisdiction and without supersedes_doc_id
      fireEvent.click(screen.getByRole('button', { name: /^upload$/i }));
      await waitFor(() => {
        expect(onClose).toHaveBeenCalled();
      });
      const submittedForm = onUpload.mock.calls[2][0] as FormData;
      expect(submittedForm.get('jurisdiction')).toBe('Jersey');
      expect(submittedForm.get('supersedes_doc_id')).toBeNull();
    });

    it('renders loading state in TrustWorkspaceView, hairline divider between Preview and Delete, and DeleteDocumentModal warning/error branches', async () => {
      vi.mocked(docstoreApi.deleteTrustDocument)
        .mockRejectedValueOnce('string-delete-failure')
        .mockResolvedValueOnce(undefined);

      useEnterpriseStore.setState({ currentUser: adminUser });
      useDocStore.setState({
        trusts: [readWriteTrust],
        selectedTrustId: 'trust_rw',
        trustDocuments: [],
        loading: true,
      });

      render(<TrustWorkspaceView />);
      expect(screen.getByText('Loading trust documents...')).toBeInTheDocument();
      expect(screen.queryByText('No documents stored in this trust vault yet.')).not.toBeInTheDocument();

      const supersededNoParent: DocstoreDocument = {
        ...docOtherTrust,
        id: 'doc_sup_root',
        title: 'Superseded Root Deed',
        status: 'SUPERSEDED',
        supersedes_doc_id: null,
      };
      const activeWithParent: DocstoreDocument = {
        ...docOtherTrust,
        id: 'doc_act_child',
        title: 'Active Restated Deed',
        version: 2,
        status: 'ACTIVE',
        supersedes_doc_id: 'doc_sup_root',
      };

      act(() => {
        useDocStore.setState({
          loading: false,
          trustDocuments: [supersededNoParent, activeWithParent],
        });
      });

      const deleteButtons = screen.getAllByRole('button', { name: /^delete$/i });
      // Hairline divider separates Preview and Delete
      const firstRowActions = deleteButtons[0].parentElement!;
      expect(firstRowActions.querySelector('.h-4.w-px.bg-border-subtle')).not.toBeNull();

      // Superseded document without supersedes_doc_id does not display supersession-lineage amber warning
      fireEvent.click(deleteButtons[0]);
      let dialog = screen.getByRole('dialog');
      expect(within(dialog).getByText('Superseded Root Deed')).toBeInTheDocument();
      expect(within(dialog).queryByText(/breaks supersession lineage/i)).not.toBeInTheDocument();
      fireEvent.click(within(dialog).getByRole('button', { name: /^cancel$/i }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      // Active document displays amber warning and handles non-Error rejection inline before succeeding
      fireEvent.click(deleteButtons[1]);
      dialog = screen.getByRole('dialog');
      expect(within(dialog).getByText('Active Restated Deed')).toBeInTheDocument();
      expect(within(dialog).getByText(/breaks supersession lineage/i)).toBeInTheDocument();

      fireEvent.click(within(dialog).getByRole('button', { name: /confirm permanent delete/i }));
      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Failed to delete document');

      fireEvent.click(within(dialog).getByRole('button', { name: /confirm permanent delete/i }));
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
    });
  });
});
