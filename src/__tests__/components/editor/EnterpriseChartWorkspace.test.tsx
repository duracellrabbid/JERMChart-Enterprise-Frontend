import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { EnterpriseChartWorkspace } from '../../../components/editor/EnterpriseChartWorkspace';
import { useEnterpriseStore } from '../../../store/useEnterpriseStore';
import { useFeatureFlagsStore } from '../../../store/useFeatureFlagsStore';
import { useKnowledgeStore } from '../../../store/useKnowledgeStore';
import * as enterpriseApi from '../../../services/enterpriseApi';
import type { EnterpriseUser } from '../../../types/enterprise';
import { useStructureStore } from '@client/store/useStructureStore';

vi.mock('../../../services/enterpriseApi');

let lastOcrResult: unknown = undefined;

vi.mock('@client/App', () => ({
  default: ({ headerLeftSlot, headerRightSlot, hideSettingsButton, enterpriseOcr }: any) => (
    <div
      data-testid="mock-client-app"
      data-hidesettings={String(Boolean(hideSettingsButton))}
      data-hasocr={String(Boolean(enterpriseOcr))}
    >
      <div>{headerLeftSlot}</div>
      <div>{headerRightSlot}</div>
      {enterpriseOcr && (
        <button
          data-testid="mock-trigger-ocr"
          onClick={async () => {
            lastOcrResult = await enterpriseOcr.onAnalyzeImage('mock_b6b4', 'image/png', 'gemini');
          }}
        >
          Trigger OCR
        </button>
      )}
    </div>
  ),
}));

const mockAdminUser: EnterpriseUser = {
  id: 'usr_admin_1',
  email: 'admin@acme.com',
  role: 'admin',
  is_primary_admin: true,
  status: 'active',
  organization_id: 'org_1',
  organization_name: 'Acme Fiduciary Corp',
  email_domain: 'acme.com',
};

const mockRegularUser: EnterpriseUser = {
  id: 'usr_user_1',
  email: 'officer@acme.com',
  role: 'user',
  is_primary_admin: false,
  status: 'active',
  organization_id: 'org_1',
  organization_name: 'Acme Fiduciary Corp',
  email_domain: 'acme.com',
};

const sampleChartPayload = {
  id: 'chart_101',
  version: 3,
  permission: 'READ_WRITE' as const,
  chart: {
    metadata: {
      chartTitle: 'Sterling Family Dynasty Trust',
      effectiveDate: '2026-10-01',
      clientReference: 'REF-ST-2026',
    },
    entities: [],
    relationships: [],
  },
};

describe('EnterpriseChartWorkspace (TDD)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useEnterpriseStore.getState().reset();
    useStructureStore.setState({ isReadOnly: false, allowJsonBackup: true });
    useStructureStore.getState().clearCanvas();
  });

  describe('Workspace Mounting and RBAC Settings', () => {
    it('initializes workspace for Admin with READ_WRITE permission', async () => {
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce(sampleChartPayload);

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });

      render(<EnterpriseChartWorkspace />);

      // Injected slots exist with uniform single-line h-8 sizing
      const backBtn = screen.getByRole('button', { name: /Back to Dashboard/i });
      const permissionBadge = screen.getByText('Read/Write').closest('span[class*="h-8"]');
      const saveBtn = screen.getByRole('button', { name: /Save to Cloud \(v3\)/i });

      expect(backBtn).toBeInTheDocument();
      expect(backBtn.className).toContain('h-8');
      expect(backBtn.className).toContain('whitespace-nowrap');
      expect(backBtn.className).toContain('shrink-0');

      expect(permissionBadge).toBeInTheDocument();
      expect(permissionBadge?.className).toContain('whitespace-nowrap');
      expect(permissionBadge?.className).toContain('shrink-0');

      expect(saveBtn).toBeInTheDocument();
      expect(saveBtn.className).toContain('h-8');
      expect(saveBtn.className).toContain('whitespace-nowrap');
      expect(saveBtn.className).toContain('shrink-0');

      // Structure store settings synced
      expect(useStructureStore.getState().isReadOnly).toBe(false);
      expect(useStructureStore.getState().allowJsonBackup).toBe(true);
    });

    it('initializes workspace for Regular User with READ_ONLY permission', async () => {
      const readOnlyPayload = {
        ...sampleChartPayload,
        permission: 'READ_ONLY' as const,
      };
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce(readOnlyPayload);

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockRegularUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_ONLY',
      });

      render(<EnterpriseChartWorkspace />);

      expect(screen.getByText('Read-Only')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Save to Cloud/i })).not.toBeInTheDocument();

      // Structure store settings synced
      expect(useStructureStore.getState().isReadOnly).toBe(true);
      expect(useStructureStore.getState().allowJsonBackup).toBe(false);
    });

    it('displays VaultLoadingOverlay while initial chart data is fetching', async () => {
      let resolveChart: (val: any) => void = () => {};
      const pendingPromise = new Promise((resolve) => {
        resolveChart = resolve;
      });
      vi.mocked(enterpriseApi.getChart).mockReturnValueOnce(pendingPromise as any);

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });

      render(<EnterpriseChartWorkspace />);

      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByText('Initializing structure canvas...')).toBeInTheDocument();

      await act(async () => {
        resolveChart(sampleChartPayload);
      });

      await waitFor(() => {
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
      });
    });

    it('uses activeChartData directly on mount without re-fetching from API (single-fetch optimization)', async () => {
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
        activeChartData: sampleChartPayload.chart,
      });

      render(<EnterpriseChartWorkspace />);

      expect(enterpriseApi.getChart).not.toHaveBeenCalled();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(useStructureStore.getState().metadata.chartTitle).toBe('Sterling Family Dynasty Trust');
    });
  });

  describe('Back to Dashboard & Unsaved Changes Guard', () => {
    it('navigates back to dashboard directly when there are no unsaved changes', async () => {
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce(sampleChartPayload);

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });

      render(<EnterpriseChartWorkspace />);

      const backBtn = screen.getByRole('button', { name: /Back to Dashboard/i });
      fireEvent.click(backBtn);

      expect(useEnterpriseStore.getState().activeChartId).toBeNull();
    });

    it('prompts confirmation when unsaved changes exist, allowing discard or cancel', async () => {
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce(sampleChartPayload);

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });

      render(<EnterpriseChartWorkspace />);

      await waitFor(() => {
        expect(useStructureStore.getState().metadata.chartTitle).toBe('Sterling Family Dynasty Trust');
      });

      // Modify canvas to create unsaved changes
      useStructureStore.getState().setMetadata({
        chartTitle: 'Sterling Family Dynasty Trust (Modified)',
      });

      const saveBtn = await screen.findByRole('button', { name: /Save to Cloud \(v3\)/i });
      await waitFor(() => {
        expect(saveBtn).not.toBeDisabled();
      });

      const backBtn = screen.getByRole('button', { name: /Back to Dashboard/i });
      fireEvent.click(backBtn);

      // Confirmation modal appears
      expect(screen.getByRole('heading', { name: /Unsaved Changes/i })).toBeInTheDocument();
      expect(screen.getByText(/You have unsaved changes that will be lost/i)).toBeInTheDocument();

      // Cancel keeps workspace active
      const cancelBtn = screen.getByRole('button', { name: /Keep Editing/i });
      fireEvent.click(cancelBtn);
      expect(useEnterpriseStore.getState().activeChartId).toBe('chart_101');

      // Click back again and confirm discard
      fireEvent.click(backBtn);
      const discardBtn = screen.getByRole('button', { name: /Discard Changes/i });
      fireEvent.click(discardBtn);

      expect(useEnterpriseStore.getState().activeChartId).toBeNull();
    });

    it('clears pendingResearchScope in handleCancelDiscard when canceling Open in Full Research with unsaved changes', async () => {
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce({
        ...sampleChartPayload,
        trust_id: 'trust_alpha',
      } as any);
      useFeatureFlagsStore.setState({
        flags: { docstore: true, rag_ingestion: false, rag_search: true, kb_chat: false },
        loaded: true,
      });
      useKnowledgeStore.getState().reset();
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeTrustId: 'trust_alpha',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });

      render(<EnterpriseChartWorkspace />);
      await waitFor(() => {
        expect(useStructureStore.getState().metadata.chartTitle).toBe('Sterling Family Dynasty Trust');
      });

      useStructureStore.getState().setMetadata({ chartTitle: 'Dirty Chart Title' });

      fireEvent.click(screen.getByRole('button', { name: /Knowledge/i }));
      fireEvent.click(screen.getByRole('button', { name: /Open in Full Research/i }));

      expect(screen.getByRole('heading', { name: /Unsaved Changes/i })).toBeInTheDocument();
      expect(useKnowledgeStore.getState().pendingResearchScope).toBe('trust_alpha');

      fireEvent.click(screen.getByRole('button', { name: /Keep Editing/i }));
      expect(screen.queryByRole('heading', { name: /Unsaved Changes/i })).not.toBeInTheDocument();
      expect(useKnowledgeStore.getState().pendingResearchScope).toBeNull();
      expect(useEnterpriseStore.getState().activeChartId).toBe('chart_101');
    });
  });

  describe('Cloud Save and Optimistic Concurrency (409 Conflict)', () => {
    it('saves chart to cloud and increments version badge', async () => {
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce(sampleChartPayload);
      vi.mocked(enterpriseApi.updateChart).mockResolvedValueOnce({
        id: 'chart_101',
        version: 4,
        updatedAt: '2026-10-22T08:00:00Z',
      });

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });

      render(<EnterpriseChartWorkspace />);

      await waitFor(() => {
        expect(enterpriseApi.getChart).toHaveBeenCalledWith('chart_101');
      });

      // Create dirty state
      useStructureStore.getState().setMetadata({ chartTitle: 'Sterling Family Trust (Updated)' });

      const saveBtn = await screen.findByRole('button', { name: /Save to Cloud \(v3\)/i });
      await waitFor(() => {
        expect(saveBtn).not.toBeDisabled();
      });

      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(enterpriseApi.updateChart).toHaveBeenCalledWith(
          'chart_101',
          3,
          expect.objectContaining({
            metadata: expect.objectContaining({
              chartTitle: 'Sterling Family Trust (Updated)',
            }),
          })
        );
        expect(useEnterpriseStore.getState().activeVersion).toBe(4);
      });
    });

    it('handles 409 Conflict with modal: allows reload cloud or keep local for export', async () => {
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce(sampleChartPayload);
      vi.mocked(enterpriseApi.updateChart).mockRejectedValueOnce({
        status: 409,
        detail: 'CHART_VERSION_CONFLICT: modified by another user',
      });

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });

      render(<EnterpriseChartWorkspace />);

      await waitFor(() => {
        expect(enterpriseApi.getChart).toHaveBeenCalledWith('chart_101');
      });

      // Make dirty
      useStructureStore.getState().setMetadata({ chartTitle: 'Conflicting Change' });

      const saveBtn = await screen.findByRole('button', { name: /Save to Cloud \(v3\)/i });
      await waitFor(() => {
        expect(saveBtn).not.toBeDisabled();
      });
      fireEvent.click(saveBtn);

      // Conflict modal appears
      await waitFor(() => {
        expect(screen.getByText(/Version Conflict Detected/i)).toBeInTheDocument();
        expect(
          screen.getByText(/Another user has saved a newer version of this chart/i)
        ).toBeInTheDocument();
      });

      // Option 1: Reload latest cloud version
      const newerPayload = {
        ...sampleChartPayload,
        version: 4,
        chart: {
          ...sampleChartPayload.chart,
          metadata: { ...sampleChartPayload.chart.metadata, chartTitle: 'Cloud Newer Title' },
        },
      };
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce(newerPayload);

      const reloadBtn = screen.getByRole('button', { name: /Reload Cloud Version/i });
      fireEvent.click(reloadBtn);

      await waitFor(() => {
        expect(enterpriseApi.getChart).toHaveBeenCalledWith('chart_101');
        expect(screen.queryByText(/Version Conflict Detected/i)).not.toBeInTheDocument();
      });
    });

    it('allows keeping local version to export locally when conflict occurs', async () => {
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce(sampleChartPayload);
      vi.mocked(enterpriseApi.updateChart).mockRejectedValueOnce({
        status: 409,
        detail: 'CHART_VERSION_CONFLICT',
      });

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });

      render(<EnterpriseChartWorkspace />);

      await waitFor(() => {
        expect(enterpriseApi.getChart).toHaveBeenCalledWith('chart_101');
      });

      useStructureStore.getState().setMetadata({ chartTitle: 'My Special Edits' });
      const saveBtn = await screen.findByRole('button', { name: /Save to Cloud \(v3\)/i });
      await waitFor(() => {
        expect(saveBtn).not.toBeDisabled();
      });
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(screen.getByText(/Version Conflict Detected/i)).toBeInTheDocument();
      });

      const keepLocalBtn = screen.getByRole('button', { name: /Keep Local State/i });
      fireEvent.click(keepLocalBtn);

      // Modal closed, canvas keeps edits
      expect(screen.queryByText(/Version Conflict Detected/i)).not.toBeInTheDocument();
      expect(useStructureStore.getState().metadata.chartTitle).toBe('My Special Edits');
    });

    it('surfaces initial getChart failure in a dismissible error banner', async () => {
      vi.mocked(enterpriseApi.getChart)
        .mockRejectedValueOnce(new Error('Fetch failed'))
        .mockRejectedValueOnce('unknown-failure');

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });

      const { unmount } = render(<EnterpriseChartWorkspace />);

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Fetch failed');
      fireEvent.click(screen.getByRole('button', { name: /Dismiss chart load error/i }));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Back to Dashboard/i })).toBeInTheDocument();
      unmount();

      render(<EnterpriseChartWorkspace />);
      expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load chart data.');
    });

    it('handles general 500 error during save without showing conflict modal', async () => {
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce(sampleChartPayload);
      vi.mocked(enterpriseApi.updateChart).mockRejectedValueOnce(new Error('Internal server error'));

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });

      render(<EnterpriseChartWorkspace />);

      await waitFor(() => {
        expect(enterpriseApi.getChart).toHaveBeenCalledWith('chart_101');
      });

      useStructureStore.getState().setMetadata({ chartTitle: 'Server Error Edits' });
      const saveBtn = await screen.findByRole('button', { name: /Save to Cloud \(v3\)/i });
      await waitFor(() => {
        expect(saveBtn).not.toBeDisabled();
      });
      fireEvent.click(saveBtn);

      // Conflict modal should NOT appear
      await waitFor(() => {
        expect(screen.queryByText(/Version Conflict Detected/i)).not.toBeInTheDocument();
      });
    });

    it('queries enterprise OCR status on mount and wires adapter with hideSettingsButton', async () => {
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce(sampleChartPayload);
      vi.mocked(enterpriseApi.getLlmConfigStatus).mockResolvedValueOnce({
        gemini_configured: true,
        ollama_configured: true,
        gemini_model: 'gemini-3.8-flash',
        ollama_model: 'llama3.2-vision:latest',
        default_provider: 'gemini',
      });
      const ocrPayload = {
        chartTitle: 'Vision OCR Result',
        entities: [{ tempId: 'e1', name: 'Acme Trust', type: 'Trust', jurisdiction: 'Singapore' }],
        relationships: [],
        warnings: [],
      };
      vi.mocked(enterpriseApi.analyzeOcrImage)
        .mockResolvedValueOnce({
          raw_json: ocrPayload,
        })
        .mockResolvedValueOnce({
          raw_json: JSON.stringify(ocrPayload) as unknown as Record<string, unknown>,
        });

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });

      render(<EnterpriseChartWorkspace />);

      await waitFor(() => {
        expect(enterpriseApi.getLlmConfigStatus).toHaveBeenCalledTimes(1);
      });

      const clientApp = screen.getByTestId('mock-client-app');
      expect(clientApp).toHaveAttribute('data-hidesettings', 'true');
      expect(clientApp).toHaveAttribute('data-hasocr', 'true');

      // Test trigger OCR adapter method (object raw_json -> stringified { raw_json })
      lastOcrResult = undefined;
      const triggerBtn = screen.getByTestId('mock-trigger-ocr');
      fireEvent.click(triggerBtn);

      await waitFor(() => {
        expect(enterpriseApi.analyzeOcrImage).toHaveBeenCalledWith(
          {
            image_base64: 'mock_b6b4',
            mime_type: 'image/png',
            provider: 'gemini',
          },
          undefined
        );
        expect(lastOcrResult).toEqual({
          raw_json: JSON.stringify(ocrPayload),
        });
      });

      // Test string passthrough branch
      lastOcrResult = undefined;
      fireEvent.click(triggerBtn);
      await waitFor(() => {
        expect(lastOcrResult).toEqual({
          raw_json: JSON.stringify(ocrPayload),
        });
      });
    });

    it('wipes stale useStructureStore canvas and history before fetching a new chart and on returning to dashboard', async () => {
      useStructureStore.setState({
        isReadOnly: false,
        metadata: {
          chartTitle: 'Stale Previous Trust',
          effectiveDate: '2020-01-01',
          confidentialityNotice: 'STALE',
        },
        entities: [{ id: 'stale_1', name: 'Stale Entity', type: 'trust', jurisdiction: 'Jersey' } as any],
        undoHistory: [{ metadata: { chartTitle: 'Old' } as any, entities: [], relationships: [] }],
        redoHistory: [{ metadata: { chartTitle: 'Redo' } as any, entities: [], relationships: [] }],
      });

      let resolveChart: (val: any) => void = () => {};
      vi.mocked(enterpriseApi.getChart).mockReturnValueOnce(
        new Promise((resolve) => {
          resolveChart = resolve;
        }) as any
      );

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });

      render(<EnterpriseChartWorkspace />);

      // Stale structure must be wiped before getChart even resolves
      expect(useStructureStore.getState().entities).toEqual([]);
      expect(useStructureStore.getState().metadata.chartTitle).toBe('New Trust Structure');
      expect(useStructureStore.getState().undoHistory).toEqual([]);
      expect(useStructureStore.getState().redoHistory).toEqual([]);

      await act(async () => {
        resolveChart(sampleChartPayload);
      });

      await waitFor(() => {
        expect(useStructureStore.getState().metadata.chartTitle).toBe('Sterling Family Dynasty Trust');
      });

      // Returning cleanly to dashboard wipes structure store
      fireEvent.click(screen.getByRole('button', { name: /Back to Dashboard/i }));
      expect(useEnterpriseStore.getState().activeChartId).toBeNull();
      expect(useStructureStore.getState().entities).toEqual([]);
      expect(useStructureStore.getState().metadata.chartTitle).toBe('New Trust Structure');
      expect(useStructureStore.getState().undoHistory).toEqual([]);
      expect(useStructureStore.getState().redoHistory).toEqual([]);
    });

    it('wipes useStructureStore when confirming discard of unsaved changes', async () => {
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce(sampleChartPayload);

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        activeChartId: 'chart_101',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });

      render(<EnterpriseChartWorkspace />);

      await waitFor(() => {
        expect(useStructureStore.getState().metadata.chartTitle).toBe('Sterling Family Dynasty Trust');
      });

      act(() => {
        useStructureStore.getState().setMetadata({ chartTitle: 'Dirty Unsaved Title' });
        useStructureStore.getState().pushHistory();
      });

      fireEvent.click(screen.getByRole('button', { name: /Back to Dashboard/i }));
      expect(screen.getByText('Unsaved Changes')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Discard Changes/i }));
      expect(useEnterpriseStore.getState().activeChartId).toBeNull();
      expect(useStructureStore.getState().metadata.chartTitle).toBe('New Trust Structure');
      expect(useStructureStore.getState().undoHistory).toEqual([]);
      expect(useStructureStore.getState().redoHistory).toEqual([]);
    });
  });
});
