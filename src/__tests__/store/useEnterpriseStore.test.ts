import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import { useDocStore } from '../../store/useDocStore';
import { useIngestionStore } from '../../store/useIngestionStore';
import { useStructureStore } from '@client/store/useStructureStore';
import * as enterpriseApi from '../../services/enterpriseApi';
import type { EnterpriseUser, ChartSummaryItem } from '../../types/enterprise';

vi.mock('../../services/enterpriseApi');

const mockUser: EnterpriseUser = {
  id: 'usr_admin1',
  email: 'admin@acme.com',
  role: 'admin',
  is_primary_admin: true,
  status: 'active',
  organization_id: 'org_acme',
  organization_name: 'Acme Corp',
  email_domain: 'acme.com',
};

const mockChartSummary: ChartSummaryItem = {
  id: 'chart_1',
  chartTitle: 'Apex Offshore Trust',
  clientReference: 'REF-100',
  effectiveDate: '2026-10-20',
  entityCount: 12,
  version: 3,
  permission: 'READ_WRITE',
  created_at: '2026-10-20T00:00:00Z',
  updated_at: '2026-10-20T01:00:00Z',
};

describe('useEnterpriseStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useEnterpriseStore.getState().reset();
  });

  it('initializes with default unauthenticated state', () => {
    const state = useEnterpriseStore.getState();
    expect(state.sessionState).toBe('unauthenticated');
    expect(state.mfaEnrolled).toBe(false);
    expect(state.currentUser).toBeNull();
    expect(state.users).toEqual([]);
    expect(state.charts).toEqual([]);
    expect(state.activeChartId).toBeNull();
    expect(state.activeVersion).toBeNull();
    expect(state.activePermission).toBeNull();
    expect(state.activeChartData).toBeNull();
    expect(state.isLoading).toBe(false);
    expect(state.error).toBeNull();
  });

  describe('Authentication flow', () => {
    it('checkSession succeeds and sets aal2_authenticated when getMe succeeds', async () => {
      vi.mocked(enterpriseApi.getMe).mockResolvedValueOnce(mockUser);

      await useEnterpriseStore.getState().checkSession();

      const state = useEnterpriseStore.getState();
      expect(state.sessionState).toBe('aal2_authenticated');
      expect(state.currentUser).toEqual(mockUser);
      expect(state.error).toBeNull();
    });

    it('checkSession resets to unauthenticated when getMe fails with 401', async () => {
      vi.mocked(enterpriseApi.getMe).mockRejectedValueOnce({
        status: 401,
        message: 'UNAUTHENTICATED',
      });

      await useEnterpriseStore.getState().checkSession();

      const state = useEnterpriseStore.getState();
      expect(state.sessionState).toBe('unauthenticated');
      expect(state.currentUser).toBeNull();
    });

    it('requestMagicLink calls enterpriseApi and clears previous error', async () => {
      vi.mocked(enterpriseApi.requestMagicLink).mockResolvedValueOnce({
        message: 'If registered, link sent',
        dev_magic_token: 'tok_dev123',
      });

      const res = await useEnterpriseStore.getState().requestMagicLink('admin@acme.com');

      expect(enterpriseApi.requestMagicLink).toHaveBeenCalledWith('admin@acme.com');
      expect(res.dev_magic_token).toBe('tok_dev123');
    });

    it('requestMagicLink handles rejection and sets error', async () => {
      vi.mocked(enterpriseApi.requestMagicLink).mockRejectedValueOnce(new Error('Network error'));

      await expect(
        useEnterpriseStore.getState().requestMagicLink('admin@acme.com')
      ).rejects.toThrow('Network error');

      expect(useEnterpriseStore.getState().error).toBe('Network error');
    });

    it('exchangeMagicLink updates sessionState to aal1_mfa_required and sets mfaEnrolled', async () => {
      vi.mocked(enterpriseApi.exchangeMagicLink).mockResolvedValueOnce({
        mfa_enrolled: true,
      });

      const res = await useEnterpriseStore.getState().exchangeMagicLink('tok_valid');

      expect(enterpriseApi.exchangeMagicLink).toHaveBeenCalledWith('tok_valid');
      expect(res.mfa_enrolled).toBe(true);
      expect(useEnterpriseStore.getState().sessionState).toBe('aal1_mfa_required');
      expect(useEnterpriseStore.getState().mfaEnrolled).toBe(true);
    });

    it('exchangeMagicLink handles rejection and sets error', async () => {
      vi.mocked(enterpriseApi.exchangeMagicLink).mockRejectedValueOnce({
        detail: 'INVALID_TOKEN',
      });

      await expect(
        useEnterpriseStore.getState().exchangeMagicLink('tok_bad')
      ).rejects.toEqual({ detail: 'INVALID_TOKEN' });

      expect(useEnterpriseStore.getState().error).toBe('INVALID_TOKEN');
    });

    it('setupTotp returns provisioning URI and secret', async () => {
      vi.mocked(enterpriseApi.setupTotp).mockResolvedValueOnce({
        provisioning_uri: 'otpauth://totp/...',
        secret: 'JBSWY3DPEHPK3PXP',
      });

      const res = await useEnterpriseStore.getState().setupTotp();
      expect(res.secret).toBe('JBSWY3DPEHPK3PXP');
    });

    it('setupTotp handles rejection and sets error', async () => {
      vi.mocked(enterpriseApi.setupTotp).mockRejectedValueOnce('Failed to connect');

      await expect(useEnterpriseStore.getState().setupTotp()).rejects.toBe('Failed to connect');
      expect(useEnterpriseStore.getState().error).toBe('Failed to setup TOTP');
    });

    it('verifyTotp with backup codes keeps sessionState aal1_mfa_required and sets mfaEnrolled until completeMfaEnrollment', async () => {
      vi.mocked(enterpriseApi.verifyTotp).mockResolvedValueOnce({
        backup_codes: ['code-1', 'code-2', 'code-3'],
      });
      vi.mocked(enterpriseApi.getMe).mockResolvedValueOnce(mockUser);

      const res = await useEnterpriseStore.getState().verifyTotp('123456');

      expect(res.backup_codes).toEqual(['code-1', 'code-2', 'code-3']);
      expect(useEnterpriseStore.getState().sessionState).toBe('aal1_mfa_required');
      expect(useEnterpriseStore.getState().mfaEnrolled).toBe(true);
      expect(useEnterpriseStore.getState().currentUser).toEqual(mockUser);

      // Transition to aal2_authenticated on completeMfaEnrollment
      useEnterpriseStore.getState().completeMfaEnrollment();
      expect(useEnterpriseStore.getState().sessionState).toBe('aal2_authenticated');
      expect(useEnterpriseStore.getState().mfaEnrolled).toBe(true);
    });

    it('verifyTotp without backup codes upgrades directly to aal2_authenticated', async () => {
      vi.mocked(enterpriseApi.verifyTotp).mockResolvedValueOnce({});
      vi.mocked(enterpriseApi.getMe).mockResolvedValueOnce(mockUser);

      const res = await useEnterpriseStore.getState().verifyTotp('654321');

      expect(res.backup_codes).toBeUndefined();
      expect(useEnterpriseStore.getState().sessionState).toBe('aal2_authenticated');
      expect(useEnterpriseStore.getState().mfaEnrolled).toBe(true);
      expect(useEnterpriseStore.getState().currentUser).toEqual(mockUser);
    });

    it('verifyTotp handles rejection and sets error', async () => {
      vi.mocked(enterpriseApi.verifyTotp).mockRejectedValueOnce(new Error('Invalid code'));

      await expect(useEnterpriseStore.getState().verifyTotp('000000')).rejects.toThrow('Invalid code');
      expect(useEnterpriseStore.getState().error).toBe('Invalid code');
    });

    it('logout clears state and resets to unauthenticated, wiping docstore, ingestion, and structure stores (even when read-only)', async () => {
      vi.mocked(enterpriseApi.logout).mockResolvedValueOnce();
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockUser,
        charts: [mockChartSummary],
      });
      useDocStore.setState({ selectedTrustId: 'trust_1', error: 'stale doc err' });
      useIngestionStore.setState({
        selectedTarget: { kind: 'TRUST', trustId: 'trust_1' },
        error: 'stale ingest err',
      });
      useStructureStore.setState({
        isReadOnly: false,
        metadata: {
          chartTitle: 'Confidential Client Structure',
          effectiveDate: '2026-10-20',
          confidentialityNotice: 'CONFIDENTIAL',
        },
        entities: [
          {
            id: 'ent_1',
            name: 'Confidential Trust Co',
            type: 'trust',
            jurisdiction: 'Jersey',
          } as any,
        ],
        undoHistory: [{ metadata: { chartTitle: 'Old' } as any, entities: [], relationships: [] }],
        redoHistory: [{ metadata: { chartTitle: 'Redo' } as any, entities: [], relationships: [] }],
        isReadOnly: true,
      });

      await useEnterpriseStore.getState().logout();

      expect(enterpriseApi.logout).toHaveBeenCalled();
      const state = useEnterpriseStore.getState();
      expect(state.sessionState).toBe('unauthenticated');
      expect(state.currentUser).toBeNull();
      expect(state.charts).toEqual([]);
      expect(useDocStore.getState().selectedTrustId).toBeNull();
      expect(useDocStore.getState().error).toBeNull();
      expect(useIngestionStore.getState().selectedTarget).toBeNull();
      expect(useIngestionStore.getState().error).toBeNull();

      const structState = useStructureStore.getState();
      expect(structState.entities).toEqual([]);
      expect(structState.relationships).toEqual([]);
      expect(structState.metadata.chartTitle).toBe('New Trust Structure');
      expect(structState.undoHistory).toEqual([]);
      expect(structState.redoHistory).toEqual([]);
      expect(structState.isReadOnly).toBe(false);
    });
  });

  describe('User Management', () => {
    it('fetchUsers populates store users list', async () => {
      vi.mocked(enterpriseApi.listUsers).mockResolvedValueOnce({
        users: [mockUser],
        admin_count: 1,
      });

      await useEnterpriseStore.getState().fetchUsers();

      expect(useEnterpriseStore.getState().users).toEqual([mockUser]);
    });

    it('fetchUsers handles rejection and sets error', async () => {
      vi.mocked(enterpriseApi.listUsers).mockRejectedValueOnce(new Error('Forbidden'));

      await expect(useEnterpriseStore.getState().fetchUsers()).rejects.toThrow('Forbidden');
      expect(useEnterpriseStore.getState().error).toBe('Forbidden');
    });

    it('inviteUser appends new user to users list', async () => {
      const newUser: EnterpriseUser = {
        id: 'usr_new2',
        email: 'bob@acme.com',
        role: 'user',
        is_primary_admin: false,
        status: 'active',
        organization_id: 'org_acme',
        organization_name: 'Acme Corp',
        email_domain: 'acme.com',
      };
      useEnterpriseStore.setState({ users: [mockUser] });
      vi.mocked(enterpriseApi.inviteUser).mockResolvedValueOnce(newUser);

      // Call without role to test default parameter
      const result = await useEnterpriseStore.getState().inviteUser('bob@acme.com');

      expect(result).toEqual(newUser);
      expect(enterpriseApi.inviteUser).toHaveBeenCalledWith('bob@acme.com', 'user');
      expect(useEnterpriseStore.getState().users).toHaveLength(2);
      expect(useEnterpriseStore.getState().users[1]).toEqual(newUser);
    });

    it('inviteUser handles rejection and sets error', async () => {
      vi.mocked(enterpriseApi.inviteUser).mockRejectedValueOnce({
        detail: 'MAX_ADMINS_REACHED',
      });

      await expect(useEnterpriseStore.getState().inviteUser('bad@acme.com')).rejects.toEqual({
        detail: 'MAX_ADMINS_REACHED',
      });
      expect(useEnterpriseStore.getState().error).toBe('MAX_ADMINS_REACHED');

      // Test error with empty object fallback
      vi.mocked(enterpriseApi.inviteUser).mockRejectedValueOnce({});
      await expect(useEnterpriseStore.getState().inviteUser('bad2@acme.com')).rejects.toEqual({});
      expect(useEnterpriseStore.getState().error).toBe('Failed to invite user');
    });

    it('updateUser modifies existing user in store', async () => {
      const otherUser: EnterpriseUser = {
        id: 'usr_other',
        email: 'other@acme.com',
        role: 'user',
        is_primary_admin: false,
        status: 'active',
        organization_id: 'org_acme',
        organization_name: 'Acme Corp',
        email_domain: 'acme.com',
      };
      useEnterpriseStore.setState({ users: [mockUser, otherUser] });
      const updatedUser = { ...mockUser, status: 'suspended' };
      vi.mocked(enterpriseApi.updateUser).mockResolvedValueOnce(updatedUser);

      const result = await useEnterpriseStore.getState().updateUser('usr_admin1', { status: 'suspended' });

      expect(result.status).toBe('suspended');
      expect(useEnterpriseStore.getState().users[0].status).toBe('suspended');
      expect(useEnterpriseStore.getState().users[1].status).toBe('active');
    });

    it('updateUser handles rejection and sets error', async () => {
      vi.mocked(enterpriseApi.updateUser).mockRejectedValueOnce(new Error('Demote prohibited'));

      await expect(
        useEnterpriseStore.getState().updateUser('usr_1', { role: 'user' })
      ).rejects.toThrow('Demote prohibited');
      expect(useEnterpriseStore.getState().error).toBe('Demote prohibited');
    });
  });

  describe('Chart Management & Concurrency', () => {
    it('fetchCharts populates store charts list', async () => {
      vi.mocked(enterpriseApi.listCharts).mockResolvedValueOnce([mockChartSummary]);

      await useEnterpriseStore.getState().fetchCharts();

      expect(useEnterpriseStore.getState().charts).toEqual([mockChartSummary]);
    });

    it('fetchCharts handles rejection and sets error', async () => {
      vi.mocked(enterpriseApi.listCharts).mockRejectedValueOnce(new Error('Unauthorized'));

      await expect(useEnterpriseStore.getState().fetchCharts()).rejects.toThrow('Unauthorized');
      expect(useEnterpriseStore.getState().error).toBe('Unauthorized');
    });

    it('createChart creates chart and prepends to charts list without calling listCharts', async () => {
      vi.mocked(enterpriseApi.createChart).mockResolvedValueOnce({
        id: 'chart_created',
        version: 1,
        metadata: { chartTitle: 'New Trust Chart', clientReference: 'REF-NEW' },
      });

      const res = await useEnterpriseStore.getState().createChart({
        metadata: {
          chartTitle: 'New Trust Chart',
          clientReference: 'REF-NEW',
          effectiveDate: '2026-10-21',
        },
      });

      expect(res.id).toBe('chart_created');
      expect(enterpriseApi.listCharts).not.toHaveBeenCalled();
      const state = useEnterpriseStore.getState();
      expect(state.charts[0].id).toBe('chart_created');
      expect(state.charts[0].chartTitle).toBe('New Trust Chart');
      expect(state.charts[0].clientReference).toBe('REF-NEW');
      expect(state.charts[0].effectiveDate).toBe('2026-10-21');
      expect(state.charts[0].entityCount).toBe(0);
      expect(state.charts[0].version).toBe(1);
      expect(state.charts[0].permission).toBe('READ_WRITE');
    });

    it('createChart handles fallback title and entities array', async () => {
      vi.mocked(enterpriseApi.createChart).mockResolvedValueOnce({
        id: 'chart_2',
        version: 2,
        metadata: null,
      });

      await useEnterpriseStore.getState().createChart({
        metadata: { title: 'Secondary Title' },
        entities: [{ id: 'e1' }, { id: 'e2' }],
      });

      expect(enterpriseApi.listCharts).not.toHaveBeenCalled();
      const chart = useEnterpriseStore.getState().charts.find((c) => c.id === 'chart_2');
      expect(chart?.chartTitle).toBe('Secondary Title');
      expect(chart?.entityCount).toBe(2);
    });

    it('createChart defaults to Untitled Chart when no title provided', async () => {
      vi.mocked(enterpriseApi.createChart).mockResolvedValueOnce({
        id: 'chart_3',
        version: 1,
        metadata: {},
      });

      await useEnterpriseStore.getState().createChart({});

      expect(enterpriseApi.listCharts).not.toHaveBeenCalled();
      const chart = useEnterpriseStore.getState().charts.find((c) => c.id === 'chart_3');
      expect(chart?.chartTitle).toBe('Untitled Chart');
    });

    it('createChart replaces existing chart in list if id already exists', async () => {
      useEnterpriseStore.setState({
        charts: [{ ...mockChartSummary, id: 'chart_existing', chartTitle: 'Old Title' }],
      });
      vi.mocked(enterpriseApi.createChart).mockResolvedValueOnce({
        id: 'chart_existing',
        version: 2,
        metadata: {},
      });

      await useEnterpriseStore.getState().createChart({
        chartTitle: 'Updated Existing',
      });

      const charts = useEnterpriseStore.getState().charts;
      expect(charts).toHaveLength(1);
      expect(charts[0].chartTitle).toBe('Updated Existing');
    });

    it('createChart handles undefined payload', async () => {
      vi.mocked(enterpriseApi.createChart).mockResolvedValueOnce({
        id: 'chart_empty',
        version: 1,
        metadata: {},
      });

      await useEnterpriseStore.getState().createChart(undefined);

      const chart = useEnterpriseStore.getState().charts.find((c) => c.id === 'chart_empty');
      expect(chart?.chartTitle).toBe('Untitled Chart');
      expect(chart?.clientReference).toBeUndefined();
      expect(chart?.entityCount).toBe(0);
    });

    it('createChart handles rejection and sets error', async () => {
      vi.mocked(enterpriseApi.createChart).mockRejectedValueOnce(new Error('Validation error'));

      await expect(useEnterpriseStore.getState().createChart({})).rejects.toThrow('Validation error');
      expect(useEnterpriseStore.getState().error).toBe('Validation error');
    });

    it('openChart loads chart and tracks active session metadata', async () => {
      const chartPayload = {
        id: 'chart_1',
        version: 3,
        permission: 'READ_WRITE' as const,
        chart: { metadata: { chartTitle: 'Apex Trust' }, entities: [], relationships: [] },
      };
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce(chartPayload);

      const result = await useEnterpriseStore.getState().openChart('chart_1');

      expect(result).toEqual(chartPayload);
      const state = useEnterpriseStore.getState();
      expect(state.activeChartId).toBe('chart_1');
      expect(state.activeVersion).toBe(3);
      expect(state.activePermission).toBe('READ_WRITE');
      expect(state.activeChartData).toEqual(chartPayload.chart);
    });

    it('openChart handles missing permission with default READ_ONLY', async () => {
      const chartPayload = {
        id: 'chart_2',
        version: 1,
      };
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce(chartPayload);

      await useEnterpriseStore.getState().openChart('chart_2');
      expect(useEnterpriseStore.getState().activePermission).toBe('READ_ONLY');
      expect(useEnterpriseStore.getState().activeChartData).toBeNull();
    });

    it('openChart handles rejection and sets error', async () => {
      vi.mocked(enterpriseApi.getChart).mockRejectedValueOnce(new Error('Chart not found'));

      await expect(useEnterpriseStore.getState().openChart('bad_id')).rejects.toThrow('Chart not found');
      expect(useEnterpriseStore.getState().error).toBe('Chart not found');
    });

    it('saveActiveChart increments activeVersion on success', async () => {
      useEnterpriseStore.setState({
        activeChartId: 'chart_1',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });
      vi.mocked(enterpriseApi.updateChart).mockResolvedValueOnce({
        id: 'chart_1',
        version: 4,
        updatedAt: '2026-10-22T02:00:00Z',
      });

      await useEnterpriseStore.getState().saveActiveChart({ entities: [] });

      const state = useEnterpriseStore.getState();
      expect(state.activeVersion).toBe(4);
      expect(state.error).toBeNull();
    });

    it('saveActiveChart throws when no active chart loaded', async () => {
      useEnterpriseStore.setState({ activeChartId: null, activeVersion: null });

      await expect(useEnterpriseStore.getState().saveActiveChart({})).rejects.toThrow(
        'No active chart loaded'
      );
    });

    it('saveActiveChart detects 409 conflict and sets error flag', async () => {
      useEnterpriseStore.setState({
        activeChartId: 'chart_1',
        activeVersion: 2,
        activePermission: 'READ_WRITE',
      });
      const conflictErr = {
        status: 409,
        message: 'VERSION_CONFLICT',
        detail: 'Chart was updated by another user.',
      };
      vi.mocked(enterpriseApi.updateChart).mockRejectedValueOnce(conflictErr);

      await expect(
        useEnterpriseStore.getState().saveActiveChart({ entities: [] })
      ).rejects.toEqual(conflictErr);

      const state = useEnterpriseStore.getState();
      expect(state.error).toContain('CONFLICT');
      expect(state.activeVersion).toBe(2);
    });

    it('saveActiveChart handles non-conflict rejection', async () => {
      useEnterpriseStore.setState({
        activeChartId: 'chart_1',
        activeVersion: 2,
        activePermission: 'READ_WRITE',
      });
      vi.mocked(enterpriseApi.updateChart).mockRejectedValueOnce(new Error('General server error'));

      await expect(useEnterpriseStore.getState().saveActiveChart({})).rejects.toThrow(
        'General server error'
      );
      expect(useEnterpriseStore.getState().error).toBe('General server error');
    });

    it('updateAssignments updates chart assignment item and syncs with state.charts', async () => {
      useEnterpriseStore.setState({
        charts: [mockChartSummary, { ...mockChartSummary, id: 'chart_2' }],
      });
      vi.mocked(enterpriseApi.updateAssignments).mockResolvedValueOnce({
        success: true,
        assignments_count: 1,
      });

      const newAssignments = [{ user_id: 'usr_2', permission: 'READ_ONLY' as const }];
      await useEnterpriseStore.getState().updateAssignments('chart_1', newAssignments);

      expect(enterpriseApi.updateAssignments).toHaveBeenCalledWith('chart_1', newAssignments);
      const chart1 = useEnterpriseStore.getState().charts.find((c) => c.id === 'chart_1');
      expect(chart1?.assignments).toEqual(newAssignments);
      const chart2 = useEnterpriseStore.getState().charts.find((c) => c.id === 'chart_2');
      expect(chart2?.assignments).toBeUndefined();
    });

    it('updateAssignments handles rejection and sets error', async () => {
      vi.mocked(enterpriseApi.updateAssignments).mockRejectedValueOnce(new Error('Forbidden'));

      await expect(
        useEnterpriseStore.getState().updateAssignments('chart_1', [])
      ).rejects.toThrow('Forbidden');
      expect(useEnterpriseStore.getState().error).toBe('Forbidden');
    });

    it('deleteChart removes chart from list and clears active chart if deleted', async () => {
      useEnterpriseStore.setState({
        charts: [mockChartSummary],
        activeChartId: 'chart_1',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });
      vi.mocked(enterpriseApi.deleteChart).mockResolvedValueOnce({ success: true });

      await useEnterpriseStore.getState().deleteChart('chart_1');

      const state = useEnterpriseStore.getState();
      expect(state.charts).toHaveLength(0);
      expect(state.activeChartId).toBeNull();
      expect(state.activeVersion).toBeNull();
      expect(state.activePermission).toBeNull();
    });

    it('deleteChart keeps active chart untouched if another chart was deleted', async () => {
      useEnterpriseStore.setState({
        charts: [mockChartSummary, { ...mockChartSummary, id: 'chart_2' }],
        activeChartId: 'chart_1',
        activeVersion: 3,
        activePermission: 'READ_WRITE',
      });
      vi.mocked(enterpriseApi.deleteChart).mockResolvedValueOnce({ success: true });

      await useEnterpriseStore.getState().deleteChart('chart_2');

      const state = useEnterpriseStore.getState();
      expect(state.charts).toHaveLength(1);
      expect(state.activeChartId).toBe('chart_1');
      expect(state.activeVersion).toBe(3);
    });

    it('deleteChart handles rejection and sets error', async () => {
      vi.mocked(enterpriseApi.deleteChart).mockRejectedValueOnce(new Error('Cannot delete'));

      await expect(useEnterpriseStore.getState().deleteChart('chart_1')).rejects.toThrow('Cannot delete');
      expect(useEnterpriseStore.getState().error).toBe('Cannot delete');
    });
  });

  describe('Store utilities', () => {
    it('clearError resets error state', () => {
      useEnterpriseStore.setState({ error: 'Some error' });
      useEnterpriseStore.getState().clearError();
      expect(useEnterpriseStore.getState().error).toBeNull();
    });

    it('setActiveChart updates active session fields and clears activeChartData when chartId is null', () => {
      useEnterpriseStore.setState({ activeChartData: { foo: 'bar' } });
      useEnterpriseStore.getState().setActiveChart('chart_x', 5, 'READ_ONLY');
      let state = useEnterpriseStore.getState();
      expect(state.activeChartId).toBe('chart_x');
      expect(state.activeVersion).toBe(5);
      expect(state.activePermission).toBe('READ_ONLY');
      expect(state.activeChartData).toEqual({ foo: 'bar' });

      useEnterpriseStore.getState().setActiveChart(null, null, null);
      state = useEnterpriseStore.getState();
      expect(state.activeChartId).toBeNull();
      expect(state.activeChartData).toBeNull();
    });

    it('fetchMfaStatus populates mfaStatus and ignores errors gracefully', async () => {
      const mockStatus = {
        mfa_enrolled: true,
        backup_codes_remaining: 3,
        backup_codes_total: 3,
        authenticated_via_backup_code: false,
        has_pending_rotation: false,
      };
      vi.mocked(enterpriseApi.getMfaStatus).mockResolvedValueOnce(mockStatus);
      await useEnterpriseStore.getState().fetchMfaStatus();
      expect(useEnterpriseStore.getState().mfaStatus).toEqual(mockStatus);

      vi.mocked(enterpriseApi.getMfaStatus).mockRejectedValueOnce(new Error('Network fail'));
      await useEnterpriseStore.getState().fetchMfaStatus();
      expect(useEnterpriseStore.getState().mfaStatus).toEqual(mockStatus);
    });
  });
});
