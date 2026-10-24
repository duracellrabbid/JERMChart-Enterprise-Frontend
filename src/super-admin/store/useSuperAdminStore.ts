/**
 * Platform Super Administrator Zustand store.
 * Strictly adheres to Rule 4 (cognitive complexity < 15 per function).
 */

import { create } from 'zustand';
import type {
  AuditLogSummary,
  EnterpriseSummaryItem,
  OnboardEnterprisePayload,
  SuperAdminProfile,
} from '../types/superAdmin';
import * as superAdminApi from '../services/superAdminApi';

export type SuperAdminAuthStage = 'credentials' | 'email_pending' | 'totp_challenge' | 'authenticated';

export interface SuperAdminState {
  authStage: SuperAdminAuthStage;
  totpPendingToken: string | null;
  devEmailToken: string | null;
  adminProfile: SuperAdminProfile | null;
  enterprises: EnterpriseSummaryItem[];
  auditLogs: AuditLogSummary[];
  isLoading: boolean;
  error: string | null;

  login: (email: string, password: string) => Promise<void>;
  verifyEmail: (token: string) => Promise<void>;
  verifyTotp: (code: string) => Promise<void>;
  checkSession: () => Promise<void>;
  logout: () => Promise<void>;

  fetchEnterprises: () => Promise<void>;
  onboardEnterprise: (payload: OnboardEnterprisePayload, totpCode: string) => Promise<void>;
  cancelMutation: (mutationId: string, reason: string, totpCode: string) => Promise<void>;
  fetchAuditLogs: () => Promise<void>;

  clearError: () => void;
  resetAuthStage: (stage: SuperAdminAuthStage) => void;
  reset: () => void;
}

const initialState = {
  authStage: 'credentials' as SuperAdminAuthStage,
  totpPendingToken: null as string | null,
  devEmailToken: null as string | null,
  adminProfile: null as SuperAdminProfile | null,
  enterprises: [] as EnterpriseSummaryItem[],
  auditLogs: [] as AuditLogSummary[],
  isLoading: false,
  error: null as string | null,
};

function resolveErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const apiErr = err as { detail?: string; message?: string };
    return apiErr.detail || apiErr.message || fallback;
  }
  return fallback;
}

export const useSuperAdminStore = create<SuperAdminState>((set, get) => ({
  ...initialState,

  clearError: () => set({ error: null }),

  resetAuthStage: (stage) => set({ authStage: stage, error: null }),

  reset: () => set({ ...initialState }),

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const res = await superAdminApi.loginSuperAdmin(email, password);
      set({
        authStage: 'email_pending',
        devEmailToken: res.dev_email_token || null,
        isLoading: false,
      });
    } catch (err) {
      const message = resolveErrorMessage(err, 'Super Admin login failed');
      set({ error: message, isLoading: false, authStage: 'credentials' });
      throw err;
    }
  },

  verifyEmail: async (token) => {
    set({ isLoading: true, error: null });
    try {
      const res = await superAdminApi.verifyEmailToken(token);
      set({
        authStage: 'totp_challenge',
        totpPendingToken: res.totp_pending_token,
        isLoading: false,
      });
    } catch (err) {
      const message = resolveErrorMessage(err, 'Email verification failed');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  verifyTotp: async (code) => {
    const { totpPendingToken } = get();
    if (!totpPendingToken) {
      throw new Error('Missing intermediate TOTP verification token');
    }

    set({ isLoading: true, error: null });
    try {
      await superAdminApi.verifyTotpCode(code, totpPendingToken);
      const profile = await superAdminApi.getSuperAdminMe();
      set({
        authStage: 'authenticated',
        adminProfile: profile,
        totpPendingToken: null,
        devEmailToken: null,
        isLoading: false,
      });
    } catch (err) {
      const message = resolveErrorMessage(err, 'TOTP verification failed');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  checkSession: async () => {
    set({ isLoading: true, error: null });
    try {
      const profile = await superAdminApi.getSuperAdminMe();
      set({
        authStage: 'authenticated',
        adminProfile: profile,
        isLoading: false,
      });
    } catch {
      set({
        authStage: 'credentials',
        adminProfile: null,
        isLoading: false,
      });
    }
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      await superAdminApi.logoutSuperAdmin();
    } finally {
      set({ ...initialState });
    }
  },

  fetchEnterprises: async () => {
    set({ isLoading: true, error: null });
    try {
      const data = await superAdminApi.listEnterprises();
      set({ enterprises: data, isLoading: false });
    } catch (err) {
      set({ error: resolveErrorMessage(err, 'Failed to list enterprises'), isLoading: false });
    }
  },

  onboardEnterprise: async (payload, totpCode) => {
    set({ isLoading: true, error: null });
    try {
      await superAdminApi.onboardEnterprise(payload, totpCode);
      const updated = await superAdminApi.listEnterprises();
      set({ enterprises: updated, isLoading: false });
    } catch (err) {
      const message = resolveErrorMessage(err, 'Failed to onboard enterprise');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  cancelMutation: async (mutationId, reason, totpCode) => {
    set({ isLoading: true, error: null });
    try {
      await superAdminApi.cancelPendingMutation(mutationId, reason, totpCode);
      const updated = await superAdminApi.listEnterprises();
      set({ enterprises: updated, isLoading: false });
    } catch (err) {
      const message = resolveErrorMessage(err, 'Failed to cancel mutation');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  fetchAuditLogs: async () => {
    set({ isLoading: true, error: null });
    try {
      const logs = await superAdminApi.listAuditLogs();
      set({ auditLogs: logs, isLoading: false });
    } catch (err) {
      set({ error: resolveErrorMessage(err, 'Failed to fetch audit logs'), isLoading: false });
    }
  },
}));
