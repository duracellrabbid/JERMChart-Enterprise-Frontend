import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { App } from '../App';
import { useEnterpriseStore } from '../store/useEnterpriseStore';
import * as enterpriseApi from '../services/enterpriseApi';
import type { EnterpriseUser } from '../types/enterprise';

vi.mock('../services/enterpriseApi');

vi.mock('@client/App', () => ({
  default: ({ headerLeftSlot, headerRightSlot }: any) => (
    <div data-testid="mock-client-app">
      <div>{headerLeftSlot}</div>
      <div>{headerRightSlot}</div>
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

describe('Root Enterprise App Routing & MFA Gate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useEnterpriseStore.getState().reset();
    vi.mocked(enterpriseApi.getSystemEnvironment).mockResolvedValue({
      environment: 'local_dev',
      label: 'Local Testing',
    });
  });

  it('renders LoginPage when session check fails (unauthenticated)', async () => {
    vi.mocked(enterpriseApi.getMe).mockRejectedValueOnce(new Error('401'));
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/JERMChart Enterprise/i)).toBeInTheDocument();
    });
  });

  it('keeps MfaChallengePage mounted during first-time enrollment so user can save backup codes before entering dashboard', async () => {
    vi.mocked(enterpriseApi.getMe).mockRejectedValueOnce(new Error('401'));
    vi.mocked(enterpriseApi.exchangeMagicLink).mockResolvedValueOnce({ mfa_enrolled: false });
    vi.mocked(enterpriseApi.setupTotp).mockResolvedValueOnce({
      provisioning_uri: 'otpauth://totp/JERMChart:admin@acme.com?secret=NEWSECRET',
      secret: 'NEWSECRET',
    });
    vi.mocked(enterpriseApi.verifyTotp).mockResolvedValueOnce({
      backup_codes: ['AAAA-1111-BBBB', 'CCCC-2222-DDDD', 'EEEE-3333-FFFF'],
    });
    vi.mocked(enterpriseApi.getMe).mockResolvedValueOnce(mockAdminUser);
    vi.mocked(enterpriseApi.listCharts).mockResolvedValue([]);
    vi.mocked(enterpriseApi.listUsers).mockResolvedValue({ users: [mockAdminUser], admin_count: 1 });

    window.history.pushState({}, '', '?token=first_time_tok');
    try {
      render(<App />);
      const confirmBtn = await screen.findByRole('button', { name: /Confirm Sign In/i });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByText(/Two-Factor Enrollment/i)).toBeInTheDocument();
      });
      expect(screen.getByText('NEWSECRET')).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/6-Digit Security Code/i), {
        target: { value: '123456' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Verify & Complete Enrollment/i }));

      // Backup codes MUST stay visible on screen and NOT immediately unmount to Dashboard
      await waitFor(() => {
        expect(screen.getByText(/Save Your Emergency Backup Codes/i)).toBeInTheDocument();
      });
      expect(screen.getByText('AAAA-1111-BBBB')).toBeInTheDocument();

      // Clicking "I Have Saved These Codes" transitions to EnterpriseDashboard
      fireEvent.click(screen.getByRole('button', { name: /I Have Saved These Codes/i }));
      await waitFor(() => {
        expect(screen.getByText('Structure Charts')).toBeInTheDocument();
      });
    } finally {
      window.history.pushState({}, '', '/');
    }
  });

  it('passes mfaEnrolled=true for returning users so setupTotp is not called', async () => {
    vi.mocked(enterpriseApi.getMe).mockRejectedValueOnce(new Error('401'));
    vi.mocked(enterpriseApi.exchangeMagicLink).mockResolvedValueOnce({ mfa_enrolled: true });

    window.history.pushState({}, '', '?token=returning_tok');
    try {
      render(<App />);
      const confirmBtn = await screen.findByRole('button', { name: /Confirm Sign In/i });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByText(/Two-Factor Authentication/i)).toBeInTheDocument();
      });
      expect(enterpriseApi.setupTotp).not.toHaveBeenCalled();
    } finally {
      window.history.pushState({}, '', '/');
    }
  });

  it('renders EnterpriseChartWorkspace when aal2_authenticated and activeChartId is set, and loading state otherwise', async () => {
    vi.mocked(enterpriseApi.getMe).mockResolvedValueOnce(mockAdminUser);
    useEnterpriseStore.setState({
      sessionState: 'aal2_authenticated',
      currentUser: mockAdminUser,
      activeChartId: 'chart_1',
      activeVersion: 1,
      activePermission: 'READ_WRITE',
      activeChartData: {
        metadata: { chartTitle: 'Loaded Chart', effectiveDate: '2026-10-22' },
        entities: [],
        relationships: [],
      },
    });

    render(<App />);
    await waitFor(() => {
      expect(screen.getByTestId('mock-client-app')).toBeInTheDocument();
    });

    // Exercise fallback loading state when sessionState is an unexpected/transitional value
    useEnterpriseStore.setState({ sessionState: 'checking' as any });
    await waitFor(() => {
      expect(screen.getByText(/Verifying Enterprise Session/i)).toBeInTheDocument();
    });
  });

  it('renders ClaimOnboardingCard when path is /enterprise/claim-onboarding and transitions to login on completion', async () => {
    vi.mocked(enterpriseApi.getMe).mockRejectedValueOnce(new Error('401'));
    vi.mocked(enterpriseApi.verifyEnterpriseMutation).mockResolvedValueOnce({
      status: 'COMMITTED',
      enterprise_id: 'ent_1',
      message: 'Onboarded',
    });

    window.history.pushState({}, '', '/enterprise/claim-onboarding?token=onboard_test_token');
    try {
      render(<App />);
      await waitFor(() => {
        expect(screen.getByText(/Confirm Enterprise Onboarding/i)).toBeInTheDocument();
      });
      const confirmBtn = screen.getByRole('button', { name: /Confirm & Activate Enterprise/i });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByText(/Enterprise Activated Successfully/i)).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Proceed to Sign In/i }));

      // After completing onboarding, the app should seamlessly display the Login form
      await waitFor(() => {
        expect(screen.getByLabelText(/Enterprise Email/i)).toBeInTheDocument();
      });
    } finally {
      window.history.pushState({}, '', '/');
    }
  });
});
