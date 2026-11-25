import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as superAdminApi from '../../super-admin/services/superAdminApi';

describe('superAdminApi client service', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('loginSuperAdmin sends credentials to /api/v1/super-admin/auth/login', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        status: 'EMAIL_VERIFICATION_REQUIRED',
        message: 'Link dispatched',
        dev_email_token: 'dev-token-123',
      }),
    });

    const res = await superAdminApi.loginSuperAdmin('admin@jermchart.local', 'DevSuperAdminPassword123!');
    expect(res.status).toBe('EMAIL_VERIFICATION_REQUIRED');
    expect(res.dev_email_token).toBe('dev-token-123');
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/super-admin/auth/login', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ email: 'admin@jermchart.local', password: 'DevSuperAdminPassword123!' }),
    }));
  });

  it('verifyEmailToken posts token to /api/v1/super-admin/auth/verify-email', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        status: 'TOTP_VERIFICATION_REQUIRED',
        totp_pending_token: 'totp-token-456',
        message: 'Email verified',
      }),
    });

    const res = await superAdminApi.verifyEmailToken('dev-token-123');
    expect(res.status).toBe('TOTP_VERIFICATION_REQUIRED');
    expect(res.totp_pending_token).toBe('totp-token-456');
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/super-admin/auth/verify-email', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ token: 'dev-token-123' }),
    }));
  });

  it('verifyTotpCode posts code with Bearer authorization header', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        access_token: 'jwt-session-token',
        token_type: 'bearer',
        role: 'super_admin',
        aal: 'aal3',
        message: 'Authenticated',
      }),
    });

    const res = await superAdminApi.verifyTotpCode('123456', 'totp-token-456');
    expect(res.role).toBe('super_admin');
    expect(res.aal).toBe('aal3');
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/super-admin/auth/verify-totp', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({
        Authorization: 'Bearer totp-token-456',
      }),
      body: JSON.stringify({ code: '123456' }),
    }));
  });

  it('getSuperAdminMe returns super admin profile', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: 'admin-uuid-1',
        email: 'admin@jermchart.local',
        role: 'super_admin',
        is_active: true,
      }),
    });

    const res = await superAdminApi.getSuperAdminMe();
    expect(res.id).toBe('admin-uuid-1');
    expect(res.role).toBe('super_admin');
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/super-admin/auth/me', expect.objectContaining({
      credentials: 'include',
    }));
  });

  it('logoutSuperAdmin calls /api/v1/auth/logout', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ message: 'Logged out' }),
    });

    await superAdminApi.logoutSuperAdmin();
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/auth/logout', expect.objectContaining({
      method: 'POST',
    }));
  });

  it('listEnterprises retrieves enterprise tenants', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [
        {
          id: 'ent-1',
          name: 'Acme Fiduciary Corp',
          domain: 'acmefiduciary.com',
          status: 'ACTIVE',
          created_at: '2026-10-24T00:00:00Z',
        },
      ],
    });

    const res = await superAdminApi.listEnterprises();
    expect(res).toHaveLength(1);
    expect(res[0].name).toBe('Acme Fiduciary Corp');
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/super-admin/enterprises', expect.any(Object));
  });

  it('onboardEnterprise posts to /api/v1/super-admin/enterprises/onboard with totp_code', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        id: 'ent-new',
        status: 'PENDING_VERIFICATION',
      }),
    });

    const payload = {
      name: 'Alpha Trust',
      domain: 'alphatrust.com',
      operating_address: '100 Wall St, New York, NY',
      billing_address: '100 Wall St, New York, NY',
      billing_email: 'billing@alphatrust.com',
      main_admin_name: 'John Alpha',
      main_admin_email: 'admin@alphatrust.com',
    };

    const res = await superAdminApi.onboardEnterprise(payload, '123456');
    expect(res.status).toBe('PENDING_VERIFICATION');
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/super-admin/enterprises/onboard', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        totp_code: '123456',
        name: 'Alpha Trust',
        operating_address: '100 Wall St, New York, NY',
        billing_physical_address: '100 Wall St, New York, NY',
        billing_email: 'billing@alphatrust.com',
        main_admin_name: 'John Alpha',
        main_admin_email: 'admin@alphatrust.com',
      }),
    }));
  });

  it('getDnsChallengeInfo queries /dns-challenge-info with encoded domain', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        domain: 'acmeglobal.com',
        record_type: 'TXT',
        host: '_jermchart-challenge.acmeglobal.com',
        value: 'jermchart-verification=token123',
        prefix: 'jermchart',
      }),
    });

    const res = await superAdminApi.getDnsChallengeInfo('acmeglobal.com');
    expect(res.host).toBe('_jermchart-challenge.acmeglobal.com');
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/v1/super-admin/enterprises/dns-challenge-info?domain=acmeglobal.com',
      expect.any(Object)
    );
  });

  it('onboardEnterprise passes dev_mock_dns_record when provided', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        id: 'ent-new',
        status: 'PENDING_VERIFICATION',
      }),
    });

    const payload = {
      name: 'Alpha Trust',
      domain: 'alphatrust.com',
      operating_address: '100 Wall St, New York, NY',
      billing_address: '100 Wall St, New York, NY',
      billing_email: 'billing@alphatrust.com',
      main_admin_name: 'John Alpha',
      main_admin_email: 'admin@alphatrust.com',
      dev_mock_dns_record: 'jermchart-verification=token123',
    };

    await superAdminApi.onboardEnterprise(payload, '123456');
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/super-admin/enterprises/onboard', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        totp_code: '123456',
        name: 'Alpha Trust',
        operating_address: '100 Wall St, New York, NY',
        billing_physical_address: '100 Wall St, New York, NY',
        billing_email: 'billing@alphatrust.com',
        main_admin_name: 'John Alpha',
        main_admin_email: 'admin@alphatrust.com',
        dev_mock_dns_record: 'jermchart-verification=token123',
      }),
    }));
  });

  it('cancelPendingMutation calls cancel endpoint with reason and totp', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ message: 'Mutation cancelled' }),
    });

    const res = await superAdminApi.cancelPendingMutation('mut-123', 'Typo in name', '654321');
    expect(res.message).toBe('Mutation cancelled');
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/super-admin/enterprises/mutations/mut-123/cancel', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ reason: 'Typo in name', totp_code: '654321' }),
    }));
  });

  it('listEnterprises retrieves enterprise tenants when returned as object with enterprises array', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        enterprises: [
          {
            id: 'ent-2',
            name: 'Beta Fiduciary Corp',
            domain: 'betafiduciary.com',
            status: 'ACTIVE',
            created_at: '2026-10-24T00:00:00Z',
          },
        ],
      }),
    });

    const res = await superAdminApi.listEnterprises();
    expect(res).toHaveLength(1);
    expect(res[0].name).toBe('Beta Fiduciary Corp');
  });

  it('listEnterprises returns empty array when enterprises property is missing', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
    });

    const res = await superAdminApi.listEnterprises();
    expect(res).toEqual([]);
  });

  it('listAuditLogs handles array response directly', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [
        {
          id: 'log-direct',
          actor_id: 'admin-1',
          action_type: 'SUPER_ADMIN_LOGIN',
          current_record_hash: 'hash-direct',
          previous_record_hash: 'GENESIS',
          created_at: '2026-10-24T00:00:00Z',
        },
      ],
    });

    const res = await superAdminApi.listAuditLogs();
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe('log-direct');
  });

  it('listAuditLogs falls back to empty array when logs key is absent', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
    });

    const res = await superAdminApi.listAuditLogs();
    expect(res).toEqual([]);
  });

  it('handles error payloads with message instead of detail', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
      json: async () => ({ message: 'Direct error message' }),
    });

    await expect(superAdminApi.loginSuperAdmin('admin@test.com', 'wrong')).rejects.toThrow('Direct error message');
  });

  it('throws SuperAdminApiError on HTTP error status with detailed message', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      json: async () => ({ detail: 'INVALID_CREDENTIALS' }),
    });

    await expect(superAdminApi.loginSuperAdmin('admin@test.com', 'wrong')).rejects.toThrow('INVALID_CREDENTIALS');
  });

  it('handles empty json error object falling back to status code message', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      statusText: '',
      json: async () => ({}),
    });

    await expect(superAdminApi.loginSuperAdmin('admin@test.com', 'pass')).rejects.toThrow('Request failed with status 403');
  });

  it('handles json returning a primitive string', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
      json: async () => 'primitive string error',
    });

    await expect(superAdminApi.loginSuperAdmin('admin@test.com', 'pass')).rejects.toThrow('Bad Request');
  });

  it('handles non-JSON error payloads gracefully', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: async () => {
        throw new Error('HTML response');
      },
    });

    await expect(superAdminApi.loginSuperAdmin('admin@test.com', 'pass')).rejects.toThrow('Internal Server Error');
  });

  it('handles 204 No Content gracefully', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      statusText: 'No Content',
      json: async () => null,
    });

    await expect(superAdminApi.logoutSuperAdmin()).resolves.toBeUndefined();
  });

  it('calls Super Admin TOTP rotation, listEnterpriseAdmins, and resetTenantAdminMfa endpoints', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ users: [], admin_count: 0, masked_users_count: 0, success: true }),
    });

    await superAdminApi.startSuperAdminTotpRotation('123456');
    await superAdminApi.confirmSuperAdminTotpRotation('654321');
    await superAdminApi.listEnterpriseAdmins('ent-1');
    await superAdminApi.resetTenantAdminMfa('ent-1', 'u-1', '123456', 'Verified phone call');

    expect(global.fetch).toHaveBeenCalledWith('/api/v1/super-admin/auth/totp/rotate/start', expect.any(Object));
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/super-admin/auth/totp/rotate/confirm', expect.any(Object));
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/super-admin/enterprises/ent-1/users', expect.any(Object));
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/v1/super-admin/enterprises/ent-1/admins/u-1/mfa-reset',
      expect.any(Object)
    );
  });
});
