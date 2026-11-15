import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useSuperAdminStore } from '../../super-admin/store/useSuperAdminStore';
import * as superAdminApi from '../../super-admin/services/superAdminApi';

vi.mock('../../super-admin/services/superAdminApi');

describe('useSuperAdminStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSuperAdminStore.getState().reset();
  });

  it('initializes with default unauthenticated credentials state', () => {
    const state = useSuperAdminStore.getState();
    expect(state.authStage).toBe('credentials');
    expect(state.totpPendingToken).toBeNull();
    expect(state.adminProfile).toBeNull();
    expect(state.enterprises).toEqual([]);
    expect(state.auditLogs).toEqual([]);
    expect(state.isLoading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('login action transitions to email_pending on success without exposing devEmailToken', async () => {
    vi.mocked(superAdminApi.loginSuperAdmin).mockResolvedValueOnce({
      status: 'EMAIL_VERIFICATION_REQUIRED',
      message: 'Email link sent',
    });

    await useSuperAdminStore.getState().login('admin@jermchart.local', 'DevSuperAdminPassword123!');
    const state = useSuperAdminStore.getState();
    expect(state.authStage).toBe('email_pending');
    expect('devEmailToken' in state).toBe(false);
    expect(state.error).toBeNull();
  });

  it('login action captures and sets error on rejection', async () => {
    vi.mocked(superAdminApi.loginSuperAdmin).mockRejectedValueOnce(new Error('INVALID_CREDENTIALS'));

    await expect(
      useSuperAdminStore.getState().login('admin@jermchart.local', 'WrongPassword!')
    ).rejects.toThrow('INVALID_CREDENTIALS');

    const state = useSuperAdminStore.getState();
    expect(state.error).toBe('INVALID_CREDENTIALS');
    expect(state.authStage).toBe('credentials');
  });

  it('verifyEmail action transitions to totp_challenge and records totpPendingToken', async () => {
    vi.mocked(superAdminApi.verifyEmailToken).mockResolvedValueOnce({
      status: 'TOTP_VERIFICATION_REQUIRED',
      totp_pending_token: 'pending-totp-token-123',
      message: 'Verified',
    });

    await useSuperAdminStore.getState().verifyEmail('test-email-token');
    const state = useSuperAdminStore.getState();
    expect(state.authStage).toBe('totp_challenge');
    expect(state.totpPendingToken).toBe('pending-totp-token-123');
    expect(state.error).toBeNull();
  });

  it('verifyEmail captures error on invalid token', async () => {
    vi.mocked(superAdminApi.verifyEmailToken).mockRejectedValueOnce(new Error('Invalid token'));

    await expect(useSuperAdminStore.getState().verifyEmail('bad-token')).rejects.toThrow('Invalid token');
    expect(useSuperAdminStore.getState().error).toBe('Invalid token');
  });

  it('verifyTotp transitions to authenticated and loads admin profile', async () => {
    useSuperAdminStore.setState({ totpPendingToken: 'pending-totp-token-123' });

    vi.mocked(superAdminApi.verifyTotpCode).mockResolvedValueOnce({
      access_token: 'session-token',
      token_type: 'bearer',
      role: 'super_admin',
      aal: 'aal3',
      message: 'Success',
    });

    vi.mocked(superAdminApi.getSuperAdminMe).mockResolvedValueOnce({
      id: 'super-admin-id',
      email: 'admin@jermchart.local',
      role: 'super_admin',
      is_active: true,
    });

    await useSuperAdminStore.getState().verifyTotp('123456');
    const state = useSuperAdminStore.getState();
    expect(state.authStage).toBe('authenticated');
    expect(state.adminProfile?.email).toBe('admin@jermchart.local');
    expect(state.error).toBeNull();
  });

  it('verifyTotp throws when totpPendingToken is missing', async () => {
    useSuperAdminStore.setState({ totpPendingToken: null });
    await expect(useSuperAdminStore.getState().verifyTotp('123456')).rejects.toThrow(
      'Missing intermediate TOTP verification token'
    );
  });

  it('checkSession verifies session against /me and sets authenticated state', async () => {
    vi.mocked(superAdminApi.getSuperAdminMe).mockResolvedValueOnce({
      id: 'super-admin-id',
      email: 'admin@jermchart.local',
      role: 'super_admin',
      is_active: true,
    });

    await useSuperAdminStore.getState().checkSession();
    const state = useSuperAdminStore.getState();
    expect(state.authStage).toBe('authenticated');
    expect(state.adminProfile?.id).toBe('super-admin-id');
  });

  it('checkSession resets to credentials when /me rejects without URL token', async () => {
    vi.mocked(superAdminApi.getSuperAdminMe).mockRejectedValueOnce(new Error('UNAUTHENTICATED'));

    await useSuperAdminStore.getState().checkSession();
    const state = useSuperAdminStore.getState();
    expect(state.authStage).toBe('credentials');
    expect(state.adminProfile).toBeNull();
  });

  it('checkSession transitions to email_pending when /me rejects with token query param', async () => {
    vi.mocked(superAdminApi.getSuperAdminMe).mockRejectedValueOnce(new Error('UNAUTHENTICATED'));
    window.history.pushState({}, '', '/super-admin/verify-email?token=magic-token-xyz');

    try {
      await useSuperAdminStore.getState().checkSession();
      const state = useSuperAdminStore.getState();
      expect(state.authStage).toBe('email_pending');
      expect(state.adminProfile).toBeNull();
    } finally {
      window.history.pushState({}, '', '/super-admin');
    }
  });

  it('logout resets state and calls logout API', async () => {
    useSuperAdminStore.setState({
      authStage: 'authenticated',
      adminProfile: { id: 'admin-id', email: 'admin@test.com', role: 'super_admin', is_active: true },
    });

    vi.mocked(superAdminApi.logoutSuperAdmin).mockResolvedValueOnce();

    await useSuperAdminStore.getState().logout();
    const state = useSuperAdminStore.getState();
    expect(state.authStage).toBe('credentials');
    expect(state.adminProfile).toBeNull();
    expect(superAdminApi.logoutSuperAdmin).toHaveBeenCalled();
  });

  it('fetchEnterprises populates enterprises list', async () => {
    vi.mocked(superAdminApi.listEnterprises).mockResolvedValueOnce([
      {
        id: 'ent-1',
        name: 'Acme Fiduciary',
        domain: 'acmefiduciary.com',
        status: 'ACTIVE',
        created_at: '2026-10-24T00:00:00Z',
      },
    ]);

    await useSuperAdminStore.getState().fetchEnterprises();
    expect(useSuperAdminStore.getState().enterprises).toHaveLength(1);
  });

  it('onboardEnterprise calls API and refreshes list', async () => {
    vi.mocked(superAdminApi.onboardEnterprise).mockResolvedValueOnce({ id: 'ent-2', status: 'PENDING_VERIFICATION' });
    vi.mocked(superAdminApi.listEnterprises).mockResolvedValueOnce([
      {
        id: 'ent-2',
        name: 'Beta Trust',
        domain: 'betatrust.com',
        status: 'PENDING_VERIFICATION',
        created_at: '2026-10-24T00:00:00Z',
      },
    ]);

    const payload = {
      name: 'Beta Trust',
      domain: 'betatrust.com',
      operating_address: 'Address 1',
      billing_address: 'Address 1',
      billing_email: 'billing@beta.com',
      main_admin_name: 'Jane Beta',
      main_admin_email: 'jane@beta.com',
    };

    await useSuperAdminStore.getState().onboardEnterprise(payload, '123456');
    expect(superAdminApi.onboardEnterprise).toHaveBeenCalledWith(payload, '123456');
    expect(useSuperAdminStore.getState().enterprises).toHaveLength(1);
  });

  it('cancelMutation calls cancel API and refreshes enterprises', async () => {
    vi.mocked(superAdminApi.cancelPendingMutation).mockResolvedValueOnce({ message: 'Cancelled' });
    vi.mocked(superAdminApi.listEnterprises).mockResolvedValueOnce([]);

    await useSuperAdminStore.getState().cancelMutation('mut-1', 'Cancelled due to test', '123456');
    expect(superAdminApi.cancelPendingMutation).toHaveBeenCalledWith('mut-1', 'Cancelled due to test', '123456');
  });

  it('fetchAuditLogs retrieves and sets audit logs', async () => {
    vi.mocked(superAdminApi.listAuditLogs).mockResolvedValueOnce([
      {
        id: 'log-1',
        actor_id: 'admin-1',
        action_type: 'SUPER_ADMIN_LOGIN',
        current_record_hash: 'hash-1',
        previous_record_hash: 'GENESIS',
        created_at: '2026-10-24T00:00:00Z',
      },
    ]);

    await useSuperAdminStore.getState().fetchAuditLogs();
    expect(useSuperAdminStore.getState().auditLogs).toHaveLength(1);
  });

  it('verifyTotp captures error when api rejects', async () => {
    useSuperAdminStore.setState({ totpPendingToken: 'token-123' });
    vi.mocked(superAdminApi.verifyTotpCode).mockRejectedValueOnce(new Error('INVALID_TOTP_CODE'));

    await expect(useSuperAdminStore.getState().verifyTotp('999999')).rejects.toThrow('INVALID_TOTP_CODE');
    expect(useSuperAdminStore.getState().error).toBe('INVALID_TOTP_CODE');
  });

  it('fetchEnterprises captures error when api rejects', async () => {
    vi.mocked(superAdminApi.listEnterprises).mockRejectedValueOnce(new Error('Network error'));

    await useSuperAdminStore.getState().fetchEnterprises();
    expect(useSuperAdminStore.getState().error).toBe('Network error');
  });

  it('onboardEnterprise captures error and rethrows', async () => {
    vi.mocked(superAdminApi.onboardEnterprise).mockRejectedValueOnce(new Error('DUPLICATE_DOMAIN'));

    const payload = {
      name: 'Beta',
      domain: 'beta.com',
      operating_address: 'Addr',
      billing_address: 'Addr',
      billing_email: 'b@b.com',
      main_admin_name: 'Name',
      main_admin_email: 'a@b.com',
    };

    await expect(useSuperAdminStore.getState().onboardEnterprise(payload, '123456')).rejects.toThrow('DUPLICATE_DOMAIN');
    expect(useSuperAdminStore.getState().error).toBe('DUPLICATE_DOMAIN');
  });

  it('cancelMutation captures error and rethrows', async () => {
    vi.mocked(superAdminApi.cancelPendingMutation).mockRejectedValueOnce(new Error('MUTATION_NOT_FOUND'));

    await expect(useSuperAdminStore.getState().cancelMutation('m1', 'reason', '123456')).rejects.toThrow('MUTATION_NOT_FOUND');
    expect(useSuperAdminStore.getState().error).toBe('MUTATION_NOT_FOUND');
  });

  it('fetchAuditLogs captures error', async () => {
    vi.mocked(superAdminApi.listAuditLogs).mockRejectedValueOnce(new Error('Audit fetch failed'));

    await useSuperAdminStore.getState().fetchAuditLogs();
    expect(useSuperAdminStore.getState().error).toBe('Audit fetch failed');
  });

  it('captures fallback error message when rejection is not an object or empty', async () => {
    vi.mocked(superAdminApi.loginSuperAdmin).mockRejectedValueOnce('raw string error');
    await expect(useSuperAdminStore.getState().login('admin@test.com', 'pwd')).rejects.toBe('raw string error');
    expect(useSuperAdminStore.getState().error).toBe('Super Admin login failed');

    vi.mocked(superAdminApi.loginSuperAdmin).mockRejectedValueOnce({});
    await expect(useSuperAdminStore.getState().login('admin@test.com', 'pwd')).rejects.toEqual({});
    expect(useSuperAdminStore.getState().error).toBe('Super Admin login failed');
  });

  it('clearError and resetAuthStage manage error and progression states', () => {
    useSuperAdminStore.setState({ error: 'Some error', authStage: 'totp_challenge' });
    useSuperAdminStore.getState().clearError();
    expect(useSuperAdminStore.getState().error).toBeNull();

    useSuperAdminStore.getState().resetAuthStage('credentials');
    expect(useSuperAdminStore.getState().authStage).toBe('credentials');
  });
});
