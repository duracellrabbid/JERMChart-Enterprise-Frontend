import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { FeatureGate } from '../FeatureGate';
import { useFeatureFlagsStore } from '../../../store/useFeatureFlagsStore';
import { useEnterpriseStore } from '../../../store/useEnterpriseStore';
import * as enterpriseApi from '../../../services/enterpriseApi';
import type { EnterpriseUser } from '../../../types/enterprise';

vi.mock('../../../services/enterpriseApi');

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

describe('FeatureGate & useFeatureFlagsStore', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
    useFeatureFlagsStore.getState().resetFeatureFlags();
    useEnterpriseStore.getState().reset();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('hides children when feature flag is disabled', () => {
    useFeatureFlagsStore.setState({
      flags: { docstore: false, rag_ingestion: false, rag_search: false, kb_chat: false },
      loaded: true,
    });
    render(
      <FeatureGate feature="docstore">
        <span>Secret Vault</span>
      </FeatureGate>
    );
    expect(screen.queryByText('Secret Vault')).toBeNull();
  });

  it('renders children when feature flag is enabled', () => {
    act(() => {
      useFeatureFlagsStore.setState({
        flags: { docstore: true, rag_ingestion: false, rag_search: false, kb_chat: false },
        loaded: true,
      });
    });
    render(
      <FeatureGate feature="docstore">
        <span>Secret Vault</span>
      </FeatureGate>
    );
    expect(screen.getByText('Secret Vault')).toBeInTheDocument();
  });

  it('renders fallback when feature flag is disabled and hides fallback when enabled', () => {
    useFeatureFlagsStore.setState({
      flags: { docstore: false, rag_ingestion: false, rag_search: false, kb_chat: false },
      loaded: true,
    });
    const { rerender } = render(
      <FeatureGate feature="docstore" fallback={<span>Disabled Notice</span>}>
        <span>Secret Vault</span>
      </FeatureGate>
    );
    expect(screen.queryByText('Secret Vault')).toBeNull();
    expect(screen.getByText('Disabled Notice')).toBeInTheDocument();

    act(() => {
      useFeatureFlagsStore.setState({
        flags: { docstore: true, rag_ingestion: false, rag_search: false, kb_chat: false },
        loaded: true,
      });
    });
    rerender(
      <FeatureGate feature="docstore" fallback={<span>Disabled Notice</span>}>
        <span>Secret Vault</span>
      </FeatureGate>
    );
    expect(screen.getByText('Secret Vault')).toBeInTheDocument();
    expect(screen.queryByText('Disabled Notice')).toBeNull();
  });

  it('loadFeatureFlags fetches /api/v1/features with credentials and updates flags on wrapped response', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        flags: {
          docstore: true,
          rag_ingestion: true,
          rag_search: false,
          kb_chat: true,
        },
      }),
    } as Response);

    await useFeatureFlagsStore.getState().loadFeatureFlags();

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/v1/features',
      expect.objectContaining({
        method: 'GET',
        credentials: 'include',
      })
    );
    const state = useFeatureFlagsStore.getState();
    expect(state.loaded).toBe(true);
    expect(state.flags).toEqual({
      docstore: true,
      rag_ingestion: true,
      rag_search: false,
      kb_chat: true,
    });
  });

  it('loadFeatureFlags supports flat flag map response from backend router', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        docstore: true,
        rag_ingestion: false,
        rag_search: true,
        kb_chat: false,
      }),
    } as Response);

    await useFeatureFlagsStore.getState().loadFeatureFlags();

    const state = useFeatureFlagsStore.getState();
    expect(state.loaded).toBe(true);
    expect(state.flags).toEqual({
      docstore: true,
      rag_ingestion: false,
      rag_search: true,
      kb_chat: false,
    });
  });

  it('loadFeatureFlags falls back to all false when endpoint returns non-ok response', async () => {
    useFeatureFlagsStore.setState({
      flags: { docstore: true, rag_ingestion: true, rag_search: true, kb_chat: true },
      loaded: false,
    });
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 500,
    } as Response);

    await expect(useFeatureFlagsStore.getState().loadFeatureFlags()).resolves.toBeUndefined();

    const state = useFeatureFlagsStore.getState();
    expect(state.loaded).toBe(true);
    expect(state.flags).toEqual({
      docstore: false,
      rag_ingestion: false,
      rag_search: false,
      kb_chat: false,
    });
  });

  it('loadFeatureFlags falls back to all false when fetch throws network error or returns null payload', async () => {
    vi.mocked(global.fetch).mockRejectedValueOnce(new Error('Network down'));

    await expect(useFeatureFlagsStore.getState().loadFeatureFlags()).resolves.toBeUndefined();
    expect(useFeatureFlagsStore.getState().loaded).toBe(true);
    expect(useFeatureFlagsStore.getState().flags).toEqual({
      docstore: false,
      rag_ingestion: false,
      rag_search: false,
      kb_chat: false,
    });

    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => null,
    } as Response);

    await useFeatureFlagsStore.getState().loadFeatureFlags();
    expect(useFeatureFlagsStore.getState().loaded).toBe(true);
    expect(useFeatureFlagsStore.getState().flags).toEqual({
      docstore: false,
      rag_ingestion: false,
      rag_search: false,
      kb_chat: false,
    });
  });

  it('resetFeatureFlags resets flags to false and loaded to false', () => {
    useFeatureFlagsStore.setState({
      flags: { docstore: true, rag_ingestion: true, rag_search: true, kb_chat: true },
      loaded: true,
    });

    useFeatureFlagsStore.getState().resetFeatureFlags();

    const state = useFeatureFlagsStore.getState();
    expect(state.loaded).toBe(false);
    expect(state.flags).toEqual({
      docstore: false,
      rag_ingestion: false,
      rag_search: false,
      kb_chat: false,
    });
  });

  it('useEnterpriseStore loads feature flags on AAL2 session bootstrap and resets on logout', async () => {
    vi.mocked(enterpriseApi.getMe).mockResolvedValueOnce(mockUser);
    vi.mocked(enterpriseApi.getMfaStatus).mockResolvedValueOnce({
      mfa_enrolled: true,
      backup_codes_remaining: 5,
    });
    vi.mocked(enterpriseApi.logout).mockResolvedValueOnce();
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        flags: { docstore: true, rag_ingestion: false, rag_search: false, kb_chat: false },
      }),
    } as Response);

    await useEnterpriseStore.getState().checkSession();
    // Wait a microtask for non-blocking loadFeatureFlags() triggered by checkSession
    await vi.waitFor(() => {
      expect(useFeatureFlagsStore.getState().loaded).toBe(true);
    });
    expect(useFeatureFlagsStore.getState().flags.docstore).toBe(true);

    await useEnterpriseStore.getState().logout();
    expect(useFeatureFlagsStore.getState().loaded).toBe(false);
    expect(useFeatureFlagsStore.getState().flags.docstore).toBe(false);
  });

  it('useEnterpriseStore loads feature flags on verifyTotp and completeMfaEnrollment, and resets on checkSession failure', async () => {
    vi.mocked(enterpriseApi.verifyTotp).mockResolvedValueOnce({});
    vi.mocked(enterpriseApi.getMe).mockResolvedValueOnce(mockUser);
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        flags: { docstore: false, rag_ingestion: true, rag_search: false, kb_chat: false },
      }),
    } as Response);

    await useEnterpriseStore.getState().verifyTotp('123456');
    await vi.waitFor(() => {
      expect(useFeatureFlagsStore.getState().loaded).toBe(true);
    });
    expect(useFeatureFlagsStore.getState().flags.rag_ingestion).toBe(true);

    // Backup-code enrollment keeps aal1_mfa_required until completeMfaEnrollment
    useFeatureFlagsStore.getState().resetFeatureFlags();
    vi.mocked(enterpriseApi.verifyTotp).mockResolvedValueOnce({ backup_codes: ['abc-123'] });
    vi.mocked(enterpriseApi.getMe).mockResolvedValueOnce(mockUser);
    await useEnterpriseStore.getState().verifyTotp('654321');
    expect(useFeatureFlagsStore.getState().loaded).toBe(false);

    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        flags: { docstore: false, rag_ingestion: false, rag_search: true, kb_chat: false },
      }),
    } as Response);
    useEnterpriseStore.getState().completeMfaEnrollment();
    await vi.waitFor(() => {
      expect(useFeatureFlagsStore.getState().loaded).toBe(true);
    });
    expect(useFeatureFlagsStore.getState().flags.rag_search).toBe(true);

    // Failed checkSession resets flags
    vi.mocked(enterpriseApi.getMe).mockRejectedValueOnce(new Error('Unauthorized'));
    await useEnterpriseStore.getState().checkSession();
    expect(useFeatureFlagsStore.getState().loaded).toBe(false);
    expect(useFeatureFlagsStore.getState().flags.rag_search).toBe(false);
  });
});
