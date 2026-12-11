import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import * as pdfjsLib from 'pdfjs-dist';
import { KnowledgeResearchPage } from '../KnowledgeResearchPage';
import { ChartKnowledgePane } from '../ChartKnowledgePane';
import {
  buildContentUrlForDocument,
  hitToCitationTarget,
  resolveCitationForViewer,
} from '../citationDocumentResolver';
import { EnterpriseDashboard } from '../../dashboard/EnterpriseDashboard';
import { EnterpriseChartWorkspace } from '../../editor/EnterpriseChartWorkspace';
import { useKnowledgeStore } from '../../../store/useKnowledgeStore';
import { useDocStore } from '../../../store/useDocStore';
import { useEnterpriseStore } from '../../../store/useEnterpriseStore';
import { useFeatureFlagsStore } from '../../../store/useFeatureFlagsStore';
import { useStructureStore } from '@client/store/useStructureStore';
import * as knowledgeApi from '../../../services/knowledgeApi';
import * as docstoreApi from '../../../services/docstoreApi';
import * as enterpriseApi from '../../../services/enterpriseApi';
import type { DocstoreDocument, TrustSummary } from '../../../types/docstore';
import type { RetrievalHit } from '../../../types/knowledge';
import type { ChartSummaryItem, EnterpriseUser } from '../../../types/enterprise';

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(),
}));

vi.mock('../../../services/knowledgeApi', () => ({
  searchTrustCorpus: vi.fn(),
  searchOrgReferenceCorpus: vi.fn(),
  askTrustCorpus: vi.fn(),
  askOrgReferenceCorpus: vi.fn(),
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
  getTrustDocumentContentUrl: (t: string, d: string) =>
    `/api/v1/trusts/${encodeURIComponent(t)}/documents/${encodeURIComponent(d)}/content`,
  getReferenceDocumentContentUrl: (d: string) =>
    `/api/v1/reference-docs/${encodeURIComponent(d)}/content`,
}));

vi.mock('../../../services/enterpriseApi', () => ({
  listCharts: vi.fn(),
  listUsers: vi.fn(),
  getMfaStatus: vi.fn(),
  getChart: vi.fn(),
  updateChart: vi.fn(),
  getLlmConfigStatus: vi.fn(),
  analyzeOcrImage: vi.fn(),
  logout: vi.fn(),
}));

vi.mock('@client/App', () => ({
  default: ({ headerLeftSlot, headerRightSlot }: any) => (
    <div data-testid="mock-client-app">
      <div>{headerLeftSlot}</div>
      <div>{headerRightSlot}</div>
    </div>
  ),
}));

const mockUser: EnterpriseUser = {
  id: 'usr_1',
  email: 'officer@acme.com',
  role: 'admin',
  is_primary_admin: true,
  status: 'active',
  organization_id: 'org_1',
  organization_name: 'Acme Fiduciary',
  email_domain: 'acme.com',
};

const trustAlpha: TrustSummary = {
  id: 'trust_alpha',
  name: 'Sterling Family Trust',
  code: 'SFT-1',
  jurisdiction: 'Jersey',
  status: 'ACTIVE',
  permission: 'READ_WRITE',
  created_at: '2026-01-01T00:00:00Z',
};

const trustBeta: TrustSummary = {
  id: 'trust_beta',
  name: 'Meridian Trust',
  code: 'MT-2',
  jurisdiction: 'Guernsey',
  status: 'ACTIVE',
  permission: 'READ_ONLY',
  created_at: '2026-02-01T00:00:00Z',
};

const trustDoc: DocstoreDocument = {
  id: 'doc_trust_1',
  corpus_type: 'CLIENT_TRUST',
  trust_id: 'trust_alpha',
  title: 'Sterling Trust Deed',
  filename: 'sterling_deed.pdf',
  document_family: 'trust_deed',
  effective_date: '2025-05-01',
  jurisdiction: 'Jersey',
  version: 1,
  supersedes_doc_id: null,
  status: 'ACTIVE',
  mime_type: 'application/pdf',
  size_bytes: 2048,
  ingestion_status: 'INDEXED',
};

const refDoc: DocstoreDocument = {
  id: 'doc_ref_1',
  corpus_type: 'ORG_REFERENCE',
  trust_id: null,
  title: 'Jersey Fiduciary Practice Note',
  filename: 'jersey_practice.pdf',
  document_family: 'tax_legal_guidance',
  effective_date: '2026-01-01',
  jurisdiction: 'Jersey',
  version: 2,
  supersedes_doc_id: null,
  status: 'ACTIVE',
  mime_type: 'application/pdf',
  size_bytes: 4096,
  ingestion_status: 'INDEXED',
};

const trustHit: RetrievalHit = {
  chunk_id: 'chk_t1',
  relevance_score: 0.96,
  provenance: {
    doc_id: 'doc_trust_1',
    doc_title: 'Sterling Trust Deed',
    corpus_type: 'CLIENT_TRUST',
    document_family: 'trust_deed',
    effective_date: '2025-05-01',
    page_start: 3,
    page_end: 3,
    clause_ref: 'Clause 5.1',
    verbatim_quote: 'Trustees may distribute income at their absolute discretion.',
    is_superseded: false,
    bbox: { l: 0.1, t: 0.2, r: 0.8, b: 0.4 },
  },
};

const refHit: RetrievalHit = {
  chunk_id: 'chk_r1',
  relevance_score: 0.88,
  provenance: {
    doc_id: 'doc_ref_1',
    doc_title: 'Jersey Fiduciary Practice Note',
    corpus_type: 'ORG_REFERENCE',
    document_family: 'tax_legal_guidance',
    effective_date: '2026-01-01',
    page_start: 2,
    page_end: 2,
    clause_ref: 'Sec 3',
    verbatim_quote: 'Fiduciary distributions must record trustee deliberations.',
    is_superseded: false,
    bbox: [0.1, 0.1, 0.7, 0.3],
  },
};

const mockChart: ChartSummaryItem = {
  id: 'chart_101',
  trust_id: 'trust_alpha',
  chartTitle: 'Sterling Structure',
  effectiveDate: '2026-10-01',
  entityCount: 2,
  version: 1,
  permission: 'READ_ONLY',
  created_at: '2026-10-01T00:00:00Z',
  updated_at: '2026-10-01T00:00:00Z',
};

function setupPdfMock() {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as any);
  const renderSpy = vi.fn().mockReturnValue({ promise: Promise.resolve() });
  const getPageSpy = vi.fn().mockResolvedValue({
    getViewport: ({ scale }: { scale: number }) => ({ width: 500 * scale, height: 700 * scale }),
    render: renderSpy,
  });
  vi.mocked(pdfjsLib.getDocument).mockReturnValue({
    promise: Promise.resolve({
      numPages: 6,
      getPage: getPageSpy,
      destroy: vi.fn(),
    }),
  } as any);
  return { getPageSpy };
}

describe('Knowledge Shells & App Wiring (TDD)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useKnowledgeStore.getState().reset();
    useDocStore.getState().reset();
    useEnterpriseStore.getState().reset();
    useFeatureFlagsStore.getState().resetFeatureFlags();
    useStructureStore.getState().clearCanvas();
    setupPdfMock();
    vi.mocked(docstoreApi.listTrusts).mockResolvedValue([trustAlpha, trustBeta]);
    vi.mocked(docstoreApi.listTrustDocuments).mockResolvedValue([trustDoc]);
    vi.mocked(docstoreApi.listReferenceDocuments).mockResolvedValue([refDoc]);
    vi.mocked(docstoreApi.fetchDocumentContentBlob).mockResolvedValue(new ArrayBuffer(16));
    vi.mocked(enterpriseApi.listCharts).mockResolvedValue([mockChart]);
    vi.mocked(enterpriseApi.listUsers).mockResolvedValue({ users: [mockUser], admin_count: 1 });
    vi.mocked(enterpriseApi.getMfaStatus).mockResolvedValue({
      mfa_enrolled: true,
      backup_codes_remaining: 3,
      backup_codes_total: 3,
      authenticated_via_backup_code: false,
      has_pending_rotation: false,
    });
    vi.mocked(enterpriseApi.getLlmConfigStatus).mockResolvedValue({
      gemini_configured: false,
      ollama_configured: true,
      default_provider: 'ollama',
    });
  });

  it('KnowledgeResearchPage renders 2-pane split, jumps SandboxedDocumentViewer to cited page with Gold bbox, and clears doc on scope change', async () => {
    vi.mocked(knowledgeApi.searchTrustCorpus).mockResolvedValueOnce({
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust_alpha',
      egress_mode: 'zero_egress_local',
      hits: [trustHit],
    });
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [refHit],
    });

    useDocStore.setState({ trusts: [trustAlpha, trustBeta] });
    useKnowledgeStore.getState().setScope('trust_alpha');

    render(<KnowledgeResearchPage />);

    expect(screen.getByText(/Select a citation to inspect source provenance/i)).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/Knowledge search query/i);
    fireEvent.change(searchInput, { target: { value: 'distribution discretion' } });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));

    const jumpButtons = await screen.findAllByRole('button', { name: /Jump to p\./i });
    expect(jumpButtons).toHaveLength(2);

    // Click Trust hit -> jumps to page 3 with Gold bbox highlight
    fireEvent.click(screen.getByRole('button', { name: /Jump to p\.3/i }));

    await waitFor(() => {
      expect(screen.getByTestId('sandboxed-viewer-inline')).toBeInTheDocument();
      expect(screen.getByText(/Page 3 of 6/i)).toBeInTheDocument();
    });
    expect(screen.getByTestId('viewer-provenance-bar')).toHaveTextContent('Clause 5.1 · Page 3');
    expect(screen.getByTestId('pdf-citation-highlight')).toBeInTheDocument();

    // Click Org Reference hit -> loads ref doc and jumps to page 2
    fireEvent.click(screen.getByRole('button', { name: /Jump to p\.2/i }));
    await waitFor(() => {
      expect(screen.getByText(/Page 2 of 6/i)).toBeInTheDocument();
    });
    expect(screen.getByTestId('viewer-provenance-bar')).toHaveTextContent('Org Reference');

    // Switch back to Trust hit, then switch Trust scope -> clears viewer document
    fireEvent.click(screen.getByRole('button', { name: /Jump to p\.3/i }));
    await waitFor(() => {
      expect(screen.getByTestId('viewer-provenance-bar')).toHaveTextContent('Trust Vault');
    });

    fireEvent.change(screen.getByLabelText(/Research Scope/i), { target: { value: 'trust_beta' } });
    await waitFor(() => {
      expect(screen.queryByTestId('sandboxed-viewer-inline')).not.toBeInTheDocument();
    });
  });

  it('KnowledgeResearchPage synthesizes fallback document metadata when doc list lookup returns empty and handles viewer close and ORG_REFERENCE search', async () => {
    vi.mocked(docstoreApi.listTrusts).mockResolvedValueOnce([trustAlpha]);
    vi.mocked(docstoreApi.listTrustDocuments).mockRejectedValue(new Error('list err'));
    vi.mocked(knowledgeApi.searchTrustCorpus).mockResolvedValueOnce({
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust_alpha',
      egress_mode: 'zero_egress_local',
      hits: [
        {
          ...trustHit,
          provenance: { ...trustHit.provenance, is_superseded: true },
        },
      ],
    });
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [],
    });

    useKnowledgeStore.getState().setScope('trust_alpha');
    render(<KnowledgeResearchPage />);

    await waitFor(() => expect(docstoreApi.listTrusts).toHaveBeenCalled());

    fireEvent.change(screen.getByLabelText(/Knowledge search query/i), {
      target: { value: 'distribution' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));

    fireEvent.click(await screen.findByRole('button', { name: /Jump to p\.3/i }));

    await waitFor(() => {
      expect(screen.getByTestId('sandboxed-viewer-inline')).toBeInTheDocument();
    });

    // Close viewer resets to empty provenance state
    fireEvent.click(screen.getByRole('button', { name: /Close viewer/i }));
    expect(screen.getByText(/Select a citation to inspect source provenance/i)).toBeInTheDocument();

    // Switch to ORG_REFERENCE scope and inspect a reference hit directly
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [refHit],
    });
    fireEvent.change(screen.getByLabelText(/Research Scope/i), {
      target: { value: 'ORG_REFERENCE' },
    });
    fireEvent.change(screen.getByLabelText(/Knowledge search query/i), {
      target: { value: 'deliberations' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Jump to p\.2/i }));
    await waitFor(() => {
      expect(screen.getByTestId('viewer-provenance-bar')).toHaveTextContent('Org Reference');
    });
  });

  it('KnowledgeResearchPage supports Jump to Governing Document, cached pools, and keeps ORG_REFERENCE doc across scope switch', async () => {
    const supersededTrustDoc: DocstoreDocument = {
      ...trustDoc,
      id: 'doc_trust_old',
      title: 'Old Trust Deed',
      status: 'SUPERSEDED',
    };
    const governingTrustDoc: DocstoreDocument = {
      ...trustDoc,
      id: 'doc_trust_new',
      title: 'New Governing Deed',
      supersedes_doc_id: 'doc_trust_old',
      status: 'ACTIVE',
    };

    useDocStore.setState({
      trusts: [trustAlpha, trustBeta],
      trustDocuments: [supersededTrustDoc, governingTrustDoc],
      referenceDocuments: [refDoc],
    });

    vi.mocked(knowledgeApi.searchTrustCorpus).mockResolvedValueOnce({
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust_alpha',
      egress_mode: 'zero_egress_local',
      hits: [
        {
          ...trustHit,
          chunk_id: 'chk_old',
          provenance: {
            ...trustHit.provenance,
            doc_id: 'doc_trust_old',
            doc_title: 'Old Trust Deed',
            is_superseded: true,
          },
        },
        refHit,
      ],
    });
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [],
    });

    useKnowledgeStore.getState().setScope('trust_alpha');
    render(<KnowledgeResearchPage />);

    fireEvent.change(screen.getByLabelText(/Knowledge search query/i), {
      target: { value: 'deed' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));

    // Open superseded trust doc -> click Jump to Governing Document
    fireEvent.click(await screen.findByRole('button', { name: /Jump to p\.3/i }));
    const jumpGovBtn = await screen.findByRole('button', { name: /Jump to Governing Document/i });
    fireEvent.click(jumpGovBtn);
    await waitFor(() => {
      expect(screen.getByText('New Governing Deed')).toBeInTheDocument();
    });

    // Open cached ORG_REFERENCE doc, then switch Trust scope -> ORG_REFERENCE doc stays open
    fireEvent.click(screen.getByRole('button', { name: /Jump to p\.2/i }));
    await waitFor(() => {
      expect(screen.getByTestId('viewer-provenance-bar')).toHaveTextContent('Org Reference');
    });
    fireEvent.change(screen.getByLabelText(/Research Scope/i), { target: { value: 'trust_beta' } });
    expect(screen.getByTestId('sandboxed-viewer-inline')).toBeInTheDocument();
  });

  it('citationDocumentResolver handles reference list error and buildContentUrlForDocument fallback edge cases', async () => {
    vi.mocked(docstoreApi.listReferenceDocuments).mockRejectedValueOnce(new Error('ref err'));

    const resolved = await resolveCitationForViewer(
      {
        docId: 'doc_missing_ref',
        docTitle: 'Missing Ref',
        corpusType: 'ORG_REFERENCE',
        page: 1,
        isSuperseded: false,
      },
      [],
      []
    );
    expect(resolved.document.id).toBe('doc_missing_ref');
    expect(resolved.contentUrl).toBe('/api/v1/reference-docs/doc_missing_ref/content');

    expect(
      buildContentUrlForDocument({
        ...trustDoc,
        trust_id: null,
      })
    ).toBeNull();

    const unlinkedTrustTarget = hitToCitationTarget(trustHit);
    expect(unlinkedTrustTarget.trustId).toBeNull();
    const fallbackUnlinked = await resolveCitationForViewer(unlinkedTrustTarget, [trustDoc], [refDoc]);
    expect(fallbackUnlinked.document.trust_id).toBeNull();
    expect(fallbackUnlinked.documentsPool).toEqual([]);
    expect(fallbackUnlinked.contentUrl).toBeNull();

    // Fail closed on listTrustDocuments error: never return cached docs from a different Trust
    vi.mocked(docstoreApi.listTrustDocuments).mockRejectedValueOnce(new Error('trust fetch failed'));
    const crossTrustCachedDoc: DocstoreDocument = { ...trustDoc, id: 'doc_other', trust_id: 'trust_other' };
    const failedTrustView = await resolveCitationForViewer(
      {
        docId: 'doc_trust_1',
        docTitle: 'Sterling Trust Deed',
        corpusType: 'CLIENT_TRUST',
        trustId: 'trust_alpha',
        page: 1,
        isSuperseded: false,
      },
      [crossTrustCachedDoc],
      []
    );
    expect(failedTrustView.documentsPool).toEqual([]);
    expect(failedTrustView.contentUrl).toBe('/api/v1/trusts/trust_alpha/documents/doc_trust_1/content');
  });

  it('ChartKnowledgePane renders unified dock header, collapses filters, opens wide split-capable citation modal with Esc dismissal, handles missing trustId, and supports expand', async () => {
    const supersededTrustDoc: DocstoreDocument = {
      ...trustDoc,
      id: 'doc_trust_old',
      title: 'Old Trust Deed',
      status: 'SUPERSEDED',
    };
    const governingTrustDoc: DocstoreDocument = {
      ...trustDoc,
      id: 'doc_trust_new',
      title: 'New Governing Deed',
      supersedes_doc_id: 'doc_trust_old',
      status: 'ACTIVE',
    };

    vi.mocked(knowledgeApi.searchTrustCorpus).mockResolvedValueOnce({
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust_alpha',
      egress_mode: 'zero_egress_local',
      hits: [
        {
          ...trustHit,
          provenance: {
            ...trustHit.provenance,
            doc_id: 'doc_trust_old',
            doc_title: 'Old Trust Deed',
            is_superseded: true,
          },
        },
      ],
    });
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [
        {
          ...refHit,
          provenance: {
            ...refHit.provenance,
            clause_ref: null,
          },
        },
      ],
    });

    useDocStore.setState({
      trusts: [trustAlpha],
      trustDocuments: [supersededTrustDoc, governingTrustDoc],
      referenceDocuments: [refDoc],
    });
    const onClose = vi.fn();
    const onExpand = vi.fn();

    const { rerender } = render(
      <ChartKnowledgePane
        isOpen={false}
        trustId="trust_alpha"
        permission="READ_ONLY"
        onClose={onClose}
        onExpandToStandalone={onExpand}
      />
    );
    expect(screen.queryByTestId('chart-knowledge-pane')).not.toBeInTheDocument();

    rerender(
      <ChartKnowledgePane
        isOpen={true}
        trustId="trust_alpha"
        permission="READ_ONLY"
        onClose={onClose}
        onExpandToStandalone={onExpand}
      />
    );

    const pane = screen.getByTestId('chart-knowledge-pane');
    expect(pane).toBeInTheDocument();
    // Single unified dock header (no duplicate Chart Knowledge + Knowledge Dossier headers)
    expect(within(pane).getByText('Knowledge · Sterling Family Trust')).toBeInTheDocument();
    expect(within(pane).queryByText('Chart Knowledge')).not.toBeInTheDocument();
    expect(within(pane).queryByText('Knowledge Dossier')).not.toBeInTheDocument();
    expect(within(pane).queryByLabelText(/Research Scope/i)).not.toBeInTheDocument();
    expect(within(pane).getByText('Read-Only')).toBeInTheDocument();

    // Filters popover in dock
    expect(within(pane).queryByLabelText(/Document Family/i)).not.toBeInTheDocument();
    fireEvent.click(within(pane).getByRole('button', { name: /Filters/i }));
    expect(within(pane).getByLabelText(/Document Family/i)).toBeInTheDocument();
    expect(within(pane).getByLabelText(/Include Superseded Deeds/i)).toBeInTheDocument();
    fireEvent.click(within(pane).getByRole('button', { name: /Filters/i }));

    fireEvent.change(within(pane).getByLabelText(/Knowledge search query/i), {
      target: { value: 'income' },
    });
    fireEvent.click(within(pane).getByRole('button', { name: /^Search$/i }));
    fireEvent.click(await within(pane).findByRole('button', { name: /Jump to p\.3/i }));

    // Wide split-capable citation modal opens with left provenance rail beside SandboxedDocumentViewer
    const modal = await screen.findByTestId('chart-citation-modal');
    expect(modal).toBeInTheDocument();
    expect(modal).toHaveAttribute('role', 'dialog');
    expect(modal).toHaveAttribute('aria-modal', 'true');
    expect(modal.className).toContain('max-w-5xl');
    expect(modal.className).toContain('h-[85vh]');

    const rail = within(modal).getByTestId('citation-provenance-rail');
    expect(within(rail).getByText('Old Trust Deed')).toBeInTheDocument();
    expect(within(rail).getByText('Clause 5.1')).toBeInTheDocument();
    expect(within(rail).getByText('p.3')).toBeInTheDocument();
    expect(within(rail).getByText('SUPERSEDED')).toBeInTheDocument();
    expect(
      within(rail).getByText('Trustees may distribute income at their absolute discretion.')
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(within(modal).getByText(/Page 3 of 6/i)).toBeInTheDocument();
    });
    fireEvent.click(within(modal).getByRole('button', { name: /Jump to Governing Document/i }));
    await waitFor(() => {
      expect(within(modal).getByText('New Governing Deed')).toBeInTheDocument();
    });

    // Escape key dismisses citation modal
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('chart-citation-modal')).not.toBeInTheDocument();

    // Open active reference hit without clause_ref -> shows ACTIVE badge and closes via Close viewer button
    fireEvent.click(within(pane).getByRole('button', { name: /Jump to p\.2/i }));
    const activeModal = await screen.findByTestId('chart-citation-modal');
    const activeRail = within(activeModal).getByTestId('citation-provenance-rail');
    expect(within(activeRail).getByText('ACTIVE')).toBeInTheDocument();
    expect(within(activeRail).getByText('p.2')).toBeInTheDocument();
    fireEvent.click(within(activeModal).getByRole('button', { name: /Close viewer/i }));
    expect(screen.queryByTestId('chart-citation-modal')).not.toBeInTheDocument();

    // Close pane
    fireEvent.click(within(pane).getByRole('button', { name: /Close knowledge pane/i }));
    expect(onClose).toHaveBeenCalledTimes(1);

    // Missing trustId renders fail-closed notice with Knowledge Dossier fallback title
    rerender(
      <ChartKnowledgePane
        isOpen={true}
        trustId={null}
        permission="READ_WRITE"
        onClose={onClose}
        onExpandToStandalone={onExpand}
      />
    );
    expect(screen.getByText('Knowledge Dossier')).toBeInTheDocument();
    expect(screen.queryByText('Read-Only')).not.toBeInTheDocument();
    expect(screen.getByText(/not linked to a Trust Vault/i)).toBeInTheDocument();
  });

  it('EnterpriseDashboard gates Research tab on rag_search and honors pendingResearchScope deep-linking', async () => {
    useEnterpriseStore.setState({
      sessionState: 'aal2_authenticated',
      currentUser: mockUser,
      charts: [mockChart],
    });
    useDocStore.setState({ trusts: [trustAlpha] });
    useFeatureFlagsStore.setState({
      flags: { docstore: true, rag_ingestion: false, rag_search: true, kb_chat: false },
      loaded: true,
    });

    render(<EnterpriseDashboard />);

    const researchTab = screen.getByRole('button', { name: /^Research$/i });
    fireEvent.click(researchTab);

    expect(await screen.findByLabelText(/Knowledge search query/i)).toBeInTheDocument();
  });

  it('EnterpriseChartWorkspace adds gated Knowledge toggle, mounts ChartKnowledgePane beside ClientApp, and expands to full Research tab', async () => {
    vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce({
      id: 'chart_101',
      trust_id: 'trust_alpha',
      version: 1,
      permission: 'READ_ONLY',
      chart: {
        metadata: { chartTitle: 'Sterling Structure', effectiveDate: '2026-10-01' },
        entities: [],
        relationships: [],
      },
    });
    vi.mocked(knowledgeApi.searchTrustCorpus).mockResolvedValueOnce({
      corpus_type: 'CLIENT_TRUST',
      trust_id: 'trust_alpha',
      egress_mode: 'zero_egress_local',
      hits: [trustHit],
    });
    vi.mocked(knowledgeApi.searchOrgReferenceCorpus).mockResolvedValueOnce({
      corpus_type: 'ORG_REFERENCE',
      trust_id: null,
      egress_mode: 'zero_egress_local',
      hits: [],
    });

    useFeatureFlagsStore.setState({
      flags: { docstore: true, rag_ingestion: false, rag_search: true, kb_chat: false },
      loaded: true,
    });
    useDocStore.setState({ trusts: [] });
    useEnterpriseStore.setState({
      sessionState: 'aal2_authenticated',
      currentUser: mockUser,
      charts: [mockChart],
      activeChartId: 'chart_101',
      activeTrustId: 'trust_alpha',
      activeVersion: 1,
      activePermission: 'READ_ONLY',
    });

    const { rerender } = render(<EnterpriseChartWorkspace />);

    // Knowledge toggle starts collapsed
    const toggleBtn = screen.getByRole('button', { name: /Knowledge/i });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByTestId('chart-knowledge-pane')).not.toBeInTheDocument();

    // Open Knowledge pane -> loads trusts and locks to trust_alpha
    fireEvent.click(toggleBtn);
    await waitFor(() => {
      expect(docstoreApi.listTrusts).toHaveBeenCalled();
    });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    let pane = screen.getByTestId('chart-knowledge-pane');
    expect(pane).toBeInTheDocument();

    // Close via pane close button, then reopen
    fireEvent.click(within(pane).getByRole('button', { name: /Close knowledge pane/i }));
    expect(screen.queryByTestId('chart-knowledge-pane')).not.toBeInTheDocument();
    fireEvent.click(toggleBtn);
    pane = screen.getByTestId('chart-knowledge-pane');
    expect(within(pane).getByText('Trust: Sterling Family Trust + Org Reference')).toBeInTheDocument();

    // Search & select citation, then click "Open in Full Research"
    fireEvent.change(within(pane).getByLabelText(/Knowledge search query/i), {
      target: { value: 'income' },
    });
    fireEvent.click(within(pane).getByRole('button', { name: /^Search$/i }));
    fireEvent.click(await within(pane).findByRole('button', { name: /Jump to p\.3/i }));

    fireEvent.click(within(pane).getByRole('button', { name: /Open in Full Research/i }));

    // Workspace clears activeChartId and sets pendingResearchScope
    expect(useEnterpriseStore.getState().activeChartId).toBeNull();
    expect(useKnowledgeStore.getState().pendingResearchScope).toBe('trust_alpha');

    // Rendering EnterpriseDashboard consumes pendingResearchScope, opens Research tab with preserved Trust citation
    rerender(<EnterpriseDashboard />);
    await waitFor(() => {
      expect(screen.getByTestId('sandboxed-viewer-inline')).toBeInTheDocument();
      expect(screen.getByText(/Page 3 of 6/i)).toBeInTheDocument();
    });
    expect(useKnowledgeStore.getState().pendingResearchScope).toBeNull();
  });

  it('EnterpriseChartWorkspace handles unlinked chart (null trust_id and null permission) and expands to ORG_REFERENCE research', async () => {
    vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce({
      id: 'chart_unlinked',
      trust_id: null,
      version: 1,
      permission: 'READ_ONLY',
      chart: {
        metadata: { chartTitle: 'Unlinked Chart', effectiveDate: '2026-10-01' },
        entities: [],
        relationships: [],
      },
    });
    useFeatureFlagsStore.setState({
      flags: { docstore: true, rag_ingestion: false, rag_search: true, kb_chat: false },
      loaded: true,
    });
    useDocStore.setState({ trusts: [trustAlpha] });
    useEnterpriseStore.setState({
      sessionState: 'aal2_authenticated',
      currentUser: mockUser,
      charts: [mockChart],
      activeChartId: 'chart_unlinked',
      activeTrustId: null,
      activeVersion: 1,
      activePermission: null,
    });

    render(<EnterpriseChartWorkspace />);
    fireEvent.click(screen.getByRole('button', { name: /Knowledge/i }));

    const pane = screen.getByTestId('chart-knowledge-pane');
    expect(within(pane).getByText(/not linked to a Trust Vault/i)).toBeInTheDocument();
    fireEvent.click(within(pane).getByRole('button', { name: /Open in Full Research/i }));
    expect(useKnowledgeStore.getState().pendingResearchScope).toBe('ORG_REFERENCE');
  });
});
