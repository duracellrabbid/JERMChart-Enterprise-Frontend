import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import { EnterpriseDashboard } from '../../../components/dashboard/EnterpriseDashboard';
import { AdminTeamModal } from '../../../components/dashboard/AdminTeamModal';
import { ManageChartAccessModal } from '../../../components/dashboard/ManageChartAccessModal';
import { useEnterpriseStore } from '../../../store/useEnterpriseStore';
import { useThemeStore } from '@client/store/useThemeStore';
import * as enterpriseApi from '../../../services/enterpriseApi';
import type { EnterpriseUser, ChartSummaryItem } from '../../../types/enterprise';

vi.mock('../../../services/enterpriseApi');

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

const mockSecondaryAdmin: EnterpriseUser = {
  id: 'usr_admin_2',
  email: 'admin2@acme.com',
  role: 'admin',
  is_primary_admin: false,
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

const mockChart1: ChartSummaryItem = {
  id: 'chart_101',
  chartTitle: 'Sterling Family Dynasty Trust',
  clientReference: 'REF-ST-2026',
  effectiveDate: '2026-10-01',
  entityCount: 8,
  version: 2,
  permission: 'READ_WRITE',
  created_at: '2026-10-01T00:00:00Z',
  updated_at: '2026-10-15T00:00:00Z',
  assignments: [
    { user_id: 'usr_admin_1', email: 'admin@acme.com', permission: 'READ_WRITE' },
    { user_id: 'usr_user_1', email: 'officer@acme.com', permission: 'READ_WRITE' },
  ],
};

const mockChart2: ChartSummaryItem = {
  id: 'chart_102',
  chartTitle: 'Meridian Global Holdings',
  clientReference: 'REF-MGH-99',
  effectiveDate: '2026-09-15',
  entityCount: 14,
  version: 5,
  permission: 'READ_ONLY',
  created_at: '2026-09-15T00:00:00Z',
  updated_at: '2026-10-10T00:00:00Z',
  assignments: [
    { user_id: 'usr_user_1', email: 'officer@acme.com', permission: 'READ_ONLY' },
  ],
};

describe('EnterpriseDashboard & Modals (TDD)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useEnterpriseStore.getState().reset();
    vi.mocked(enterpriseApi.listCharts).mockResolvedValue([mockChart1, mockChart2]);
    vi.mocked(enterpriseApi.listUsers).mockResolvedValue({
      users: [mockAdminUser, mockSecondaryAdmin, mockRegularUser],
      admin_count: 2,
    });
  });

  describe('Header and Navigation', () => {
    it('renders enterprise header with user email, role badge, and sign out button', async () => {
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
      });

      render(<EnterpriseDashboard />);

      expect(screen.getByText('JC Enterprise')).toBeInTheDocument();
      expect(screen.getByText('admin@acme.com')).toBeInTheDocument();
      expect(screen.getByText('Admin')).toBeInTheDocument();

      const signOutBtn = screen.getByRole('button', { name: /sign out/i });
      expect(signOutBtn).toBeInTheDocument();

      vi.mocked(enterpriseApi.logout).mockResolvedValueOnce();
      fireEvent.click(signOutBtn);

      await waitFor(() => {
        expect(enterpriseApi.logout).toHaveBeenCalled();
        expect(useEnterpriseStore.getState().sessionState).toBe('unauthenticated');
      });
    });

    it('renders ThemeToggle in header and toggles document theme between dark and light', () => {
      localStorage.removeItem('jermchart_theme');
      useThemeStore.getState().initTheme('dark');
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
      });

      render(<EnterpriseDashboard />);

      expect(document.documentElement.dataset.theme).toBe('dark');
      const toLightBtn = screen.getByRole('button', { name: /switch to light mode/i });
      expect(toLightBtn).toHaveAttribute('aria-pressed', 'true');

      fireEvent.click(toLightBtn);
      expect(document.documentElement.dataset.theme).toBe('light');

      const toDarkBtn = screen.getByRole('button', { name: /switch to dark mode/i });
      expect(toDarkBtn).toHaveAttribute('aria-pressed', 'false');

      fireEvent.click(toDarkBtn);
      expect(document.documentElement.dataset.theme).toBe('dark');
    });
  });

  describe('Admin View & Actions Bar', () => {
    beforeEach(() => {
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        charts: [mockChart1, mockChart2],
        users: [mockAdminUser, mockSecondaryAdmin, mockRegularUser],
      });
    });

    it('renders admin action buttons: Create Chart, AI & OCR Settings, and Team & Admins counter', () => {
      render(<EnterpriseDashboard />);

      expect(screen.getByRole('button', { name: /AI & OCR Settings/i })).toBeInTheDocument();
      const createBtn = screen.getByRole('button', { name: /^Create Chart$/i });
      expect(createBtn).toBeInTheDocument();
      expect(createBtn).toHaveTextContent('Create Chart');
      expect(createBtn).not.toHaveTextContent('+ Create Chart');
      expect(screen.getByRole('button', { name: /Team & Admins \(2\/3\)/i })).toBeInTheDocument();
    });

    it('opens and closes AdminLlmConfigModal when AI & OCR Settings button is clicked', async () => {
      vi.mocked(enterpriseApi.getLlmConfig).mockResolvedValueOnce({
        organization_id: 'org_1',
        default_provider: 'gemini',
        gemini_enabled: true,
        gemini_model: 'gemini-3.8-flash',
        gemini_api_key_configured: true,
        gemini_api_key_masked: '••••••••1234',
        ollama_enabled: false,
      });

      render(<EnterpriseDashboard />);

      const llmBtn = screen.getByRole('button', { name: /AI & OCR Settings/i });
      fireEvent.click(llmBtn);

      await waitFor(() => {
        expect(
          screen.getByRole('dialog', { name: /Enterprise AI & Vision OCR Configuration/i })
        ).toBeInTheDocument();
      });

      const cancelBtn = screen.getByRole('button', { name: /Cancel/i });
      fireEvent.click(cancelBtn);

      await waitFor(() => {
        expect(
          screen.queryByRole('dialog', { name: /Enterprise AI & Vision OCR Configuration/i })
        ).not.toBeInTheDocument();
      });
    });

    it('renders admin action buttons: excludes suspended admin from Team & Admins counter', () => {
      useEnterpriseStore.setState({
        users: [
          mockAdminUser,
          { ...mockSecondaryAdmin, status: 'suspended' },
          mockRegularUser,
        ],
      });
      render(<EnterpriseDashboard />);

      expect(screen.getByRole('button', { name: /Team & Admins \(1\/3\)/i })).toBeInTheDocument();
    });

    it('allows Admin to create a new chart via CreateChartModal', async () => {
      vi.mocked(enterpriseApi.createChart).mockResolvedValueOnce({
        id: 'chart_new',
        version: 1,
        metadata: { chartTitle: 'Beacon Offshore Trust' },
      });
      vi.mocked(enterpriseApi.listCharts).mockResolvedValueOnce([
        {
          id: 'chart_new',
          chartTitle: 'Beacon Offshore Trust',
          effectiveDate: '2026-10-20',
          entityCount: 1,
          version: 1,
          permission: 'READ_WRITE',
          created_at: '2026-10-20T00:00:00Z',
          updated_at: '2026-10-20T00:00:00Z',
        },
        mockChart1,
        mockChart2,
      ]);

      render(<EnterpriseDashboard />);

      fireEvent.click(screen.getByRole('button', { name: /^Create Chart$/i }));

      expect(screen.getByText('Create New Structure Chart')).toBeInTheDocument();

      const titleInput = screen.getByLabelText(/Chart Title/i);
      const refInput = screen.getByLabelText(/Client Reference/i);
      const dateInput = screen.getByLabelText(/Effective Date/i);

      fireEvent.change(titleInput, { target: { value: 'Beacon Offshore Trust' } });
      fireEvent.change(refInput, { target: { value: 'REF-BOT-01' } });
      fireEvent.change(dateInput, { target: { value: '2026-11-15' } });

      const dialog = screen.getByRole('dialog');
      const submitBtn = within(dialog).getByRole('button', { name: /^Create Chart$/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(enterpriseApi.createChart).toHaveBeenCalledWith({
          metadata: expect.objectContaining({
            chartTitle: 'Beacon Offshore Trust',
            clientReference: 'REF-BOT-01',
            effectiveDate: '2026-11-15',
          }),
          entities: [],
          relationships: [],
        });
      });
    });

    it('allows Admin to delete a chart with confirmation modal', async () => {
      vi.mocked(enterpriseApi.deleteChart).mockResolvedValueOnce({ success: true });

      render(<EnterpriseDashboard />);

      const deleteButtons = await screen.findAllByRole('button', { name: /Delete/i });
      fireEvent.click(deleteButtons[0]);

      expect(screen.getByText(/Are you sure you want to delete/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Sterling Family Dynasty Trust/i).length).toBeGreaterThanOrEqual(1);

      const confirmDeleteBtn = screen.getByRole('button', { name: /Confirm Delete/i });
      fireEvent.click(confirmDeleteBtn);

      await waitFor(() => {
        expect(enterpriseApi.deleteChart).toHaveBeenCalledWith('chart_101');
      });
    });

    it('opens ManageChartAccessModal and updates user assignments', async () => {
      vi.mocked(enterpriseApi.updateAssignments).mockResolvedValueOnce({
        success: true,
        assignments_count: 2,
      });

      render(<EnterpriseDashboard />);

      const accessButtons = await screen.findAllByRole('button', { name: /Access/i });
      fireEvent.click(accessButtons[0]); // Chart 101

      expect(screen.getByText(/Manage Chart Access/i)).toBeInTheDocument();
      expect(screen.getAllByText('Sterling Family Dynasty Trust').length).toBeGreaterThanOrEqual(1);

      // Check users listed
      expect(screen.getByText('officer@acme.com')).toBeInTheDocument();

      // Toggle permission for officer
      const permissionSelects = screen.getAllByRole('combobox');
      if (permissionSelects.length > 0) {
        fireEvent.change(permissionSelects[0], { target: { value: 'READ_ONLY' } });
      }

      const saveAssignmentsBtn = screen.getByRole('button', { name: /Save Access Permissions/i });
      fireEvent.click(saveAssignmentsBtn);

      await waitFor(() => {
        expect(enterpriseApi.updateAssignments).toHaveBeenCalledWith(
          'chart_101',
          expect.any(Array)
        );
      });
    });

    it('opens AdminTeamModal, displays roster, 3-admin cap, and manages users', async () => {
      render(<EnterpriseDashboard />);

      const teamBtn = await screen.findByRole('button', { name: /Team & Admins \(2\/3\)/i });
      fireEvent.click(teamBtn);

      expect(screen.getByText('Enterprise Team & Administrators')).toBeInTheDocument();
      expect(screen.getByText('2 / 3 Admins')).toBeInTheDocument();

      // Role badges
      expect(screen.getByText('Admin #0')).toBeInTheDocument();
      expect(screen.getAllByText('Admin').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('User').length).toBeGreaterThanOrEqual(1);

      // Primary admin cannot be suspended or demoted
      const adminEmails = screen.getAllByText('admin@acme.com');
      const primaryAdminRow = adminEmails[adminEmails.length - 1].closest('tr')!;
      const primarySuspendBtn = primaryAdminRow.querySelector('button[title*="Primary Admin"]');
      expect(primarySuspendBtn).toBeDisabled();

      // Can suspend secondary admin
      vi.mocked(enterpriseApi.updateUser).mockResolvedValueOnce({
        ...mockSecondaryAdmin,
        status: 'suspended',
      });

      const secondaryRow = screen.getByText('admin2@acme.com').closest('tr')!;
      const suspendBtn = secondaryRow.querySelector('button:last-child')!;
      fireEvent.click(suspendBtn);

      await waitFor(() => {
        expect(enterpriseApi.updateUser).toHaveBeenCalledWith('usr_admin_2', {
          status: 'suspended',
        });
      });
    });

    it('AdminTeamModal disables Admin role in invite form when 3-admin cap is reached', async () => {
      const mockThirdAdmin: EnterpriseUser = {
        id: 'usr_admin_3',
        email: 'admin3@acme.com',
        role: 'admin',
        is_primary_admin: false,
        status: 'active',
        organization_id: 'org_1',
        organization_name: 'Acme Fiduciary Corp',
        email_domain: 'acme.com',
      };

      useEnterpriseStore.setState({
        users: [mockAdminUser, mockSecondaryAdmin, mockThirdAdmin, mockRegularUser],
      });

      render(<EnterpriseDashboard />);

      fireEvent.click(screen.getByRole('button', { name: /Team & Admins \(3\/3\)/i }));

      expect(screen.getByText('3 / 3 Admins')).toBeInTheDocument();

      // Invite form Admin option is disabled
      const roleSelect = screen.getByLabelText(/Assigned Role/i) as HTMLSelectElement;
      const adminOption = roleSelect.querySelector('option[value="admin"]') as HTMLOptionElement;
      expect(adminOption).toBeDisabled();
      expect(screen.getByText(/Maximum 3 Admins reached/i)).toBeInTheDocument();
    });

    it('AdminTeamModal does not count suspended admins towards the 3-admin cap', () => {
      const mockThirdAdmin: EnterpriseUser = {
        id: 'usr_admin_3',
        email: 'admin3@acme.com',
        role: 'admin',
        is_primary_admin: false,
        status: 'suspended',
        organization_id: 'org_1',
        organization_name: 'Acme Fiduciary Corp',
        email_domain: 'acme.com',
      };

      useEnterpriseStore.setState({
        users: [mockAdminUser, mockSecondaryAdmin, mockThirdAdmin, mockRegularUser],
      });

      render(<EnterpriseDashboard />);

      fireEvent.click(screen.getByRole('button', { name: /Team & Admins \(2\/3\)/i }));

      expect(screen.getByText('2 / 3 Admins')).toBeInTheDocument();

      const roleSelect = screen.getByLabelText(/Assigned Role/i) as HTMLSelectElement;
      const adminOption = roleSelect.querySelector('option[value="admin"]') as HTMLOptionElement;
      expect(adminOption).not.toBeDisabled();
    });

    it('AdminTeamModal validates corporate domain before inviting', async () => {
      render(<EnterpriseDashboard />);

      fireEvent.click(screen.getByRole('button', { name: /Team & Admins \(2\/3\)/i }));

      const emailInput = screen.getByLabelText(/Enterprise Email/i);
      const inviteBtn = screen.getByRole('button', { name: /Send Invite/i });

      // Invalid domain
      fireEvent.change(emailInput, { target: { value: 'stranger@gmail.com' } });
      fireEvent.click(inviteBtn);

      expect(screen.getByText(/does not match corporate domain 'acme.com'/i)).toBeInTheDocument();
      expect(enterpriseApi.inviteUser).not.toHaveBeenCalled();

      // Valid domain and role selection
      vi.mocked(enterpriseApi.inviteUser).mockResolvedValueOnce({
        id: 'usr_new',
        email: 'newuser@acme.com',
        role: 'admin',
        is_primary_admin: false,
        status: 'active',
        organization_id: 'org_1',
        organization_name: 'Acme Fiduciary Corp',
        email_domain: 'acme.com',
      });

      const roleSelect = screen.getByLabelText(/Assigned Role/i);
      fireEvent.change(roleSelect, { target: { value: 'admin' } });

      fireEvent.change(emailInput, { target: { value: 'newuser@acme.com' } });
      fireEvent.click(inviteBtn);

      await waitFor(() => {
        expect(enterpriseApi.inviteUser).toHaveBeenCalledWith('newuser@acme.com', 'admin');
      });
    });
  });

  describe('Regular User View', () => {
    beforeEach(() => {
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockRegularUser,
        charts: [mockChart1, mockChart2],
      });
    });

    it('renders regular user view without Admin controls', () => {
      render(<EnterpriseDashboard />);

      expect(screen.getByText('officer@acme.com')).toBeInTheDocument();
      expect(screen.getByText('User')).toBeInTheDocument();

      expect(screen.queryByRole('button', { name: /^Create Chart$/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Team & Admins/i })).not.toBeInTheDocument();

      // No delete or access buttons
      expect(screen.queryByRole('button', { name: /Delete/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Access/i })).not.toBeInTheDocument();

      // Shows informative badge
      expect(screen.getByText(/Assigned Charts View/i)).toBeInTheDocument();
    });

    it('allows opening a chart by calling openChart', async () => {
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce({
        id: 'chart_101',
        version: 2,
        permission: 'READ_WRITE',
        chart: { metadata: { chartTitle: 'Sterling Family Dynasty Trust' }, entities: [], relationships: [] },
      });

      render(<EnterpriseDashboard />);

      const openButtons = screen.getAllByRole('button', { name: /Open Chart/i });
      fireEvent.click(openButtons[0]);

      await waitFor(() => {
        expect(enterpriseApi.getChart).toHaveBeenCalledWith('chart_101');
        expect(useEnterpriseStore.getState().activeChartId).toBe('chart_101');
      });
    });

    it('allows opening a chart by clicking the table row', async () => {
      vi.mocked(enterpriseApi.getChart).mockResolvedValueOnce({
        id: 'chart_101',
        version: 2,
        permission: 'READ_WRITE',
        chart: { metadata: { chartTitle: 'Sterling Family Dynasty Trust' }, entities: [], relationships: [] },
      });

      render(<EnterpriseDashboard />);

      fireEvent.click(screen.getByText('Sterling Family Dynasty Trust'));

      await waitFor(() => {
        expect(enterpriseApi.getChart).toHaveBeenCalledWith('chart_101');
        expect(useEnterpriseStore.getState().activeChartId).toBe('chart_101');
      });
    });

    it('displays VaultLoadingOverlay and Decrypting button state while opening a chart', async () => {
      let resolveOpen: (val: any) => void = () => {};
      const pendingPromise = new Promise((resolve) => {
        resolveOpen = resolve;
      });

      vi.mocked(enterpriseApi.getChart).mockReturnValueOnce(pendingPromise as any);

      render(<EnterpriseDashboard />);

      const openButton = screen.getAllByRole('button', { name: /Open Chart/i })[0];
      fireEvent.click(openButton);

      // Verify VaultLoadingOverlay is shown
      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByText('Accessing Fiduciary Vault')).toBeInTheDocument();
      expect(screen.getAllByText('Sterling Family Dynasty Trust')).toHaveLength(2);
      expect(screen.getByRole('button', { name: /Decrypting/i })).toBeInTheDocument();

      // Attempting to click another chart while loading is in-flight is guarded
      const remainingOpenButtons = screen.queryAllByRole('button', { name: /Open Chart/i });
      if (remainingOpenButtons.length > 0) {
        fireEvent.click(remainingOpenButtons[0]);
      }
      expect(enterpriseApi.getChart).toHaveBeenCalledTimes(1);

      // Resolve the pending promise
      await act(async () => {
        resolveOpen({
          id: 'chart_101',
          version: 2,
          permission: 'READ_WRITE',
          chart: { metadata: { chartTitle: 'Sterling Family Dynasty Trust' }, entities: [], relationships: [] },
        });
      });

      await waitFor(() => {
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
      });
    });

    it('clears loading overlay if opening chart fails', async () => {
      vi.mocked(enterpriseApi.getChart).mockRejectedValueOnce(new Error('Network error'));

      render(<EnterpriseDashboard />);

      const openButton = screen.getAllByRole('button', { name: /Open Chart/i })[0];
      fireEvent.click(openButton);

      await waitFor(() => {
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
      });
    });
  });

  describe('Empty and Error States', () => {
    it('shows empty state when no charts exist', async () => {
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        charts: [],
      });
      vi.mocked(enterpriseApi.listCharts).mockResolvedValueOnce([]);

      render(<EnterpriseDashboard />);

      await waitFor(() => {
        expect(screen.getByText(/No structure charts found/i)).toBeInTheDocument();
      });
    });

    it('shows error banner when an error occurs and can dismiss it', async () => {
      vi.mocked(enterpriseApi.listCharts).mockRejectedValueOnce(
        new Error('Network connectivity lost')
      );
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: { ...mockAdminUser, organization_name: '' },
      });

      render(<EnterpriseDashboard />);

      await waitFor(() => {
        expect(screen.getByText(/Network connectivity lost/i)).toBeInTheDocument();
      });

      expect(screen.getByText('Enterprise Portal')).toBeInTheDocument();

      const dismissBtn = screen.getByText(/Network connectivity lost/i).closest('div')!.parentElement!.querySelector('button')!;
      fireEvent.click(dismissBtn);

      expect(useEnterpriseStore.getState().error).toBeNull();
    });

    it('handles CreateChartModal cancel, validation error, and API error', async () => {
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
      });

      render(<EnterpriseDashboard />);

      const createBtn = await screen.findByRole('button', { name: /^Create Chart$/i });
      fireEvent.click(createBtn);

      const dialog = screen.getByRole('dialog');
      const titleInput = within(dialog).getByLabelText(/Chart Title/i);
      const submitBtn = within(dialog).getByRole('button', { name: /^Create Chart$/i });

      // Empty submission
      fireEvent.change(titleInput, { target: { value: '   ' } });
      fireEvent.click(submitBtn);
      expect(screen.getByText(/Chart Title is required/i)).toBeInTheDocument();

      // API failure with fallback
      vi.mocked(enterpriseApi.createChart).mockRejectedValueOnce({});
      fireEvent.change(titleInput, { target: { value: 'Valid Title Fallback' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(screen.getByText(/Failed to create chart/i)).toBeInTheDocument();
      });

      // API failure with message
      vi.mocked(enterpriseApi.createChart).mockRejectedValueOnce(new Error('Server database error'));
      fireEvent.change(titleInput, { target: { value: 'Valid Title' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(screen.getByText(/Server database error/i)).toBeInTheDocument();
      });

      // Cancel modal
      const cancelBtn = screen.getByRole('button', { name: /Cancel/i });
      fireEvent.click(cancelBtn);
      expect(screen.queryByText('Create New Structure Chart')).not.toBeInTheDocument();
    });

    it('handles DeleteConfirmationModal cancel', async () => {
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        charts: [mockChart1],
      });

      render(<EnterpriseDashboard />);

      const deleteBtn = await screen.findByRole('button', { name: /Delete/i });
      fireEvent.click(deleteBtn);

      expect(screen.getByText(/Delete Structure Chart/i)).toBeInTheDocument();

      const cancelBtn = screen.getByRole('button', { name: /Cancel/i });
      fireEvent.click(cancelBtn);

      expect(screen.queryByText(/Delete Structure Chart/i)).not.toBeInTheDocument();
    });

    it('handles user role promotion, demotion, and reactivation in AdminTeamModal', async () => {
      const suspendedUser: EnterpriseUser = {
        id: 'usr_suspended',
        email: 'suspended@acme.com',
        role: 'user',
        is_primary_admin: false,
        status: 'suspended',
        organization_id: 'org_1',
        organization_name: 'Acme Fiduciary Corp',
        email_domain: 'acme.com',
      };

      vi.mocked(enterpriseApi.listUsers).mockResolvedValueOnce({
        users: [mockAdminUser, mockSecondaryAdmin, mockRegularUser, suspendedUser],
        admin_count: 2,
      });

      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        users: [mockAdminUser, mockSecondaryAdmin, mockRegularUser, suspendedUser],
      });

      render(<EnterpriseDashboard />);

      const teamBtn = await screen.findByRole('button', { name: /Team & Admins/i });
      fireEvent.click(teamBtn);

      // Demote secondary admin
      vi.mocked(enterpriseApi.updateUser).mockResolvedValueOnce({
        ...mockSecondaryAdmin,
        role: 'user',
      });
      const demoteBtn = screen.getByRole('button', { name: /Demote to User/i });
      fireEvent.click(demoteBtn);
      await waitFor(() => {
        expect(enterpriseApi.updateUser).toHaveBeenCalledWith('usr_admin_2', { role: 'user' });
      });

      // Promote regular user to admin
      vi.mocked(enterpriseApi.updateUser).mockResolvedValueOnce({
        ...mockRegularUser,
        role: 'admin',
      });
      const officerRow = screen.getByText('officer@acme.com').closest('tr')!;
      const promoteBtn = officerRow.querySelector('button')!;
      fireEvent.click(promoteBtn);
      await waitFor(() => {
        expect(enterpriseApi.updateUser).toHaveBeenCalledWith('usr_user_1', { role: 'admin' });
      });

      // Reactivate suspended user
      vi.mocked(enterpriseApi.updateUser).mockResolvedValueOnce({
        ...suspendedUser,
        status: 'active',
      });
      const reactivateBtn = screen.getByRole('button', { name: /Reactivate/i });
      fireEvent.click(reactivateBtn);
      await waitFor(() => {
        expect(enterpriseApi.updateUser).toHaveBeenCalledWith('usr_suspended', { status: 'active' });
      });

      // Close modal
      const closeBtn = screen.getByRole('button', { name: /^Close$/i });
      fireEvent.click(closeBtn);
      expect(screen.queryByText('Enterprise Team & Administrators')).not.toBeInTheDocument();
    });

    it('handles ManageChartAccessModal toggling user off and cancel button', async () => {
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        charts: [mockChart1],
        users: [mockAdminUser, mockRegularUser],
      });

      render(<EnterpriseDashboard />);

      const accessBtn = await screen.findByRole('button', { name: /Access/i });
      fireEvent.click(accessBtn);

      expect(screen.getByText(/Manage Chart Access/i)).toBeInTheDocument();

      // Checkbox is currently checked for officer, uncheck it
      const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
      fireEvent.click(checkboxes[1]);

      // Change permission on select
      const select = screen.getAllByRole('combobox')[0];
      fireEvent.change(select, { target: { value: 'READ_ONLY' } });

      // Cancel modal
      const cancelBtn = screen.getByRole('button', { name: /Cancel/i });
      fireEvent.click(cancelBtn);
      expect(screen.queryByText(/Manage Chart Access/i)).not.toBeInTheDocument();
    });

    it('handles inviteUser rejection and role cap edge case in AdminTeamModal', async () => {
      useEnterpriseStore.setState({
        sessionState: 'aal2_authenticated',
        currentUser: mockAdminUser,
        users: [mockAdminUser, mockSecondaryAdmin, mockRegularUser],
      });

      render(<EnterpriseDashboard />);

      const teamBtn = await screen.findByRole('button', { name: /Team & Admins/i });
      fireEvent.click(teamBtn);

      const emailInput = screen.getByLabelText(/Enterprise Email/i);
      const inviteBtn = screen.getByRole('button', { name: /Send Invite/i });

      // Invite failure
      vi.mocked(enterpriseApi.inviteUser).mockRejectedValueOnce(new Error('Network error'));
      fireEvent.change(emailInput, { target: { value: 'test@acme.com' } });
      fireEvent.click(inviteBtn);

      await waitFor(() => {
        expect(enterpriseApi.inviteUser).toHaveBeenCalled();
      });
    });
  });

  describe('Modal Edge Cases', () => {
    it('AdminTeamModal displays validation error when role is admin and cap is reached on submit', async () => {
      useEnterpriseStore.setState({
        currentUser: mockAdminUser,
        users: [
          mockAdminUser,
          mockSecondaryAdmin,
          { ...mockRegularUser, id: 'u3', role: 'admin' },
        ],
      });

      render(<AdminTeamModal isOpen={true} onClose={() => {}} />);
      const emailInput = screen.getByLabelText(/Enterprise Email/i);
      const roleSelect = screen.getByLabelText(/Assigned Role/i);
      const submitBtn = screen.getByRole('button', { name: /Send Invite/i });

      fireEvent.change(emailInput, { target: { value: 'test@acme.com' } });
      fireEvent.change(roleSelect, { target: { value: 'admin' } });
      fireEvent.click(submitBtn);

      expect(
        screen.getByText(/Maximum 3 Admins reached. Demote an admin before adding another/i)
      ).toBeInTheDocument();
    });

    it('renders null when AdminTeamModal is closed or role is not admin', () => {
      useEnterpriseStore.setState({ currentUser: mockRegularUser });
      const { container: c1 } = render(<AdminTeamModal isOpen={true} onClose={() => {}} />);
      expect(c1).toBeEmptyDOMElement();

      useEnterpriseStore.setState({ currentUser: mockAdminUser });
      const { container: c2 } = render(<AdminTeamModal isOpen={false} onClose={() => {}} />);
      expect(c2).toBeEmptyDOMElement();
    });

    it('renders null when ManageChartAccessModal is closed or chart is null', () => {
      const { container: c1 } = render(
        <ManageChartAccessModal chart={null} isOpen={true} onClose={() => {}} />
      );
      expect(c1).toBeEmptyDOMElement();

      const { container: c2 } = render(
        <ManageChartAccessModal chart={mockChart1} isOpen={false} onClose={() => {}} />
      );
      expect(c2).toBeEmptyDOMElement();
    });

    it('ManageChartAccessModal handles chart without assignments array', () => {
      useEnterpriseStore.setState({ users: [mockAdminUser] });
      const chartWithoutAssignments = { ...mockChart1, assignments: undefined };
      render(
        <ManageChartAccessModal chart={chartWithoutAssignments} isOpen={true} onClose={() => {}} />
      );
      expect(screen.getByText('Manage Chart Access')).toBeInTheDocument();
    });

    it('ManageChartAccessModal disables Save when users roster is empty and guards handleSave', async () => {
      useEnterpriseStore.setState({ users: [] });
      render(
        <ManageChartAccessModal chart={mockChart1} isOpen={true} onClose={() => {}} />
      );

      expect(
        screen.getByText(/No organization users loaded\. Reload before saving permissions\./i)
      ).toBeInTheDocument();

      const saveBtn = screen.getByRole('button', { name: /Save Access Permissions/i });
      expect(saveBtn).toBeDisabled();

      // Verify defensive guard inside handleSave even if disabled is bypassed
      const reactPropsKey = Object.keys(saveBtn).find((k) => k.startsWith('__reactProps$'));
      const onClick = reactPropsKey ? (saveBtn as any)[reactPropsKey]?.onClick : undefined;
      expect(typeof onClick).toBe('function');
      await act(async () => {
        await onClick();
      });
      expect(enterpriseApi.updateAssignments).not.toHaveBeenCalled();
    });

    it('ManageChartAccessModal catches updateAssignments rejection and displays inline error', async () => {
      const onClose = vi.fn();
      useEnterpriseStore.setState({ users: [mockAdminUser, mockRegularUser] });
      vi.mocked(enterpriseApi.updateAssignments)
        .mockRejectedValueOnce(new Error('Assignment update forbidden'))
        .mockRejectedValueOnce('Unknown failure');

      render(
        <ManageChartAccessModal chart={mockChart1} isOpen={true} onClose={onClose} />
      );

      const saveBtn = screen.getByRole('button', { name: /Save Access Permissions/i });
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Assignment update forbidden');
      });
      expect(onClose).not.toHaveBeenCalled();

      fireEvent.click(saveBtn);
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Failed to update chart access permissions.');
      });
      expect(onClose).not.toHaveBeenCalled();
    });

    it('displays backup-code login banner, opens AccountSecurityModal, and dismisses banner', async () => {
      vi.mocked(enterpriseApi.getMfaStatus).mockResolvedValue({
        mfa_enrolled: true,
        backup_codes_remaining: 2,
        backup_codes_total: 3,
        authenticated_via_backup_code: true,
        has_pending_rotation: false,
      });
      useEnterpriseStore.setState({
        mfaStatus: {
          mfa_enrolled: true,
          backup_codes_remaining: 2,
          backup_codes_total: 3,
          authenticated_via_backup_code: true,
          has_pending_rotation: false,
        },
      });

      render(<EnterpriseDashboard />);

      await waitFor(() => {
        expect(screen.getByText(/You signed in with an emergency backup code \(2 of 3 remaining\)/i)).toBeInTheDocument();
      });

      // Open AccountSecurityModal via header Security button
      fireEvent.click(screen.getByRole('button', { name: /Security/i }));
      expect(screen.getByText(/Account Security & Authenticator/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Close security modal/i }));

      // Open via banner CTA
      fireEvent.click(screen.getByRole('button', { name: /Set Up New Device/i }));
      expect(screen.getByText(/Account Security & Authenticator/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Close security modal/i }));

      // Dismiss banner
      fireEvent.click(screen.getByRole('button', { name: /Dismiss backup code alert/i }));
      expect(screen.queryByText(/You signed in with an emergency backup code/i)).not.toBeInTheDocument();
    });

    it('AdminTeamModal displays MFA recovery queue, approves with step-up TOTP, denies requests, and supports direct Reset MFA', async () => {
      useEnterpriseStore.setState({
        currentUser: mockAdminUser,
        users: [mockAdminUser, mockRegularUser],
      });
      vi.mocked(enterpriseApi.listMfaRecoveryRequests).mockResolvedValue([
        {
          id: 'rec_1',
          user_id: mockRegularUser.id,
          user_email: mockRegularUser.email,
          user_role: 'user',
          escalated_to_super_admin: false,
          reason: 'Lost phone',
          requested_at: '2026-11-23T12:00:00Z',
          expires_at: '2026-11-26T12:00:00Z',
        },
      ]);
      vi.mocked(enterpriseApi.adminResetUserMfa)
        .mockRejectedValueOnce({ detail: 'INVALID_ADMIN_TOTP' })
        .mockRejectedValueOnce({})
        .mockResolvedValueOnce({ success: true, user_id: mockRegularUser.id, message: 'Reset ok' });
      vi.mocked(enterpriseApi.denyMfaRecoveryRequest).mockResolvedValueOnce({
        success: true,
        request_id: 'rec_1',
        status: 'denied',
      });

      render(<AdminTeamModal isOpen={true} onClose={() => {}} />);

      await waitFor(() => {
        expect(screen.getByText(/Pending MFA Recovery Requests \(1\)/i)).toBeInTheDocument();
      });
      expect(screen.getByText(/Note: Lost phone/i)).toBeInTheDocument();

      // Approve -> opens step-up confirmation
      fireEvent.click(screen.getByRole('button', { name: /Approve & Reset MFA/i }));
      expect(screen.getByText(/Confirm MFA Reset for officer@acme.com/i)).toBeInTheDocument();

      // Validation error for short TOTP
      fireEvent.click(screen.getByRole('button', { name: /Confirm MFA Reset/i }));
      expect(screen.getByText(/Your 6-digit authenticator code is required/i)).toBeInTheDocument();

      // API error detail + fallback
      fireEvent.change(screen.getByLabelText(/Your 6-Digit TOTP/i), { target: { value: '123456' } });
      fireEvent.change(screen.getByLabelText(/Verification Note/i), { target: { value: 'Video verified' } });
      fireEvent.click(screen.getByRole('button', { name: /Confirm MFA Reset/i }));
      await waitFor(() => expect(screen.getByText('INVALID_ADMIN_TOTP')).toBeInTheDocument());

      fireEvent.click(screen.getByRole('button', { name: /Confirm MFA Reset/i }));
      await waitFor(() => expect(screen.getByText('Failed to reset user MFA')).toBeInTheDocument());

      // Cancel, then reopen via direct roster "Reset MFA" button (self has no Reset MFA button)
      fireEvent.click(screen.getByRole('button', { name: /Cancel MFA reset/i }));
      const resetBtns = screen.getAllByRole('button', { name: /^Reset MFA$/i });
      expect(resetBtns).toHaveLength(1);
      fireEvent.click(resetBtns[0]);

      fireEvent.change(screen.getByLabelText(/Your 6-Digit TOTP/i), { target: { value: '654321' } });
      fireEvent.click(screen.getByRole('button', { name: /Confirm MFA Reset/i }));
      await waitFor(() => {
        expect(screen.getByText(/MFA credentials reset for officer@acme.com/i)).toBeInTheDocument();
      });

      // Deny flow
      fireEvent.click(screen.getByRole('button', { name: /^Deny$/i }));
      await waitFor(() => {
        expect(screen.getByText('Recovery request denied.')).toBeInTheDocument();
      });
    });

    it('AdminTeamModal handles listMfaRecoveryRequests failure gracefully', async () => {
      useEnterpriseStore.setState({
        currentUser: mockAdminUser,
        users: [mockAdminUser],
      });
      vi.mocked(enterpriseApi.listMfaRecoveryRequests).mockRejectedValueOnce(new Error('load fail'));
      render(<AdminTeamModal isOpen={true} onClose={() => {}} />);
      await waitFor(() => {
        expect(enterpriseApi.listMfaRecoveryRequests).toHaveBeenCalled();
      });
      expect(screen.queryByText(/Pending MFA Recovery Requests/i)).not.toBeInTheDocument();
    });
  });
});
