import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  requestMagicLink,
  exchangeMagicLink,
  setupTotp,
  verifyTotp,
  getMe,
  logout,
  listUsers,
  inviteUser,
  updateUser,
  listCharts,
  createChart,
  getChart,
  updateChart,
  updateAssignments,
  deleteChart,
  getSystemEnvironment,
  verifyEnterpriseMutation,
  ApiError,
} from '../../services/enterpriseApi';

describe('enterpriseApi service', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('requestMagicLink sends POST with email', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: 'If registered, link sent', dev_magic_token: 'tok_dev' }),
    } as any);

    const res = await requestMagicLink('admin@acme.com');
    expect(res.dev_magic_token).toBe('tok_dev');
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/auth/magic-link/request', expect.objectContaining({
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@acme.com' }),
    }));
  });

  it('exchangeMagicLink sends POST with token', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ mfa_enrolled: true }),
    } as any);

    const res = await exchangeMagicLink('tok_abc');
    expect(res.mfa_enrolled).toBe(true);
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/auth/magic-link/exchange', expect.objectContaining({
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify({ token: 'tok_abc' }),
    }));
  });

  it('setupTotp calls /api/v1/auth/totp/setup', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ provisioning_uri: 'otpauth://...', secret: 'ABC' }),
    } as any);

    const res = await setupTotp();
    expect(res.secret).toBe('ABC');
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/auth/totp/setup', expect.objectContaining({
      method: 'POST',
      credentials: 'include',
    }));
  });

  it('verifyTotp calls /api/v1/auth/totp/verify', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ backup_codes: ['code1'] }),
    } as any);

    const res = await verifyTotp('123456');
    expect(res.backup_codes).toEqual(['code1']);
  });

  it('getMe calls /api/v1/auth/me and normalizes user profile', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        user_id: 'usr_1',
        email: 'user@acme.com',
        role: 'admin',
        is_primary_admin: true,
        organization_id: 'org_1',
        organization_name: 'Acme Corp',
        email_domain: 'acme.com',
      }),
    } as any);

    const user = await getMe();
    expect(user.id).toBe('usr_1');
    expect(user.email).toBe('user@acme.com');
  });

  it('logout calls /api/v1/auth/logout', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: 'Logged out' }),
    } as any);

    await logout();
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/auth/logout', expect.objectContaining({
      method: 'POST',
      credentials: 'include',
    }));
  });

  it('listUsers, inviteUser, and updateUser manage users', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ users: [{ id: 'u1', email: 'u1@acme.com' }], admin_count: 1 }),
    } as any);

    const usersRes = await listUsers();
    expect(usersRes.admin_count).toBe(1);

    // Test inviteUser with default role
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'u2', email: 'u2@acme.com', role: 'user' }),
    } as any);

    const newUser = await inviteUser('u2@acme.com');
    expect(newUser.id).toBe('u2');

    // Test updateUser
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'u2', email: 'u2@acme.com', role: 'admin' }),
    } as any);

    const updated = await updateUser('u2', { role: 'admin' });
    expect(updated.role).toBe('admin');
  });

  it('listCharts handles raw array and object with charts key and fallback', async () => {
    // raw array
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => [{ id: 'c1', chartTitle: 'Raw Array Chart' }],
    } as any);
    const charts1 = await listCharts();
    expect(charts1).toHaveLength(1);

    // object with charts
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ charts: [{ id: 'c2', chartTitle: 'Object Chart' }] }),
    } as any);
    const charts2 = await listCharts();
    expect(charts2).toHaveLength(1);

    // object without charts key
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({}),
    } as any);
    const charts3 = await listCharts();
    expect(charts3).toEqual([]);
  });

  it('createChart, getChart, updateChart, updateAssignments, deleteChart manage charts', async () => {
    // createChart
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'c2', version: 1, metadata: {} }),
    } as any);
    const created = await createChart({ chartTitle: 'Trust 2' });
    expect(created.id).toBe('c2');

    // getChart
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'c1', chart: { entities: [] }, version: 1 }),
    } as any);
    const chart = await getChart('c1');
    expect(chart.id).toBe('c1');

    // updateChart
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'c1', version: 2, updatedAt: '2026-10-22' }),
    } as any);
    const updatedChart = await updateChart('c1', 1, { entities: [] });
    expect(updatedChart.version).toBe(2);

    // updateAssignments
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, assignments_count: 1 }),
    } as any);
    const assignRes = await updateAssignments('c1', [{ user_id: 'u1', permission: 'READ_WRITE' }]);
    expect(assignRes.success).toBe(true);

    // deleteChart
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true }),
    } as any);
    const delRes = await deleteChart('c1');
    expect(delRes.success).toBe(true);

    // getSystemEnvironment
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ environment: 'local_dev', label: 'Local Testing' }),
    } as any);
    const sysEnv = await getSystemEnvironment();
    expect(sysEnv.environment).toBe('local_dev');
    expect(sysEnv.label).toBe('Local Testing');
  });

  it('verifyEnterpriseMutation calls /api/v1/enterprise/verify-mutation with token and returns response', async () => {
    const mockResponse = {
      status: 'success',
      enterprise_id: 'ent_123',
      organization_id: 'org_123',
      main_admin_id: 'usr_admin',
      message: 'Enterprise onboarding confirmed successfully',
    };

    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse,
    } as any);

    const res = await verifyEnterpriseMutation('token_abc_123');
    expect(res).toEqual(mockResponse);
    expect(global.fetch).toHaveBeenCalledWith('/api/v1/enterprise/verify-mutation', expect.objectContaining({
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'token_abc_123' }),
    }));
  });

  it('handles 204 No Content response properly', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      status: 204,
    } as any);

    const res = await deleteChart('c_deleted');
    expect(res).toEqual({});
  });

  it('throws ApiError with status and message when fetch fails with detail', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({ detail: 'VERSION_CONFLICT' }),
    } as any);

    await expect(updateChart('c1', 1, {})).rejects.toThrow(ApiError);
  });

  it('throws ApiError with message when error body has message only', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({ message: 'Bad request payload' }),
    } as any);

    try {
      await getMe();
      expect.fail('Should fail');
    } catch (err: any) {
      expect(err.message).toBe('Bad request payload');
      expect(err.status).toBe(400);
    }
  });

  it('handles non-json error responses gracefully with fallback statusText', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error('Not JSON');
      },
      statusText: 'Internal Server Error',
    } as any);

    try {
      await getMe();
      expect.fail('Should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.status).toBe(500);
      expect(apiErr.message).toBe('Internal Server Error');
    }
  });

  it('handles non-json error with empty statusText fallback', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 502,
      json: async () => {
        throw new Error('Not JSON');
      },
      statusText: '',
    } as any);

    try {
      await getMe();
      expect.fail('Should have thrown');
    } catch (err: any) {
      expect(err.message).toBe('Request failed with status 502');
      expect(err.status).toBe(502);
    }
  });

  it('handles json error response with non-object or without detail/message', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => 'string response',
      statusText: 'Bad Request',
    } as any);

    try {
      await getMe();
      expect.fail('Should fail');
    } catch (err: any) {
      expect(err.message).toBe('Bad Request');
    }

    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({ otherKey: 'no message' }),
      statusText: 'Bad Request',
    } as any);

    try {
      await getMe();
      expect.fail('Should fail');
    } catch (err: any) {
      expect(err.message).toBe('Bad Request');
    }
  });

  it('verifyEnterpriseMutation posts token to /api/v1/enterprise/verify-mutation', async () => {
    const mockResponse = {
      status: 'COMMITTED',
      enterprise_id: 'ent_123',
      organization_id: 'org_123',
      main_admin_id: 'usr_123',
      message: 'Enterprise onboarding verified and committed.',
    };
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    } as any);

    const res = await verifyEnterpriseMutation('valid_onboard_token');

    expect(global.fetch).toHaveBeenCalledWith('/api/v1/enterprise/verify-mutation', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ token: 'valid_onboard_token' }),
    });
    expect(res).toEqual(mockResponse);
  });
});
