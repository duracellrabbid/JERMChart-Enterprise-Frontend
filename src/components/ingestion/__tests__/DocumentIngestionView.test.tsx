import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { DocumentIngestionView } from '../DocumentIngestionView';
import { validateUploadFile, MAX_UPLOAD_BYTES } from '../../../utils/fileValidation';
import { VisionApprovalModal } from '../VisionApprovalModal';
import { EmbeddingProfilePanel } from '../EmbeddingProfilePanel';
import { EnterpriseDashboard } from '../../dashboard/EnterpriseDashboard';
import { useIngestionStore } from '../../../store/useIngestionStore';
import { useDocStore } from '../../../store/useDocStore';
import { useEnterpriseStore } from '../../../store/useEnterpriseStore';
import { useFeatureFlagsStore } from '../../../store/useFeatureFlagsStore';
import { DOCUMENT_FAMILY_OPTIONS } from '../../../utils/documentFamilies';
import * as ingestionApi from '../../../services/ingestionApi';
import * as docstoreApi from '../../../services/docstoreApi';
import * as enterpriseApi from '../../../services/enterpriseApi';
import type { EmbeddingProfileStatus, IngestionJobItem } from '../../../types/ingestion';
import type { DocstoreDocument, TrustSummary } from '../../../types/docstore';
import type { EnterpriseUser } from '../../../types/enterprise';

vi.mock('../../../services/ingestionApi', () => ({
  listTrustIngestionJobs: vi.fn(),
  listReferenceIngestionJobs: vi.fn(),
  retryIngestionJob: vi.fn(),
  approveVisionEgress: vi.fn(),
  declineVisionEgress: vi.fn(),
  getEmbeddingProfileStatus: vi.fn(),
  startEmbeddingReindex: vi.fn(),
  cutoverEmbeddingProfile: vi.fn(),
}));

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
  getTrustDocumentContentUrl: (t: string, d: string) => `/api/v1/trusts/${t}/documents/${d}/content`,
  getReferenceDocumentContentUrl: (d: string) => `/api/v1/reference-docs/${d}/content`,
}));

vi.mock('../../../services/enterpriseApi', () => ({
  listCharts: vi.fn(),
  listUsers: vi.fn(),
  getMfaStatus: vi.fn(),
  getLlmStatus: vi.fn(),
  getLlmConfigStatus: vi.fn(),
  logout: vi.fn(),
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
  email: 'officer@acme.com',
  role: 'user',
  is_primary_admin: false,
  status: 'active',
  organization_id: 'org_1',
  organization_name: 'Acme Trust Co',
  email_domain: 'acme.com',
};

const readOnlyTrust: TrustSummary = {
  id: 'trust_ro',
  name: 'Meridian ReadOnly Trust',
  code: 'MRO-1',
  jurisdiction: 'Jersey',
  status: 'ACTIVE',
  permission: 'READ_ONLY',
  created_at: '2026-01-01T00:00:00Z',
};

const readWriteTrust: TrustSummary = {
  id: 'trust_rw',
  name: 'Sterling Writable Trust',
  code: 'SWT-2',
  jurisdiction: 'Cayman Islands',
  status: 'ACTIVE',
  permission: 'READ_WRITE',
  created_at: '2026-02-01T00:00:00Z',
};

const sampleDoc: DocstoreDocument = {
  id: 'doc_1',
  corpus_type: 'CLIENT_TRUST',
  trust_id: 'trust_rw',
  title: 'Sterling Trust Deed',
  filename: 'sterling_deed.pdf',
  document_family: 'trust_deed',
  effective_date: '2025-05-01',
  jurisdiction: 'Cayman Islands',
  version: 1,
  supersedes_doc_id: null,
  status: 'ACTIVE',
  mime_type: 'application/pdf',
  size_bytes: 2048,
  ingestion_status: 'INDEXED',
};

const makeJob = (overrides: Partial<IngestionJobItem>): IngestionJobItem => ({
  id: 'job_1',
  organization_id: 'org_1',
  trust_id: 'trust_rw',
  document_id: 'doc_1',
  status: 'QUEUED',
  stage_progress: 0,
  chunk_count: 0,
  flagged_pages: [],
  vision_approved_by_user_id: null,
  vision_approved_at: null,
  vision_provider_used: null,
  error_message: null,
  created_at: '2026-12-08T10:00:00Z',
  updated_at: '2026-12-08T10:05:00Z',
  completed_at: null,
  ...overrides,
});

const baseProfileStatus: EmbeddingProfileStatus = {
  active_profile: {
    id: 'prof_active',
    organization_id: 'org_1',
    provider: 'ollama',
    model_name: 'nomic-embed-text',
    dimensions: 768,
    status: 'active',
    created_at: '2026-12-01T00:00:00Z',
    activated_at: '2026-12-01T00:05:00Z',
  },
  candidate_profile: null,
  total_chunks: 100,
  reindexed_chunks: 0,
  progress_pct: 0,
};

describe('DocumentIngestionView & Components (TDD)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useIngestionStore.getState().reset();
    useDocStore.getState().reset();
    useEnterpriseStore.getState().reset();
    useFeatureFlagsStore.getState().resetFeatureFlags();

    vi.mocked(docstoreApi.listTrusts).mockResolvedValue([readOnlyTrust, readWriteTrust]);
    vi.mocked(docstoreApi.listTrustDocuments).mockResolvedValue([sampleDoc]);
    vi.mocked(docstoreApi.listReferenceDocuments).mockResolvedValue([]);
    vi.mocked(ingestionApi.listTrustIngestionJobs).mockResolvedValue([]);
    vi.mocked(ingestionApi.listReferenceIngestionJobs).mockResolvedValue([]);
    vi.mocked(ingestionApi.getEmbeddingProfileStatus).mockResolvedValue(baseProfileStatus);
    vi.mocked(enterpriseApi.getLlmStatus).mockResolvedValue({
      gemini_configured: true,
      ollama_configured: true,
      gemini_model: 'gemini-3.8-flash',
      ollama_model: 'llama3.2-vision:latest',
      ollama_embedding_model: 'nomic-embed-text',
      allow_gemini_vision_fallback: true,
      default_provider: 'ollama',
    });
    vi.mocked(enterpriseApi.listCharts).mockResolvedValue([]);
    vi.mocked(enterpriseApi.listUsers).mockResolvedValue({ users: [adminUser], admin_count: 1 });
    vi.mocked(enterpriseApi.getMfaStatus).mockResolvedValue({
      mfa_enrolled: true,
      authenticated_via_backup_code: false,
      backup_codes_remaining: 5,
      backup_codes_total: 5,
      has_pending_rotation: false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('validateUploadFile (Rule 5 linear validator)', () => {
    it('validates extension, empty files, and 50MB size cap without regex', () => {
      expect(validateUploadFile(new File(['data'], 'noextension'))).toMatch(/valid extension/i);
      expect(validateUploadFile(new File(['data'], '.hidden'))).toMatch(/valid extension/i);
      expect(validateUploadFile(new File(['data'], 'malware.exe'))).toMatch(/unsupported file type/i);
      expect(validateUploadFile(new File(['text'], 'notes.txt'))).toMatch(/unsupported file type/i);
      expect(validateUploadFile(new File([], 'empty.pdf'))).toMatch(/empty/i);

      const oversized = new File(['x'], 'huge.pdf');
      Object.defineProperty(oversized, 'size', { value: MAX_UPLOAD_BYTES + 1 });
      expect(validateUploadFile(oversized)).toMatch(/50 MB/i);

      expect(validateUploadFile(new File(['%PDF-1.4'], 'deed.pdf'))).toBeNull();
      expect(validateUploadFile(new File(['PK'], 'schedule.xlsx'))).toBeNull();
      expect(validateUploadFile(new File(['PK'], 'amendment.DOCX'))).toBeNull();
    });
  });

  describe('Target Corpus Filtering & RBAC', () => {
    it('excludes READ_ONLY trusts and hides Org Reference Library and Embedding Profiles for non-admin users', async () => {
      useEnterpriseStore.setState({ currentUser: regularUser });

      render(<DocumentIngestionView />);

      const selector = await screen.findByLabelText(/target corpus/i);
      await waitFor(() => {
        expect(within(selector).getByRole('option', { name: /sterling writable trust/i })).toBeInTheDocument();
      });

      expect(within(selector).queryByRole('option', { name: /meridian readonly trust/i })).not.toBeInTheDocument();
      expect(within(selector).queryByRole('option', { name: /org reference library/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /search index model/i })).not.toBeInTheDocument();
      expect(screen.getByText(/zero-egress pipeline/i)).toBeInTheDocument();
      expect(screen.getByText(/local document parser \+ private local ai/i)).toBeInTheDocument();
    });

    it('includes Org Reference Library and Embedding Profiles toggle for Admins', async () => {
      useEnterpriseStore.setState({ currentUser: adminUser });

      render(<DocumentIngestionView />);

      const selector = await screen.findByLabelText(/target corpus/i);
      await waitFor(() => {
        expect(within(selector).getByRole('option', { name: /sterling writable trust/i })).toBeInTheDocument();
      });
      expect(within(selector).getByRole('option', { name: /org reference library/i })).toBeInTheDocument();
      expect(within(selector).queryByRole('option', { name: /meridian readonly trust/i })).not.toBeInTheDocument();

      // Switch to ORG_REFERENCE
      fireEvent.change(selector, { target: { value: 'ORG_REFERENCE' } });
      await waitFor(() => {
        expect(ingestionApi.listReferenceIngestionJobs).toHaveBeenCalled();
      });

      // Toggle Search Index Model panel
      fireEvent.click(screen.getByRole('button', { name: /search index model/i }));
      expect(await screen.findByRole('region', { name: /search index model/i })).toBeInTheDocument();
      expect(screen.getByText(/768 dimensions/i)).toBeInTheDocument();
    });

    it('shows empty target notice when user has only READ_ONLY trusts and defaults Admin to ORG_REFERENCE', async () => {
      useEnterpriseStore.setState({ currentUser: regularUser });
      vi.mocked(docstoreApi.listTrusts).mockResolvedValue([readOnlyTrust]);

      const { unmount } = render(<DocumentIngestionView />);

      await waitFor(() => {
        expect(screen.getByText(/no writable corpus available/i)).toBeInTheDocument();
      });
      unmount();

      // Admin with zero writable trusts automatically defaults to ORG_REFERENCE
      useIngestionStore.getState().reset();
      useDocStore.getState().reset();
      useEnterpriseStore.setState({ currentUser: adminUser });
      vi.mocked(docstoreApi.listTrusts).mockResolvedValue([readOnlyTrust]);

      render(<DocumentIngestionView />);
      await waitFor(() => {
        expect(ingestionApi.listReferenceIngestionJobs).toHaveBeenCalled();
      });
    });
  });

  describe('Upload Form & Queue Rendering across all 7 Job Stages', () => {
    it('renders stacked job cards for all stages, handles retry, and validates uploads', async () => {
      useEnterpriseStore.setState({ currentUser: adminUser });
      const allStageJobs: IngestionJobItem[] = [
        makeJob({ id: 'j_q', status: 'QUEUED', stage_progress: 10 }),
        makeJob({ id: 'j_p', status: 'PARSING', stage_progress: 35 }),
        makeJob({ id: 'j_e', status: 'EMBEDDING', stage_progress: 70 }),
        makeJob({ id: 'j_i', status: 'INDEXED', stage_progress: 100, chunk_count: 42 }),
        makeJob({
          id: 'j_v',
          status: 'NEEDS_VISION_APPROVAL',
          stage_progress: 40,
          flagged_pages: [3, 5],
        }),
        makeJob({ id: 'j_l', status: 'LOCAL_ONLY_PARTIAL', stage_progress: 100, chunk_count: 12 }),
        makeJob({
          id: 'j_f',
          status: 'FAILED',
          stage_progress: 25,
          error_message: 'Docling worker timeout',
          document_id: 'unknown_doc_id',
        }),
      ];

      vi.mocked(ingestionApi.listTrustIngestionJobs).mockResolvedValue(allStageJobs);
      vi.mocked(ingestionApi.retryIngestionJob).mockResolvedValue(
        makeJob({ id: 'j_f', status: 'QUEUED', stage_progress: 0, error_message: null, document_id: 'unknown_doc_id' })
      );
      vi.mocked(docstoreApi.uploadTrustDocument).mockResolvedValue(sampleDoc);

      render(<DocumentIngestionView />);

      expect(await screen.findByText('42 chunks')).toBeInTheDocument();
      expect(screen.getByText('QUEUED')).toBeInTheDocument();
      expect(screen.getByText('PARSING')).toBeInTheDocument();
      expect(screen.getByText('EMBEDDING')).toBeInTheDocument();
      expect(screen.getByText('INDEXED')).toBeInTheDocument();
      expect(screen.getByText('NEEDS_VISION_APPROVAL')).toBeInTheDocument();
      expect(screen.getByText('LOCAL_ONLY_PARTIAL')).toBeInTheDocument();
      expect(screen.getByText('Partial — Unreadable Pages Excluded (Local Only)')).toBeInTheDocument();
      expect(screen.getByText('FAILED')).toBeInTheDocument();

      const partialCard = screen.getByText('LOCAL_ONLY_PARTIAL').closest('article')!;
      const partialBar = within(partialCard).getByRole('progressbar');
      expect(partialBar).toHaveStyle({ width: '75%' });
      expect(partialBar.className).toContain('bg-amber-500');
      expect(partialBar.className).not.toContain('bg-emerald-500');
      expect(partialBar.className).not.toContain('bg-emerald-600');
      expect(screen.getByText('Docling worker timeout')).toBeInTheDocument();
      expect(screen.getByText('unknown_doc_id')).toBeInTheDocument();
      expect(within(partialCard).getByText('Trust Deed')).toBeInTheDocument();
      expect(screen.getByText(/local document parser detected low text density/i)).toBeInTheDocument();
      expect(screen.getByText(/pages 3, 5/i)).toBeInTheDocument();

      // Retry FAILED job
      fireEvent.click(screen.getByRole('button', { name: /retry/i }));
      await waitFor(() => {
        expect(ingestionApi.retryIngestionJob).toHaveBeenCalledWith('j_f');
      });

      // Invalid file extension rejected client-side and clears native file input value
      const fileInput = screen.getByLabelText(/document file/i) as HTMLInputElement;
      fireEvent.change(fileInput, {
        target: { files: [new File(['bad'], 'script.exe', { type: 'application/octet-stream' })] },
      });
      expect(screen.getByText(/unsupported file type/i)).toBeInTheDocument();
      expect(fileInput.value).toBe('');

      // Valid file upload submits and refreshes jobs
      const validFile = new File(['%PDF-1.4'], 'restated_deed.pdf', { type: 'application/pdf' });
      fireEvent.change(fileInput, { target: { files: [validFile] } });
      fireEvent.change(screen.getByLabelText(/document title/i), {
        target: { value: 'Restated Trust Deed' },
      });
      fireEvent.change(screen.getByLabelText(/document family/i), {
        target: { value: 'trust_deed' },
      });
      fireEvent.change(screen.getByLabelText(/effective date/i), {
        target: { value: '2026-03-15' },
      });
      fireEvent.change(screen.getByLabelText(/jurisdiction/i), {
        target: { value: 'Jersey' },
      });
      fireEvent.change(screen.getByLabelText(/supersedes document/i), {
        target: { value: 'doc_1' },
      });

      fireEvent.click(screen.getByRole('button', { name: /upload & enqueue/i }));

      await waitFor(() => {
        expect(docstoreApi.uploadTrustDocument).toHaveBeenCalledWith('trust_rw', expect.any(FormData));
      });
      const uploadedFd = vi.mocked(docstoreApi.uploadTrustDocument).mock.calls[0][1];
      expect(uploadedFd.get('title')).toBe('Restated Trust Deed');
      expect(uploadedFd.get('document_family')).toBe('trust_deed');
      expect(uploadedFd.get('supersedes_doc_id')).toBe('doc_1');
    });

    it('uploads to ORG_REFERENCE when Org Reference Library is selected', async () => {
      useEnterpriseStore.setState({ currentUser: adminUser });
      vi.mocked(docstoreApi.uploadReferenceDocument).mockResolvedValue({
        ...sampleDoc,
        id: 'ref_1',
        corpus_type: 'ORG_REFERENCE',
        trust_id: null,
      });

      render(<DocumentIngestionView />);

      const selector = await screen.findByLabelText(/target corpus/i);
      await waitFor(() => {
        expect(within(selector).getByRole('option', { name: /org reference library/i })).toBeInTheDocument();
      });
      fireEvent.change(selector, { target: { value: 'ORG_REFERENCE' } });

      const validFile = new File(['PK'], 'guidance.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      fireEvent.change(screen.getByLabelText(/document file/i), { target: { files: [validFile] } });
      fireEvent.change(screen.getByLabelText(/document title/i), { target: { value: 'Tax Note 2026' } });

      fireEvent.click(screen.getByRole('button', { name: /upload & enqueue/i }));

      await waitFor(() => {
        expect(docstoreApi.uploadReferenceDocument).toHaveBeenCalledWith(expect.any(FormData));
      });
    });

    it('polls every 4 seconds while active jobs exist and stops automatically once settled', async () => {
      vi.useFakeTimers();
      useEnterpriseStore.setState({ currentUser: adminUser });
      useDocStore.setState({ trusts: [readWriteTrust], trustDocuments: [sampleDoc] });

      vi.mocked(ingestionApi.listTrustIngestionJobs)
        .mockResolvedValueOnce([makeJob({ id: 'j_poll', status: 'PARSING', stage_progress: 40 })])
        .mockResolvedValueOnce([makeJob({ id: 'j_poll', status: 'INDEXED', stage_progress: 100, chunk_count: 9 })]);

      render(<DocumentIngestionView />);

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(ingestionApi.listTrustIngestionJobs).toHaveBeenCalledTimes(1);

      await act(async () => {
        vi.advanceTimersByTime(4000);
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(ingestionApi.listTrustIngestionJobs).toHaveBeenCalledTimes(2);
      expect(screen.getByText('INDEXED')).toBeInTheDocument();

      // Advance again: polling must have stopped now that zero active jobs remain
      await act(async () => {
        vi.advanceTimersByTime(8000);
        await Promise.resolve();
      });
      expect(ingestionApi.listTrustIngestionJobs).toHaveBeenCalledTimes(2);
    });
  });

  describe('VisionApprovalModal (Per-Doc Egress Gate)', () => {
    it('opens from NEEDS_VISION_APPROVAL card, displays enabled egress warning, and approves or declines', async () => {
      useEnterpriseStore.setState({ currentUser: adminUser });
      const visionJob = makeJob({
        id: 'j_vis',
        status: 'NEEDS_VISION_APPROVAL',
        flagged_pages: [2, 7],
      });
      vi.mocked(ingestionApi.listTrustIngestionJobs).mockResolvedValue([visionJob]);
      vi.mocked(ingestionApi.approveVisionEgress).mockResolvedValue({
        ...visionJob,
        status: 'QUEUED',
        vision_provider_used: 'gemini',
      });
      vi.mocked(ingestionApi.declineVisionEgress).mockResolvedValue({
        ...visionJob,
        status: 'LOCAL_ONLY_PARTIAL',
      });

      render(<DocumentIngestionView />);

      const reviewBtn = await screen.findByRole('button', { name: /review egress gate/i });
      fireEvent.click(reviewBtn);

      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getAllByText(/gemini vision/i).length).toBeGreaterThan(0);
      expect(within(dialog).getByText(/permanently recorded/i)).toBeInTheDocument();
      expect(within(dialog).getByText(/2, 7/)).toBeInTheDocument();

      const approveBtn = within(dialog).getByRole('button', { name: /approve external ocr \(logged\)/i });
      expect(approveBtn).toBeEnabled();
      expect(approveBtn.className).toContain('bg-amber-600');
      expect(approveBtn.className).toContain('hover:bg-amber-700');
      expect(approveBtn.className).toContain('border-amber-700');
      expect(approveBtn.className).not.toContain('bg-accent-primary');
      fireEvent.click(approveBtn);

      await waitFor(() => {
        expect(ingestionApi.approveVisionEgress).toHaveBeenCalledWith('j_vis');
      });

      // Re-open with empty flagged_pages & disabled external vision
      const onApprove = vi.fn().mockResolvedValue(undefined);
      const onDecline = vi.fn().mockResolvedValue(undefined);
      const onClose = vi.fn();

      render(
        <VisionApprovalModal
          isOpen={true}
          job={{ ...visionJob, flagged_pages: [] }}
          documentTitle="Degraded Scan.pdf"
          externalVisionEnabled={false}
          onClose={onClose}
          onApprove={onApprove}
          onDecline={onDecline}
        />
      );

      expect(
        screen.getByText(/External Vision OCR is disabled by your Organization Administrator/i)
      ).toBeInTheDocument();
      const disabledApprove = screen.getAllByRole('button', { name: /approve external ocr \(logged\)/i });
      expect(disabledApprove[disabledApprove.length - 1]).toBeDisabled();

      const keepLocalBtns = screen.getAllByRole('button', { name: /keep local only/i });
      fireEvent.click(keepLocalBtns[keepLocalBtns.length - 1]);
      await waitFor(() => {
        expect(onDecline).toHaveBeenCalledWith('j_vis');
      });
    });

    it('renders nothing when closed or job is null and surfaces modal error', () => {
      const { container } = render(
        <VisionApprovalModal
          isOpen={false}
          job={null}
          externalVisionEnabled={true}
          onClose={vi.fn()}
          onApprove={vi.fn()}
          onDecline={vi.fn()}
        />
      );
      expect(container).toBeEmptyDOMElement();

      render(
        <VisionApprovalModal
          isOpen={true}
          job={makeJob({ id: 'j_err', status: 'NEEDS_VISION_APPROVAL' })}
          externalVisionEnabled={true}
          error="EXTERNAL_VISION_DISABLED"
          onClose={vi.fn()}
          onApprove={vi.fn()}
          onDecline={vi.fn()}
        />
      );
      expect(screen.getByText('EXTERNAL_VISION_DISABLED')).toBeInTheDocument();
    });
  });

  describe('EmbeddingProfilePanel (Admin Blue/Green Re-Index)', () => {
    it('disables Cut Over until 100% backfill and enables cutover at 100%', async () => {
      const onRefresh = vi.fn().mockResolvedValue(undefined);
      const onStartReindex = vi.fn().mockResolvedValue(undefined);
      const onCutover = vi.fn().mockResolvedValue(undefined);

      const { rerender } = render(
        <EmbeddingProfilePanel
          status={{
            ...baseProfileStatus,
            candidate_profile: {
              id: 'prof_cand',
              organization_id: 'org_1',
              provider: 'ollama',
              model_name: 'bge-m3',
              dimensions: 1024,
              status: 'backfilling',
              created_at: '2026-12-08T01:00:00Z',
              activated_at: null,
            },
            total_chunks: 100,
            reindexed_chunks: 40,
            progress_pct: 40,
          }}
          onRefresh={onRefresh}
          onStartReindex={onStartReindex}
          onCutover={onCutover}
        />
      );

      expect(screen.getByText('40 / 100 chunks (40%)')).toBeInTheDocument();
      expect(screen.getByText(/1024 dimensions/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /cut over active profile/i })).toBeDisabled();
      expect(screen.getByRole('button', { name: /start search index re-index/i })).toBeDisabled();

      // At 100%, Cut Over becomes enabled
      rerender(
        <EmbeddingProfilePanel
          status={{
            ...baseProfileStatus,
            candidate_profile: {
              id: 'prof_cand',
              organization_id: 'org_1',
              provider: 'ollama',
              model_name: 'bge-m3',
              dimensions: 1024,
              status: 'backfilling',
              created_at: '2026-12-08T01:00:00Z',
              activated_at: null,
            },
            total_chunks: 100,
            reindexed_chunks: 100,
            progress_pct: 100,
          }}
          onRefresh={onRefresh}
          onStartReindex={onStartReindex}
          onCutover={onCutover}
        />
      );

      const cutoverBtn = screen.getByRole('button', { name: /cut over active profile/i });
      expect(cutoverBtn).toBeEnabled();
      fireEvent.click(cutoverBtn);
      await waitFor(() => {
        expect(onCutover).toHaveBeenCalledWith('prof_cand');
      });

      // Rejected cutover and rejected startReindex are caught cleanly without unhandled rejections
      onCutover.mockRejectedValueOnce(new Error('BACKFILL_INCOMPLETE'));
      fireEvent.click(cutoverBtn);
      await waitFor(() => {
        expect(onCutover).toHaveBeenCalledTimes(2);
      });

      // Without candidate profile, admin can stage a new re-index
      rerender(
        <EmbeddingProfilePanel
          status={{ ...baseProfileStatus, active_profile: null, candidate_profile: null, total_chunks: 0 }}
          error="REINDEX_ERROR"
          onRefresh={onRefresh}
          onStartReindex={onStartReindex}
          onCutover={onCutover}
        />
      );

      expect(screen.getByText('REINDEX_ERROR')).toBeInTheDocument();

      // Invalid re-index submit (empty model or invalid dims)
      fireEvent.submit(screen.getByLabelText(/candidate model name/i).closest('form')!);
      expect(onStartReindex).not.toHaveBeenCalled();

      fireEvent.change(screen.getByLabelText(/candidate model name/i), {
        target: { value: 'bge-m3' },
      });
      fireEvent.change(screen.getByLabelText(/vector dimensions/i), {
        target: { value: '768' },
      });
      fireEvent.click(screen.getByRole('button', { name: /start search index re-index/i }));

      await waitFor(() => {
        expect(onStartReindex).toHaveBeenCalledWith({
          model_name: 'bge-m3',
          dimensions: 768,
          provider: 'ollama',
        });
      });

      onStartReindex.mockRejectedValueOnce(new Error('REINDEX_CONFLICT'));
      fireEvent.change(screen.getByLabelText(/candidate model name/i), {
        target: { value: 'bge-m3-next' },
      });
      fireEvent.click(screen.getByRole('button', { name: /start search index re-index/i }));
      await waitFor(() => {
        expect(onStartReindex).toHaveBeenCalledTimes(2);
      });

      // Zero-chunk backfill edge case: disabled at 0% and enabled at 100%
      rerender(
        <EmbeddingProfilePanel
          status={{
            active_profile: null,
            candidate_profile: {
              id: 'prof_zero',
              organization_id: 'org_1',
              provider: 'ollama',
              model_name: 'bge-m3',
              dimensions: 1024,
              status: 'backfilling',
              created_at: '2026-12-08T01:00:00Z',
              activated_at: null,
            },
            total_chunks: 0,
            reindexed_chunks: 0,
            progress_pct: 0,
          }}
          onRefresh={onRefresh}
          onStartReindex={onStartReindex}
          onCutover={onCutover}
        />
      );
      expect(screen.getByRole('button', { name: /cut over active profile/i })).toBeDisabled();

      rerender(
        <EmbeddingProfilePanel
          status={null}
          onRefresh={onRefresh}
          onStartReindex={onStartReindex}
          onCutover={onCutover}
        />
      );
      expect(screen.getByText(/no active search index model configured/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /refresh status/i }));
      expect(onRefresh).toHaveBeenCalled();
    });
  });

  describe('EnterpriseDashboard Ingestion Tab Gating', () => {
    it('hides Ingestion tab when rag_ingestion is false or user has no writable trusts, and renders DocumentIngestionView when authorized', async () => {
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: regularUser,
      });
      vi.mocked(docstoreApi.listTrusts).mockResolvedValue([readOnlyTrust]);
      useFeatureFlagsStore.setState({
        flags: { docstore: true, rag_ingestion: false, rag_search: false, kb_chat: false },
        loaded: true,
      });

      const { rerender } = render(<EnterpriseDashboard />);
      expect(screen.queryByRole('button', { name: /^ingestion$/i })).not.toBeInTheDocument();

      // Enable rag_ingestion for non-admin with only READ_ONLY trust -> still hidden
      useFeatureFlagsStore.setState({
        flags: { docstore: true, rag_ingestion: true, rag_search: false, kb_chat: false },
        loaded: true,
      });
      rerender(<EnterpriseDashboard />);
      await waitFor(() => {
        expect(docstoreApi.listTrusts).toHaveBeenCalled();
      });
      expect(screen.queryByRole('button', { name: /^ingestion$/i })).not.toBeInTheDocument();

      // Grant READ_WRITE trust -> Ingestion tab appears and mounts DocumentIngestionView
      vi.mocked(docstoreApi.listTrusts).mockResolvedValue([readWriteTrust]);
      useDocStore.setState({ trusts: [readWriteTrust] });
      rerender(<EnterpriseDashboard />);

      const ingestionTab = await screen.findByRole('button', { name: /^ingestion$/i });
      fireEvent.click(ingestionTab);

      expect(await screen.findByText(/zero-egress pipeline/i)).toBeInTheDocument();
    });
  });

  describe('Edge Cases & Full Branch Coverage', () => {
    it('handles upload errors, file clearing, invalid target fallback, queue refresh, store errors, and modal close/decline inside DocumentIngestionView', async () => {
      useEnterpriseStore.setState({ currentUser: adminUser });
      const deletedDoc: DocstoreDocument = { ...sampleDoc, id: 'doc_del', status: 'DELETED' };
      vi.mocked(docstoreApi.listTrustDocuments).mockResolvedValue([sampleDoc, deletedDoc]);

      const visionJob = makeJob({
        id: 'j_vis_2',
        status: 'NEEDS_VISION_APPROVAL',
        flagged_pages: [],
      });
      const failedNullMsg = makeJob({
        id: 'j_fail_null',
        status: 'FAILED',
        error_message: null,
      });

      vi.mocked(ingestionApi.listTrustIngestionJobs).mockResolvedValue([visionJob, failedNullMsg]);
      vi.mocked(ingestionApi.declineVisionEgress).mockResolvedValue({
        ...visionJob,
        status: 'LOCAL_ONLY_PARTIAL',
      });
      vi.mocked(enterpriseApi.getLlmStatus).mockRejectedValueOnce(new Error('LLM status unavailable'));
      vi.mocked(docstoreApi.uploadTrustDocument)
        .mockRejectedValueOnce(new Error('UPLOAD_ERR'))
        .mockRejectedValueOnce('non-error');

      render(<DocumentIngestionView />);

      expect(await screen.findByText('Document ingestion failed.')).toBeInTheDocument();

      // Open and close VisionApprovalModal via X, then re-open and Keep Local Only
      fireEvent.click(screen.getByRole('button', { name: /review egress gate/i }));
      fireEvent.click(screen.getByRole('button', { name: /close egress gate dialog/i }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /review egress gate/i }));
      expect(
        screen.getByText(/External Vision OCR is disabled by your Organization Administrator/i)
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /keep local only/i }));
      await waitFor(() => {
        expect(ingestionApi.declineVisionEgress).toHaveBeenCalledWith('j_vis_2');
      });

      // Manual queue refresh button
      fireEvent.click(screen.getByRole('button', { name: /^refresh$/i }));
      await waitFor(() => {
        expect(ingestionApi.listTrustIngestionJobs).toHaveBeenCalledTimes(2);
      });

      // Invalid form submit early return
      const fileInput = screen.getByLabelText(/document file/i);
      fireEvent.submit(fileInput.closest('form')!);
      expect(docstoreApi.uploadTrustDocument).not.toHaveBeenCalled();

      // File clear (empty files) + valid upload error branches (Error and non-Error)
      fireEvent.change(fileInput, { target: { files: [] } });
      fireEvent.change(fileInput, {
        target: { files: [new File(['%PDF-1.4'], 'err.pdf', { type: 'application/pdf' })] },
      });
      fireEvent.change(screen.getByLabelText(/document title/i), {
        target: { value: 'Error Test Doc' },
      });

      fireEvent.click(screen.getByRole('button', { name: /upload & enqueue/i }));
      expect(await screen.findByText('UPLOAD_ERR')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /upload & enqueue/i }));
      expect(await screen.findByText('Failed to enqueue document')).toBeInTheDocument();

      // Selecting an invalid/unknown target value exercises parseTargetValue fallback
      const selector = screen.getByLabelText(/target corpus/i);
      fireEvent.change(selector, { target: { value: '' } });
      await waitFor(() => {
        expect(ingestionApi.listTrustIngestionJobs).toHaveBeenCalledTimes(3);
      });

      // Store error banner and pollError banner rendering & dismiss buttons independently
      act(() => {
        useIngestionStore.setState({ error: 'STORE_QUEUE_ERR', pollError: 'SYNC_TIMEOUT' });
      });
      expect(await screen.findByText('STORE_QUEUE_ERR')).toBeInTheDocument();
      expect(screen.getByText(/SYNC_TIMEOUT/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /dismiss sync warning/i }));
      expect(screen.queryByText(/SYNC_TIMEOUT/)).not.toBeInTheDocument();
      expect(screen.getByText('STORE_QUEUE_ERR')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /dismiss error/i }));
      expect(screen.queryByText('STORE_QUEUE_ERR')).not.toBeInTheDocument();
    });

    it('catches failed retry, approveVision, and declineVision errors cleanly inside modal and page banner', async () => {
      useEnterpriseStore.setState({ currentUser: adminUser });
      const visionJob = makeJob({
        id: 'j_vis_err',
        status: 'NEEDS_VISION_APPROVAL',
        flagged_pages: [1],
      });
      const failedJob = makeJob({
        id: 'j_retry_err',
        status: 'FAILED',
        error_message: 'Initial failure',
      });
      vi.mocked(ingestionApi.listTrustIngestionJobs).mockResolvedValue([visionJob, failedJob]);
      vi.mocked(ingestionApi.retryIngestionJob).mockRejectedValueOnce(new Error('RETRY_DENIED'));
      vi.mocked(ingestionApi.approveVisionEgress).mockRejectedValueOnce(new Error('VISION_APPROVE_DENIED'));
      vi.mocked(ingestionApi.declineVisionEgress).mockRejectedValueOnce(new Error('VISION_DECLINE_DENIED'));

      render(<DocumentIngestionView />);

      await screen.findByText('Initial failure');

      // Retry failure surfaces in page error banner
      fireEvent.click(screen.getByRole('button', { name: /retry/i }));
      expect(await screen.findByText('RETRY_DENIED')).toBeInTheDocument();

      // Opening modal clears stale error; approve/decline failures surface inside modal
      fireEvent.click(screen.getByRole('button', { name: /review egress gate/i }));
      const dialog = screen.getByRole('dialog');
      expect(within(dialog).queryByText('RETRY_DENIED')).not.toBeInTheDocument();

      fireEvent.click(within(dialog).getByRole('button', { name: /approve external ocr \(logged\)/i }));
      expect(await within(dialog).findByText('VISION_APPROVE_DENIED')).toBeInTheDocument();

      fireEvent.click(within(dialog).getByRole('button', { name: /keep local only/i }));
      expect(await within(dialog).findByText('VISION_DECLINE_DENIED')).toBeInTheDocument();

      // Closing modal clears the error
      fireEvent.click(within(dialog).getByRole('button', { name: /close egress gate dialog/i }));
      expect(screen.queryByText('VISION_DECLINE_DENIED')).not.toBeInTheDocument();
    });

    it('handles unmount before async loadTrusts/getLlmStatus resolve without state updates', async () => {
      useEnterpriseStore.setState({ currentUser: adminUser });
      let resolveTrusts!: (v: TrustSummary[]) => void;
      let resolveLlm!: (v: any) => void;
      let rejectLlm!: (e: unknown) => void;

      vi.mocked(docstoreApi.listTrusts).mockImplementationOnce(
        () => new Promise((res) => { resolveTrusts = res; })
      );
      vi.mocked(enterpriseApi.getLlmStatus).mockImplementationOnce(
        () => new Promise((res) => { resolveLlm = res; })
      );

      const { unmount } = render(<DocumentIngestionView />);
      unmount();

      await act(async () => {
        resolveTrusts([readWriteTrust]);
        resolveLlm({
          gemini_configured: true,
          ollama_configured: true,
          allow_gemini_vision_fallback: true,
          gemini_model: null,
          default_provider: 'ollama',
        });
        await Promise.resolve();
      });

      // Also cover rejected getLlmStatus after unmount
      vi.mocked(docstoreApi.listTrusts).mockResolvedValueOnce([]);
      vi.mocked(enterpriseApi.getLlmStatus).mockImplementationOnce(
        () => new Promise((_, rej) => { rejectLlm = rej; })
      );
      const { unmount: unmount2 } = render(<DocumentIngestionView />);
      unmount2();

      await act(async () => {
        rejectLlm(new Error('aborted'));
        await Promise.resolve();
      });
    });

    it('supports switching between trusts via select dropdown', async () => {
      const secondRwTrust: TrustSummary = {
        ...readWriteTrust,
        id: 'trust_rw_2',
        name: 'Second Writable Trust',
      };
      useEnterpriseStore.setState({ currentUser: regularUser });
      useIngestionStore.setState({ selectedTarget: { kind: 'TRUST', trustId: 'trust_rw' } });
      vi.mocked(docstoreApi.listTrusts).mockResolvedValue([readWriteTrust, secondRwTrust]);
      vi.mocked(enterpriseApi.getLlmStatus).mockResolvedValueOnce({
        gemini_configured: false,
        ollama_configured: true,
        gemini_model: null,
        default_provider: 'ollama',
      });

      render(<DocumentIngestionView />);

      const selector = await screen.findByLabelText(/target corpus/i);
      await waitFor(() => {
        expect(ingestionApi.listTrustIngestionJobs).toHaveBeenCalledWith('trust_rw');
        expect(within(selector).getByRole('option', { name: /second writable trust/i })).toBeInTheDocument();
      });

      fireEvent.change(selector, { target: { value: 'TRUST:trust_rw_2' } });
      await waitFor(() => {
        expect(ingestionApi.listTrustIngestionJobs).toHaveBeenCalledWith('trust_rw_2');
      });

      const familySelect = screen.getByLabelText(/document family/i);
      const optionValues = within(familySelect)
        .getAllByRole('option')
        .map((opt) => (opt as HTMLOptionElement).value);
      expect(optionValues).toEqual(DOCUMENT_FAMILY_OPTIONS.map((opt) => opt.value));
    });

    it('renders LOCAL_ONLY_PARTIAL re-open egress gate when external vision is enabled and admin-disabled note when disabled', async () => {
      useEnterpriseStore.setState({ currentUser: regularUser });
      const partialJob = makeJob({
        id: 'j_partial_1',
        status: 'LOCAL_ONLY_PARTIAL',
        stage_progress: 100,
        chunk_count: 14,
      });
      vi.mocked(ingestionApi.listTrustIngestionJobs).mockResolvedValue([partialJob]);

      // 1) External vision enabled -> shows Review Egress Gate button and opens modal
      const { unmount } = render(<DocumentIngestionView />);
      expect(await screen.findByText('Partial — Unreadable Pages Excluded (Local Only)')).toBeInTheDocument();
      const reviewBtn = screen.getByRole('button', { name: /review egress gate/i });
      fireEvent.click(reviewBtn);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      unmount();

      // 2) External vision disabled -> shows disabled-by-admin note and hides Review Egress Gate button
      useIngestionStore.getState().reset();
      useDocStore.getState().reset();
      vi.mocked(enterpriseApi.getLlmStatus).mockResolvedValueOnce({
        gemini_configured: false,
        ollama_configured: true,
        gemini_model: null,
        allow_gemini_vision_fallback: false,
        default_provider: 'ollama',
      });

      render(<DocumentIngestionView />);
      expect(await screen.findByText('Partial — Unreadable Pages Excluded (Local Only)')).toBeInTheDocument();
      expect(
        screen.getByText(/external ocr is disabled by your organization administrator/i)
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /review egress gate/i })).not.toBeInTheDocument();
    });
  });
});
