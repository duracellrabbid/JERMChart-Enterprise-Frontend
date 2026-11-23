import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { SuperAdminDashboard } from '../../super-admin/components/dashboard/SuperAdminDashboard';
import { EnterpriseRosterView } from '../../super-admin/components/dashboard/EnterpriseRosterView';
import { SuperAdminApp } from '../../super-admin/SuperAdminApp';
import { useSuperAdminStore } from '../../super-admin/store/useSuperAdminStore';
import { useThemeStore } from '@client/store/useThemeStore';
import * as superAdminApi from '../../super-admin/services/superAdminApi';
import * as enterpriseApi from '../../services/enterpriseApi';

vi.mock('../../super-admin/services/superAdminApi');

describe('SuperAdminDashboard and SuperAdminApp', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSuperAdminStore.getState().reset();
    vi.spyOn(enterpriseApi, 'getSystemEnvironment').mockResolvedValue({
      environment: 'local_dev',
      label: 'Local Testing',
    });
  });

  describe('SuperAdminDashboard', () => {
    it('renders dashboard header, admin profile, and switches between tabs', async () => {
      useSuperAdminStore.setState({
        authStage: 'authenticated',
        adminProfile: {
          id: 'admin-1',
          email: 'admin@jermchart.local',
          role: 'super_admin',
          is_active: true,
        },
        enterprises: [
          {
            id: 'ent-1',
            name: 'Acme Fiduciary Corp',
            domain: 'acmefiduciary.com',
            status: 'ACTIVE',
            created_at: '2026-10-24T00:00:00Z',
          },
        ],
        auditLogs: [
          {
            id: 'log-1',
            actor_id: 'admin-1',
            action_type: 'SUPER_ADMIN_LOGIN',
            current_record_hash: 'hash-1234567890abcdef',
            previous_record_hash: 'GENESIS',
            created_at: '2026-10-24T00:00:00Z',
          },
        ],
      });

      render(<SuperAdminDashboard />);

      expect(screen.getByText(/JERMChart Platform Administration/i)).toBeInTheDocument();
      expect(screen.getByText('admin@jermchart.local')).toBeInTheDocument();
      expect(screen.getByText('Acme Fiduciary Corp')).toBeInTheDocument();

      // Switch to Audit Ledger tab
      fireEvent.click(screen.getByRole('tab', { name: /Audit Ledger/i }));
      expect(screen.getByText('hash-1234567890abcdef')).toBeInTheDocument();
      expect(screen.getByText('SUPER_ADMIN_LOGIN')).toBeInTheDocument();

      // Switch back to Tenants tab
      fireEvent.click(screen.getByRole('tab', { name: /Enterprise Tenants/i }));
      expect(screen.getByText('Acme Fiduciary Corp')).toBeInTheDocument();
    });

    it('renders ThemeToggle in header and toggles document theme between dark and light', () => {
      localStorage.removeItem('jermchart_theme');
      useThemeStore.getState().initTheme('dark');
      useSuperAdminStore.setState({
        authStage: 'authenticated',
        adminProfile: {
          id: 'admin-1',
          email: 'admin@jermchart.local',
          role: 'super_admin',
          is_active: true,
        },
        enterprises: [],
      });

      render(<SuperAdminDashboard />);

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

    it('opens Onboard Enterprise modal, submits data, and closes modal', async () => {
      vi.mocked(superAdminApi.onboardEnterprise).mockResolvedValueOnce({
        id: 'ent-new',
        status: 'PENDING_VERIFICATION',
      });
      vi.mocked(superAdminApi.listEnterprises).mockResolvedValueOnce([]);

      useSuperAdminStore.setState({
        authStage: 'authenticated',
        adminProfile: { id: 'admin-1', email: 'admin@jermchart.local', role: 'super_admin', is_active: true },
        enterprises: [],
      });

      render(<SuperAdminDashboard />);

      // Step 1: Click "Onboard Enterprise" -> opens Preflight Modal
      fireEvent.click(screen.getByRole('button', { name: /Onboard Enterprise/i }));
      expect(screen.getByText(/Enterprise DNS Configuration Check/i)).toBeInTheDocument();

      // Close preflight
      fireEvent.click(screen.getByLabelText('Close'));
      expect(screen.queryByText(/Enterprise DNS Configuration Check/i)).not.toBeInTheDocument();

      // Step 2: Open preflight and proceed with "Yes, proceed to onboarding"
      fireEvent.click(screen.getByRole('button', { name: /Onboard Enterprise/i }));
      fireEvent.click(screen.getByRole('button', { name: /Yes, proceed to onboarding/i }));
      expect(screen.getByText(/Stage New Enterprise Onboarding/i)).toBeInTheDocument();

      // Test cancel/close modal
      fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));
      expect(screen.queryByText(/Stage New Enterprise Onboarding/i)).not.toBeInTheDocument();

      // Re-open via preflight and submit form
      fireEvent.click(screen.getByRole('button', { name: /Onboard Enterprise/i }));
      fireEvent.click(screen.getByRole('button', { name: /Yes, proceed to onboarding/i }));

      fireEvent.change(screen.getByLabelText(/Enterprise Legal Name/i), { target: { value: 'Beta Holdings' } });
      fireEvent.change(screen.getByLabelText(/Corporate Email Domain/i), { target: { value: 'betaholdings.com' } });
      fireEvent.change(screen.getByLabelText(/Operating Address/i), { target: { value: '100 Main St' } });
      fireEvent.change(screen.getByLabelText(/Billing Address/i), { target: { value: '100 Main St' } });
      fireEvent.change(screen.getByLabelText(/Billing Email/i), { target: { value: 'billing@betaholdings.com' } });
      fireEvent.change(screen.getByLabelText(/Designated Main Admin Name/i), { target: { value: 'Jane Admin' } });
      fireEvent.change(screen.getByLabelText(/Main Admin Email/i), { target: { value: 'admin@betaholdings.com' } });
      fireEvent.change(screen.getByLabelText(/Simulated DNS TXT Record/i), {
        target: { value: 'jermchart-verification=beta123' },
      });
      fireEvent.change(screen.getByLabelText(/Super Admin TOTP Authorization/i), { target: { value: '123456' } });

      fireEvent.click(screen.getByRole('button', { name: /Stage Enterprise Onboarding/i }));

      await waitFor(() => {
        expect(superAdminApi.onboardEnterprise).toHaveBeenCalled();
      });
    });

    it('navigates through DNS Challenge Generator to Onboard modal with pre-filled domain', async () => {
      vi.spyOn(superAdminApi, 'getDnsChallengeInfo').mockResolvedValueOnce({
        domain: 'prefilledcorp.com',
        record_type: 'TXT',
        host: '_jermchart-challenge.prefilledcorp.com',
        value: 'jermchart-verification=token456',
        prefix: 'jermchart',
      });

      useSuperAdminStore.setState({
        authStage: 'authenticated',
        adminProfile: { id: 'admin-1', email: 'admin@jermchart.local', role: 'super_admin', is_active: true },
        enterprises: [],
      });

      render(<SuperAdminDashboard />);

      fireEvent.click(screen.getByRole('button', { name: /Onboard Enterprise/i }));
      fireEvent.click(screen.getByRole('button', { name: /No, generate DNS record/i }));

      expect(screen.getByText(/Generate Enterprise DNS Challenge/i)).toBeInTheDocument();

      const domainInput = screen.getByPlaceholderText('acmefiduciary.com');
      fireEvent.change(domainInput, { target: { value: 'prefilledcorp.com' } });

      await waitFor(() => {
        expect(screen.getByText('_jermchart-challenge.prefilledcorp.com')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Proceed to Onboarding/i }));

      expect(screen.getByText(/Stage New Enterprise Onboarding/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Corporate Email Domain/i)).toHaveValue('prefilledcorp.com');
    });

    it('closes DNS Challenge Generator modal when Close is clicked', () => {
      useSuperAdminStore.setState({
        authStage: 'authenticated',
        adminProfile: { id: 'admin-1', email: 'admin@jermchart.local', role: 'super_admin', is_active: true },
        enterprises: [],
      });

      render(<SuperAdminDashboard />);

      fireEvent.click(screen.getByRole('button', { name: /Onboard Enterprise/i }));
      fireEvent.click(screen.getByRole('button', { name: /No, generate DNS record/i }));

      expect(screen.getByText(/Generate Enterprise DNS Challenge/i)).toBeInTheDocument();
      fireEvent.click(screen.getByLabelText('Close'));
      expect(screen.queryByText(/Generate Enterprise DNS Challenge/i)).not.toBeInTheDocument();
    });

    it('supports cancelling staged pending mutations with TOTP and dismiss button', async () => {
      vi.mocked(superAdminApi.cancelPendingMutation).mockResolvedValueOnce({ message: 'Cancelled' });
      vi.mocked(superAdminApi.listEnterprises).mockResolvedValueOnce([]);

      useSuperAdminStore.setState({
        authStage: 'authenticated',
        adminProfile: { id: 'admin-1', email: 'admin@jermchart.local', role: 'super_admin', is_active: true },
        enterprises: [
          {
            id: 'ent-pending',
            name: 'Pending Corp',
            domain: 'pendingcorp.com',
            status: 'PENDING_VERIFICATION',
            created_at: '2026-10-24T00:00:00Z',
          },
        ],
      });

      render(<SuperAdminDashboard />);

      expect(screen.getByText(/PENDING_VERIFICATION/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Cancel Staged Mutation/i }));

      // Test dismiss button
      fireEvent.click(screen.getByRole('button', { name: /Dismiss/i }));
      expect(screen.queryByLabelText(/Super Admin TOTP/i)).not.toBeInTheDocument();

      // Re-click and submit with reason
      fireEvent.click(screen.getByRole('button', { name: /Cancel Staged Mutation/i }));
      fireEvent.change(screen.getByPlaceholderText(/Reason for cancellation/i), {
        target: { value: 'Custom cancellation reason' },
      });
      fireEvent.change(screen.getByLabelText(/Super Admin TOTP/i), { target: { value: '654321' } });
      fireEvent.click(screen.getByRole('button', { name: /Confirm Cancellation/i }));

      await waitFor(() => {
        expect(superAdminApi.cancelPendingMutation).toHaveBeenCalledWith(
          'ent-pending',
          'Custom cancellation reason',
          '654321'
        );
      });
    });

    it('displays error in OnboardEnterpriseModal when store has error', () => {
      useSuperAdminStore.setState({
        authStage: 'authenticated',
        adminProfile: { id: 'admin-1', email: 'admin@jermchart.local', role: 'super_admin', is_active: true },
        error: 'DUPLICATE_DOMAIN_ERROR',
      });

      render(<SuperAdminDashboard />);
      fireEvent.click(screen.getByRole('button', { name: /Onboard Enterprise/i }));
      fireEvent.click(screen.getByRole('button', { name: /Yes, proceed to onboarding/i }));
      expect(screen.getByRole('alert')).toHaveTextContent('DUPLICATE_DOMAIN_ERROR');
    });

    it('renders empty audit ledger state and triggers refresh', async () => {
      vi.mocked(superAdminApi.listAuditLogs).mockResolvedValueOnce([]);

      useSuperAdminStore.setState({
        authStage: 'authenticated',
        adminProfile: { id: 'admin-1', email: 'admin@jermchart.local', role: 'super_admin', is_active: true },
        enterprises: [],
        auditLogs: [],
      });

      render(<SuperAdminDashboard />);
      fireEvent.click(screen.getByRole('tab', { name: /Audit Ledger/i }));

      expect(screen.getByText(/No audit log entries recorded yet/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Refresh Ledger/i }));
      await waitFor(() => {
        expect(superAdminApi.listAuditLogs).toHaveBeenCalled();
      });
    });

    it('triggers logout when Logout button is clicked', async () => {
      vi.mocked(superAdminApi.logoutSuperAdmin).mockResolvedValueOnce();

      useSuperAdminStore.setState({
        authStage: 'authenticated',
        adminProfile: { id: 'admin-1', email: 'admin@jermchart.local', role: 'super_admin', is_active: true },
      });

      render(<SuperAdminDashboard />);
      fireEvent.click(screen.getByRole('button', { name: /Sign Out/i }));

      await waitFor(() => {
        expect(superAdminApi.logoutSuperAdmin).toHaveBeenCalled();
      });
    });

    it('normalizes lowercase status, falls back domain/date, uses pending_mutation_id, and refreshes on click/focus', async () => {
      vi.mocked(superAdminApi.listEnterprises).mockResolvedValue([]);
      vi.mocked(superAdminApi.cancelPendingMutation).mockResolvedValueOnce({ message: 'Cancelled' });

      useSuperAdminStore.setState({
        authStage: 'authenticated',
        adminProfile: { id: 'admin-1', email: 'admin@jermchart.local', role: 'super_admin', is_active: true },
        enterprises: [
          {
            id: 'ent-active-lower',
            name: 'Lowercase Active Ltd',
            status: 'active',
            main_admin_email: 'ceo@lowercasecorp.com',
          },
          {
            id: 'ent-pending-fallback',
            name: 'Fallback Pending Ltd',
            status: '',
            main_admin_email: 'invalid-email-without-at',
            has_pending_verification: true,
            pending_mutation_id: 'mut-999',
          },
          {
            id: 'ent-minimal-no-email',
            name: 'Minimal No Email Ltd',
            status: 'ACTIVE',
          },
        ],
      });

      render(<SuperAdminDashboard />);

      expect(screen.getAllByText('ACTIVE')).toHaveLength(2);
      expect(screen.getByText('lowercasecorp.com')).toBeInTheDocument();
      expect(screen.getByText('PENDING_VERIFICATION')).toBeInTheDocument();
      expect(screen.getAllByText('—')).toHaveLength(3);

      // Cancel uses pending_mutation_id when provided
      fireEvent.click(screen.getByRole('button', { name: /Cancel Staged Mutation/i }));
      fireEvent.change(screen.getByLabelText(/Super Admin TOTP/i), { target: { value: '112233' } });
      fireEvent.click(screen.getByRole('button', { name: /Confirm Cancellation/i }));

      await waitFor(() => {
        expect(superAdminApi.cancelPendingMutation).toHaveBeenCalledWith(
          'mut-999',
          'Super Admin requested cancellation',
          '112233'
        );
      });

      // Manual Refresh button click triggers fetchEnterprises
      const callsBeforeRefresh = vi.mocked(superAdminApi.listEnterprises).mock.calls.length;
      fireEvent.click(screen.getByRole('button', { name: /Refresh/i }));
      await waitFor(() => {
        expect(vi.mocked(superAdminApi.listEnterprises).mock.calls.length).toBe(callsBeforeRefresh + 1);
      });

      // Window focus on 'tenants' tab refreshes enterprises
      fireEvent(window, new Event('focus'));
      await waitFor(() => {
        expect(vi.mocked(superAdminApi.listEnterprises).mock.calls.length).toBe(callsBeforeRefresh + 2);
      });

      // Switching to 'audit' tab ignores window focus enterprise refresh
      vi.mocked(superAdminApi.listAuditLogs).mockResolvedValueOnce([]);
      fireEvent.click(screen.getByRole('tab', { name: /Audit Ledger/i }));
      fireEvent(window, new Event('focus'));
      expect(vi.mocked(superAdminApi.listEnterprises).mock.calls.length).toBe(callsBeforeRefresh + 2);
    });

    it('renders EnterpriseRosterView without onRefresh and shows loading state on Refresh when provided', () => {
      const { rerender } = render(
        <EnterpriseRosterView
          enterprises={[]}
          isLoading={false}
          onOpenOnboard={vi.fn()}
          onCancelMutation={vi.fn()}
        />
      );
      expect(screen.queryByRole('button', { name: /Refresh/i })).not.toBeInTheDocument();

      rerender(
        <EnterpriseRosterView
          enterprises={[]}
          isLoading={true}
          onOpenOnboard={vi.fn()}
          onCancelMutation={vi.fn()}
          onRefresh={vi.fn()}
        />
      );
      expect(screen.getByRole('button', { name: /Refresh/i })).toBeDisabled();
    });
  });

  describe('SuperAdminApp (Top-Level State Router)', () => {
    it('verifies session on mount and renders credentials card if unauthenticated', async () => {
      vi.mocked(superAdminApi.getSuperAdminMe).mockRejectedValueOnce(new Error('UNAUTHENTICATED'));

      render(<SuperAdminApp />);

      await waitFor(() => {
        expect(screen.getByLabelText(/Platform Administrator Email/i)).toBeInTheDocument();
      });
    });

    it('renders email_pending card and handles back navigation', async () => {
      useSuperAdminStore.setState({
        authStage: 'email_pending',
      });

      render(<SuperAdminApp />);
      expect(screen.getByLabelText(/Email Verification Token/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Return to Login/i }));
      expect(useSuperAdminStore.getState().authStage).toBe('credentials');
    });

    it('renders totp_challenge card and handles back navigation', async () => {
      useSuperAdminStore.setState({
        authStage: 'totp_challenge',
        totpPendingToken: 'totp-token-888',
      });

      render(<SuperAdminApp />);
      expect(screen.getByLabelText(/Authenticator 6-Digit TOTP/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Back to Email Challenge/i }));
      expect(useSuperAdminStore.getState().authStage).toBe('email_pending');
    });

    it('renders dashboard immediately when session verification succeeds', async () => {
      vi.mocked(superAdminApi.getSuperAdminMe).mockResolvedValueOnce({
        id: 'admin-uuid',
        email: 'admin@jermchart.local',
        role: 'super_admin',
        is_active: true,
      });
      vi.mocked(superAdminApi.listEnterprises).mockResolvedValueOnce([]);
      vi.mocked(superAdminApi.listAuditLogs).mockResolvedValueOnce([]);

      render(<SuperAdminApp />);

      await waitFor(() => {
        expect(screen.getByText(/JERMChart Platform Administration/i)).toBeInTheDocument();
      });
    });

    it('opens SuperAdminSecurityModal from header Security button', () => {
      useSuperAdminStore.setState({
        authStage: 'authenticated',
        adminProfile: { id: 'admin-1', email: 'admin@jermchart.local', role: 'super_admin', is_active: true },
      });
      render(<SuperAdminDashboard />);
      fireEvent.click(screen.getByRole('button', { name: /Security/i }));
      expect(screen.getByText(/Super Admin Authenticator Setup/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Close super admin security modal/i }));
      expect(screen.queryByText(/Super Admin Authenticator Setup/i)).not.toBeInTheDocument();
    });

    it('inspects Tenant Admins in EnterpriseRosterView and resets locked-out admin MFA with validation', async () => {
      useSuperAdminStore.setState({
        authStage: 'authenticated',
        adminProfile: { id: 'admin-1', email: 'admin@jermchart.local', role: 'super_admin', is_active: true },
        enterprises: [
          {
            id: 'ent-active-1',
            name: 'Alpha Trust Corp',
            domain: 'alphatrust.com',
            status: 'ACTIVE',
          },
        ],
      });

      vi.mocked(superAdminApi.listEnterpriseAdmins)
        .mockRejectedValueOnce({ detail: 'ROSTER_ERR' })
        .mockResolvedValueOnce({} as any)
        .mockResolvedValue({
          users: [
            {
              id: 'adm-1',
              email: 'admin0@alphatrust.com',
              role: 'admin',
              is_primary_admin: true,
              status: 'active',
              has_pending_mfa_recovery: true,
            },
          ],
          admin_count: 1,
          masked_users_count: 4,
        });
      vi.mocked(superAdminApi.resetTenantAdminMfa)
        .mockRejectedValueOnce({ message: 'Msg err' })
        .mockRejectedValueOnce({})
        .mockRejectedValueOnce('plain')
        .mockResolvedValueOnce({
          success: true,
          enterprise_id: 'ent-active-1',
          user_id: 'adm-1',
          message: 'Reset ok',
        });

      render(<SuperAdminDashboard />);

      // First click hits load error
      fireEvent.click(screen.getByRole('button', { name: /Tenant Admins/i }));
      await waitFor(() => expect(screen.getByText('ROSTER_ERR')).toBeInTheDocument());
      fireEvent.click(screen.getByRole('button', { name: /Close tenant admins panel/i }));

      // Second click handles empty/undefined payload fallback
      fireEvent.click(screen.getByRole('button', { name: /Tenant Admins/i }));
      await waitFor(() => expect(screen.getByText(/0 admin\(s\) visible/i)).toBeInTheDocument());
      fireEvent.click(screen.getByRole('button', { name: /Close tenant admins panel/i }));

      // Re-open succeeds
      fireEvent.click(screen.getByRole('button', { name: /Tenant Admins/i }));
      await waitFor(() => expect(screen.getByText('admin0@alphatrust.com')).toBeInTheDocument());
      expect(screen.getByText('Admin #0')).toBeInTheDocument();
      expect(screen.getByText('Pending MFA Recovery')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Reset Admin MFA/i }));

      // Validation: missing TOTP
      fireEvent.click(screen.getByRole('button', { name: /Confirm Admin MFA Reset/i }));
      expect(screen.getByText(/Super Admin 6-digit TOTP code is required/i)).toBeInTheDocument();

      // Validation: short reason
      fireEvent.change(screen.getByLabelText(/Super Admin TOTP/i), { target: { value: '123456' } });
      fireEvent.change(screen.getByLabelText(/Audit Reason/i), { target: { value: 'short' } });
      fireEvent.click(screen.getByRole('button', { name: /Confirm Admin MFA Reset/i }));
      expect(screen.getByText(/Audit reason must be at least 10 characters/i)).toBeInTheDocument();

      // API error message & fallback, then retry
      fireEvent.change(screen.getByLabelText(/Audit Reason/i), { target: { value: 'Verified sole admin via phone' } });
      fireEvent.click(screen.getByRole('button', { name: /Confirm Admin MFA Reset/i }));
      await waitFor(() => expect(screen.getByText('Msg err')).toBeInTheDocument());

      fireEvent.click(screen.getByRole('button', { name: /Confirm Admin MFA Reset/i }));
      await waitFor(() => expect(screen.getByText('Failed to reset tenant admin MFA')).toBeInTheDocument());

      fireEvent.click(screen.getByRole('button', { name: /Confirm Admin MFA Reset/i }));
      await waitFor(() => expect(screen.getByText('Failed to reset tenant admin MFA')).toBeInTheDocument());

      // Success
      fireEvent.click(screen.getByRole('button', { name: /Confirm Admin MFA Reset/i }));
      await waitFor(() => {
        expect(screen.getByText(/MFA reset completed for admin0@alphatrust.com/i)).toBeInTheDocument();
      });

      // Cancel button path
      fireEvent.click(screen.getByRole('button', { name: /Reset Admin MFA/i }));
      fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
      expect(screen.queryByRole('button', { name: /Confirm Admin MFA Reset/i })).not.toBeInTheDocument();
    });
  });
});
