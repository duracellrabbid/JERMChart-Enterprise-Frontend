/**
 * Enterprise Zustand store managing auth session, RBAC, charts repository, and concurrency.
 * Adheres strictly to Rule 4 (cognitive complexity < 15 per function).
 */

import { create } from 'zustand';
import type {
  AuthSessionState,
  ChartAssignmentItem,
  ChartPermission,
  ChartSummaryItem,
  EnterpriseUser,
  MagicLinkExchangeResponse,
  MagicLinkRequestResponse,
  MfaStatusResponse,
  TotpSetupResponse,
  TotpVerifyResponse,
} from '../types/enterprise';
import * as enterpriseApi from '../services/enterpriseApi';
import { useDocStore } from './useDocStore';
import { useFeatureFlagsStore } from './useFeatureFlagsStore';
import { useIngestionStore } from './useIngestionStore';
import { useKnowledgeStore } from './useKnowledgeStore';
import { useStructureStore } from '@client/store/useStructureStore';

export interface EnterpriseState {
  // State
  sessionState: AuthSessionState;
  mfaEnrolled: boolean;
  mfaStatus: MfaStatusResponse | null;
  currentUser: EnterpriseUser | null;
  users: EnterpriseUser[];
  charts: ChartSummaryItem[];
  activeChartId: string | null;
  activeTrustId: string | null;
  activeVersion: number | null;
  activePermission: ChartPermission | null;
  activeChartData: any | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  checkSession: () => Promise<void>;
  fetchMfaStatus: () => Promise<void>;
  requestMagicLink: (email: string) => Promise<MagicLinkRequestResponse>;
  exchangeMagicLink: (token: string) => Promise<MagicLinkExchangeResponse>;
  setupTotp: () => Promise<TotpSetupResponse>;
  verifyTotp: (code: string) => Promise<TotpVerifyResponse>;
  completeMfaEnrollment: () => void;
  logout: () => Promise<void>;

  fetchUsers: () => Promise<void>;
  inviteUser: (email: string, role?: 'admin' | 'user') => Promise<EnterpriseUser>;
  updateUser: (
    userId: string,
    data: { status?: 'active' | 'suspended'; role?: 'admin' | 'user' }
  ) => Promise<EnterpriseUser>;

  fetchCharts: () => Promise<void>;
  createChart: (data: any) => Promise<{ id: string; version: number }>;
  openChart: (chartId: string) => Promise<any>;
  saveActiveChart: (chartData: any) => Promise<void>;
  updateAssignments: (chartId: string, assignments: ChartAssignmentItem[]) => Promise<void>;
  deleteChart: (chartId: string) => Promise<void>;

  clearError: () => void;
  setActiveChart: (
    chartId: string | null,
    version: number | null,
    permission: ChartPermission | null
  ) => void;
  reset: () => void;
}

const initialState = {
  sessionState: 'unauthenticated' as AuthSessionState,
  mfaEnrolled: false,
  mfaStatus: null as MfaStatusResponse | null,
  currentUser: null as EnterpriseUser | null,
  users: [] as EnterpriseUser[],
  charts: [] as ChartSummaryItem[],
  activeChartId: null as string | null,
  activeTrustId: null as string | null,
  activeVersion: null as number | null,
  activePermission: null as ChartPermission | null,
  activeChartData: null as any | null,
  isLoading: false,
  error: null as string | null,
};

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const apiErr = err as { detail?: string; message?: string };
    return apiErr.detail || apiErr.message || fallback;
  }
  return fallback;
}

function buildOptimisticChartSummary(
  res: { id: string; version: number },
  data: any
): ChartSummaryItem {
  const meta = data?.metadata || data;
  const now = new Date().toISOString();
  return {
    id: res.id,
    chartTitle: meta?.chartTitle || meta?.title || 'Untitled Chart',
    clientReference: meta?.clientReference,
    effectiveDate: meta?.effectiveDate || now.split('T')[0],
    entityCount: Array.isArray(data?.entities) ? data.entities.length : 0,
    version: res.version,
    permission: 'READ_WRITE',
    created_at: now,
    updated_at: now,
    assignments: [],
  };
}

function clearStructureStore(): void {
  useStructureStore.setState({ isReadOnly: false, allowJsonBackup: true });
  useStructureStore.getState().clearCanvas();
  useStructureStore.setState({
    undoHistory: [],
    redoHistory: [],
    undoSnapshot: null,
    ocrReviewState: null,
  });
}

export const useEnterpriseStore = create<EnterpriseState>((set, get) => ({
  ...initialState,

  clearError: () => set({ error: null }),

  setActiveChart: (chartId, version, permission) =>
    set((state) => ({
      activeChartId: chartId,
      activeTrustId: chartId === null ? null : state.activeTrustId,
      activeVersion: version,
      activePermission: permission,
      activeChartData: chartId === null ? null : state.activeChartData,
    })),

  reset: () => {
    set({ ...initialState });
    useFeatureFlagsStore.getState().resetFeatureFlags();
    useDocStore.getState().reset();
    useIngestionStore.getState().reset();
    useKnowledgeStore.getState().reset();
    clearStructureStore();
  },

  checkSession: async () => {
    set({ isLoading: true, error: null });
    try {
      const user = await enterpriseApi.getMe();
      set({
        currentUser: user,
        sessionState: 'aal2_authenticated',
        isLoading: false,
      });
      void get().fetchMfaStatus();
      void useFeatureFlagsStore.getState().loadFeatureFlags();
    } catch {
      set({
        currentUser: null,
        mfaStatus: null,
        sessionState: 'unauthenticated',
        isLoading: false,
      });
      useFeatureFlagsStore.getState().resetFeatureFlags();
    }
  },

  fetchMfaStatus: async () => {
    try {
      const mfaStatus = await enterpriseApi.getMfaStatus();
      set({ mfaStatus });
    } catch {
      // Non-blocking status fetch
    }
  },

  requestMagicLink: async (email: string) => {
    set({ isLoading: true, error: null });
    try {
      const res = await enterpriseApi.requestMagicLink(email);
      set({ isLoading: false });
      return res;
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to request magic link');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  exchangeMagicLink: async (token: string) => {
    set({ isLoading: true, error: null });
    try {
      const res = await enterpriseApi.exchangeMagicLink(token);
      set({
        sessionState: 'aal1_mfa_required',
        mfaEnrolled: Boolean(res.mfa_enrolled),
        isLoading: false,
      });
      return res;
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to exchange magic link');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  setupTotp: async () => {
    set({ isLoading: true, error: null });
    try {
      const res = await enterpriseApi.setupTotp();
      set({ isLoading: false });
      return res;
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to setup TOTP');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  completeMfaEnrollment: () => {
    set({
      sessionState: 'aal2_authenticated',
      mfaEnrolled: true,
    });
    void useFeatureFlagsStore.getState().loadFeatureFlags();
  },

  verifyTotp: async (code: string) => {
    set({ isLoading: true, error: null });
    try {
      const res = await enterpriseApi.verifyTotp(code);
      const user = await enterpriseApi.getMe();
      const hasBackupCodesToReveal = Boolean(res.backup_codes && res.backup_codes.length > 0);
      set({
        sessionState: hasBackupCodesToReveal ? 'aal1_mfa_required' : 'aal2_authenticated',
        mfaEnrolled: true,
        currentUser: user,
        isLoading: false,
      });
      if (!hasBackupCodesToReveal) {
        void useFeatureFlagsStore.getState().loadFeatureFlags();
      }
      return res;
    } catch (err) {
      const message = extractErrorMessage(err, 'Invalid verification code');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      await enterpriseApi.logout();
    } finally {
      get().reset();
    }
  },

  fetchUsers: async () => {
    set({ isLoading: true, error: null });
    try {
      const res = await enterpriseApi.listUsers();
      set({ users: res.users, isLoading: false });
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to fetch users');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  inviteUser: async (email: string, role: 'admin' | 'user' = 'user') => {
    set({ isLoading: true, error: null });
    try {
      const newUser = await enterpriseApi.inviteUser(email, role);
      set((state) => ({
        users: [...state.users, newUser],
        isLoading: false,
      }));
      return newUser;
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to invite user');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  updateUser: async (userId, data) => {
    set({ isLoading: true, error: null });
    try {
      const updated = await enterpriseApi.updateUser(userId, data);
      set((state) => ({
        users: state.users.map((u) => (u.id === userId ? { ...u, ...updated } : u)),
        isLoading: false,
      }));
      return updated;
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to update user');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  fetchCharts: async () => {
    set({ isLoading: true, error: null });
    try {
      const charts = await enterpriseApi.listCharts();
      set({ charts, isLoading: false });
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to fetch charts');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  createChart: async (data: any) => {
    set({ isLoading: true, error: null });
    try {
      const res = await enterpriseApi.createChart(data);
      const newSummary = buildOptimisticChartSummary(res, data);
      set((state) => ({
        charts: [newSummary, ...state.charts.filter((c) => c.id !== res.id)],
        isLoading: false,
      }));
      return res;
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to create chart');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  openChart: async (chartId: string) => {
    set({ isLoading: true, error: null });
    try {
      const data = await enterpriseApi.getChart(chartId);
      set({
        activeChartId: data.id,
        activeTrustId: data.trust_id ?? null,
        activeVersion: data.version,
        activePermission: data.permission || 'READ_ONLY',
        activeChartData: data.chart ?? null,
        isLoading: false,
      });
      return data;
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to open chart');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  saveActiveChart: async (chartData: any) => {
    const { activeChartId, activeVersion } = get();
    if (!activeChartId || activeVersion === null) {
      throw new Error('No active chart loaded');
    }

    set({ isLoading: true, error: null });
    try {
      const res = await enterpriseApi.updateChart(activeChartId, activeVersion, chartData);
      set({
        activeVersion: res.version,
        isLoading: false,
      });
    } catch (err) {
      const isConflict =
        (err as any)?.status === 409 ||
        (err as any)?.message?.includes?.('CONFLICT') ||
        (err as any)?.detail?.includes?.('CONFLICT');
      const message = isConflict
        ? `VERSION_CONFLICT: ${extractErrorMessage(err, 'Chart was modified by another user.')}`
        : extractErrorMessage(err, 'Failed to save chart');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  updateAssignments: async (chartId: string, assignments: ChartAssignmentItem[]) => {
    set({ isLoading: true, error: null });
    try {
      await enterpriseApi.updateAssignments(chartId, assignments);
      set((state) => ({
        charts: state.charts.map((c) => (c.id === chartId ? { ...c, assignments } : c)),
        isLoading: false,
      }));
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to update assignments');
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  deleteChart: async (chartId: string) => {
    set({ isLoading: true, error: null });
    try {
      await enterpriseApi.deleteChart(chartId);
      set((state) => {
        const isActive = state.activeChartId === chartId;
        return {
          charts: state.charts.filter((c) => c.id !== chartId),
          activeChartId: isActive ? null : state.activeChartId,
          activeTrustId: isActive ? null : state.activeTrustId,
          activeVersion: isActive ? null : state.activeVersion,
          activePermission: isActive ? null : state.activePermission,
          activeChartData: isActive ? null : state.activeChartData,
          isLoading: false,
        };
      });
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to delete chart');
      set({ error: message, isLoading: false });
      throw err;
    }
  },
}));
