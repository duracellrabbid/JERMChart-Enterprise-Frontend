import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as enterpriseApi from '../../services/enterpriseApi';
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

  describe('Enterprise LLM & OCR API endpoints', () => {
    it('getLlmConfig fetches /api/v1/llm-config', async () => {
      const mockConfig = {
        organization_id: 'org_1',
        default_provider: 'gemini',
        gemini_enabled: true,
        gemini_model: 'gemini-3.8-flash',
        gemini_api_key_configured: true,
        gemini_api_key_masked: '••••••••1234',
        ollama_enabled: false,
      };
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockConfig,
      } as any);

      const res = await enterpriseApi.getLlmConfig();
      expect(res).toEqual(mockConfig);
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/llm-config', expect.objectContaining({
        credentials: 'include',
      }));
    });

    it('updateLlmConfig sends PUT to /api/v1/llm-config', async () => {
      const payload = {
        default_provider: 'ollama' as const,
        ollama_enabled: true,
        ollama_url: 'https://ollama.corp.internal:11434',
        ollama_model: 'llama3.2-vision',
      };
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...payload, organization_id: 'org_1', gemini_enabled: false, gemini_model: 'gemini-3.8-flash', gemini_api_key_configured: false }),
      } as any);

      const res = await enterpriseApi.updateLlmConfig(payload);
      expect(res.default_provider).toBe('ollama');
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/llm-config', expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify(payload),
      }));
    });

    it('fetchEnterpriseOllamaModels posts to /api/v1/llm-config/ollama/models', async () => {
      const mockModels = [
        { name: 'llama3.2-vision:latest', is_vision_capable: true, size: 7000000000 },
      ];
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ models: mockModels }),
      } as any);

      const res = await enterpriseApi.fetchEnterpriseOllamaModels('https://ollama.corp.internal:11434');
      expect(res).toEqual(mockModels);
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/llm-config/ollama/models', expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ url: 'https://ollama.corp.internal:11434' }),
      }));
    });

    it('fetchEnterpriseOllamaModels returns empty array if response models missing', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      } as any);

      const res = await enterpriseApi.fetchEnterpriseOllamaModels();
      expect(res).toEqual([]);
    });

    it('testEnterpriseLlmConnection posts to /api/v1/llm-config/test', async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, message: 'Gemini connection verified' }),
      } as any);

      const res = await enterpriseApi.testEnterpriseLlmConnection({
        provider: 'gemini',
        gemini_api_key: 'test_key',
        gemini_model: 'gemini-3.8-flash',
      });
      expect(res.success).toBe(true);
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/llm-config/test', expect.objectContaining({
        method: 'POST',
      }));
    });

    it('getLlmConfigStatus fetches /api/v1/llm-config/status', async () => {
      const mockStatus = {
        gemini_configured: true,
        ollama_configured: false,
        gemini_model: 'gemini-3.8-flash',
        ollama_model: null,
        default_provider: 'gemini' as const,
      };
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockStatus,
      } as any);

      const res = await enterpriseApi.getLlmConfigStatus();
      expect(res).toEqual(mockStatus);
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/llm-config/status', expect.objectContaining({
        credentials: 'include',
      }));
    });

    it('analyzeOcrImage posts to /api/v1/ocr/analyze and forwards AbortSignal', async () => {
      const mockChart = { raw_json: { chart: { title: 'Test' }, warnings: [] } };
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockChart,
      } as any);

      const controller = new AbortController();
      const res = await enterpriseApi.analyzeOcrImage(
        {
          image_base64: 'abc123',
          mime_type: 'image/png',
          provider: 'gemini',
        },
        controller.signal
      );
      expect(res).toEqual(mockChart);
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/v1/ocr/analyze',
        expect.objectContaining({
          method: 'POST',
          signal: controller.signal,
          body: JSON.stringify({
            image_base64: 'abc123',
            mime_type: 'image/png',
            provider: 'gemini',
          }),
        })
      );
    });
  });

  describe('MFA Rotation & Account Recovery Endpoints', () => {
    it('calls MFA status, rotation, backup regeneration, recovery, and admin reset endpoints', async () => {
      vi.mocked(global.fetch).mockResolvedValue({
        ok: true,
        json: async () => ({ requests: [], backup_codes: ['A-B-C'] }),
      } as any);

      await enterpriseApi.getMfaStatus();
      await enterpriseApi.startTotpRotation('123456');
      await enterpriseApi.confirmTotpRotation('654321');
      await enterpriseApi.regenerateBackupCodes('123456');
      await enterpriseApi.requestMfaRecovery('Lost phone');
      await enterpriseApi.requestMfaRecovery();
      await enterpriseApi.getMfaRecoveryStatus();
      const q = await enterpriseApi.listMfaRecoveryRequests();
      expect(q).toEqual([]);
      await enterpriseApi.adminResetUserMfa('u1', '123456', 'Verified');
      await enterpriseApi.adminResetUserMfa('u1', '123456');
      await enterpriseApi.denyMfaRecoveryRequest('r1', 'Not verified');
      await enterpriseApi.denyMfaRecoveryRequest('r1');

      expect(global.fetch).toHaveBeenCalledWith('/api/v1/auth/mfa/status', expect.any(Object));
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/auth/totp/rotate/start', expect.any(Object));
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/auth/totp/rotate/confirm', expect.any(Object));
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/auth/totp/backup-codes/regenerate', expect.any(Object));
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/auth/mfa/recovery-request', expect.any(Object));
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/auth/mfa/recovery-request/status', expect.any(Object));
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/users/mfa-recovery-requests', expect.any(Object));
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/users/u1/mfa-reset', expect.any(Object));
      expect(global.fetch).toHaveBeenCalledWith('/api/v1/users/mfa-recovery-requests/r1/deny', expect.any(Object));
    });
  });
});
