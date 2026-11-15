/**
 * Enterprise API client wrapper with automatic credential inclusion for HttpOnly cookies.
 * Adheres to Rule 4 (cognitive complexity < 15).
 */

import type {
  EnterpriseUser,
  ChartAssignmentItem,
  ChartSummaryItem,
  MagicLinkRequestResponse,
  MagicLinkExchangeResponse,
  TotpSetupResponse,
  TotpVerifyResponse,
  UsersListResponse,
  VerifyMutationResponse,
  EnterpriseLlmConfig,
  EnterpriseLlmConfigUpdatePayload,
  EnterpriseLlmStatus,
  EnterpriseOllamaModelItem,
  EnterpriseLlmTestPayload,
  EnterpriseLlmTestResponse,
  EnterpriseOcrAnalyzePayload,
  EnterpriseOcrAnalyzeResponse,
} from '../types/enterprise';

export class ApiError extends Error {
  status: number;
  detail?: string;

  constructor(status: number, message: string, detail?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

async function parseErrorPayload(response: Response): Promise<{ message: string; detail?: string }> {
  let detail: string | undefined;
  let message = response.statusText || `Request failed with status ${response.status}`;

  try {
    const errJson = await response.json();
    if (errJson && typeof errJson === 'object') {
      detail = errJson.detail || errJson.message;
      if (detail) {
        message = detail;
      }
    }
  } catch {
    // Non-JSON response body; fallback to statusText
  }

  return { message, detail };
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (!headers['Content-Type'] && options.body && typeof options.body === 'string') {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    const { message, detail } = await parseErrorPayload(response);
    throw new ApiError(response.status, message, detail);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json();
}

// --- Auth Endpoints ---

export async function requestMagicLink(email: string): Promise<MagicLinkRequestResponse> {
  return apiFetch<MagicLinkRequestResponse>('/api/v1/auth/magic-link/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function exchangeMagicLink(token: string): Promise<MagicLinkExchangeResponse> {
  return apiFetch<MagicLinkExchangeResponse>('/api/v1/auth/magic-link/exchange', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export async function setupTotp(): Promise<TotpSetupResponse> {
  return apiFetch<TotpSetupResponse>('/api/v1/auth/totp/setup', {
    method: 'POST',
  });
}

export async function verifyTotp(code: string): Promise<TotpVerifyResponse> {
  return apiFetch<TotpVerifyResponse>('/api/v1/auth/totp/verify', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export async function verifyEnterpriseMutation(token: string): Promise<VerifyMutationResponse> {
  return apiFetch<VerifyMutationResponse>('/api/v1/enterprise/verify-mutation', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export async function getMe(): Promise<EnterpriseUser> {
  const raw = await apiFetch<any>('/api/v1/auth/me');
  return {
    id: raw.id || raw.user_id,
    email: raw.email,
    role: raw.role,
    is_primary_admin: Boolean(raw.is_primary_admin),
    status: raw.status || 'active',
    organization_id: raw.organization_id,
    organization_name: raw.organization_name,
    email_domain: raw.email_domain,
    created_at: raw.created_at,
  };
}

export async function logout(): Promise<void> {
  await apiFetch<{ message: string }>('/api/v1/auth/logout', {
    method: 'POST',
  });
}

// --- User Management Endpoints ---

export async function listUsers(): Promise<UsersListResponse> {
  return apiFetch<UsersListResponse>('/api/v1/users');
}

export async function inviteUser(
  email: string,
  role: 'admin' | 'user' = 'user'
): Promise<EnterpriseUser> {
  return apiFetch<EnterpriseUser>('/api/v1/users', {
    method: 'POST',
    body: JSON.stringify({ email, role }),
  });
}

export async function updateUser(
  userId: string,
  data: { status?: 'active' | 'suspended'; role?: 'admin' | 'user' }
): Promise<EnterpriseUser> {
  return apiFetch<EnterpriseUser>(`/api/v1/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

// --- Chart Management Endpoints ---

export async function listCharts(): Promise<ChartSummaryItem[]> {
  const res = await apiFetch<any>('/api/v1/charts');
  if (Array.isArray(res)) {
    return res;
  }
  return res.charts || [];
}

export async function createChart(data: any): Promise<{ id: string; version: number; metadata: any }> {
  return apiFetch<{ id: string; version: number; metadata: any }>('/api/v1/charts', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function getChart(chartId: string): Promise<any> {
  return apiFetch<any>(`/api/v1/charts/${encodeURIComponent(chartId)}`);
}

export async function updateChart(
  chartId: string,
  expectedVersion: number,
  chart: any
): Promise<{ id: string; version: number; updatedAt: string }> {
  return apiFetch<{ id: string; version: number; updatedAt: string }>(
    `/api/v1/charts/${encodeURIComponent(chartId)}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        expected_version: expectedVersion,
        chart,
      }),
    }
  );
}

export async function updateAssignments(
  chartId: string,
  assignments: ChartAssignmentItem[]
): Promise<{ success: boolean; assignments_count: number }> {
  return apiFetch<{ success: boolean; assignments_count: number }>(
    `/api/v1/charts/${encodeURIComponent(chartId)}/assignments`,
    {
      method: 'PUT',
      body: JSON.stringify({ assignments }),
    }
  );
}

export async function deleteChart(chartId: string): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/api/v1/charts/${encodeURIComponent(chartId)}`, {
    method: 'DELETE',
  });
}

// --- System Endpoints ---

export interface SystemEnvironmentResponse {
  environment: string;
  label: string | null;
}

export async function getSystemEnvironment(): Promise<SystemEnvironmentResponse> {
  return apiFetch<SystemEnvironmentResponse>('/api/v1/system/environment');
}

// --- Enterprise LLM & Vision OCR Endpoints ---

export async function getLlmConfig(): Promise<EnterpriseLlmConfig> {
  return apiFetch<EnterpriseLlmConfig>('/api/v1/llm-config');
}
export const fetchOrganizationLlmConfig = getLlmConfig;

export async function updateLlmConfig(
  payload: EnterpriseLlmConfigUpdatePayload
): Promise<EnterpriseLlmConfig> {
  return apiFetch<EnterpriseLlmConfig>('/api/v1/llm-config', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}
export const updateOrganizationLlmConfig = updateLlmConfig;

export async function fetchEnterpriseOllamaModels(
  url?: string
): Promise<EnterpriseOllamaModelItem[]> {
  const res = await apiFetch<{ models: EnterpriseOllamaModelItem[] }>(
    '/api/v1/llm-config/ollama/models',
    {
      method: 'POST',
      body: JSON.stringify({ url }),
    }
  );
  return res.models || [];
}
export const fetchOllamaModels = fetchEnterpriseOllamaModels;

export async function testEnterpriseLlmConnection(
  payload: EnterpriseLlmTestPayload
): Promise<EnterpriseLlmTestResponse> {
  return apiFetch<EnterpriseLlmTestResponse>('/api/v1/llm-config/test', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
export const testLlmConnection = testEnterpriseLlmConnection;

export async function getLlmConfigStatus(): Promise<EnterpriseLlmStatus> {
  return apiFetch<EnterpriseLlmStatus>('/api/v1/llm-config/status');
}
export const fetchEnterpriseOcrStatus = getLlmConfigStatus;

export async function analyzeOcrImage(
  payload: EnterpriseOcrAnalyzePayload,
  signal?: AbortSignal
): Promise<EnterpriseOcrAnalyzeResponse> {
  return apiFetch<EnterpriseOcrAnalyzeResponse>('/api/v1/ocr/analyze', {
    method: 'POST',
    body: JSON.stringify(payload),
    signal,
  });
}
export const analyzeEnterpriseOcr = analyzeOcrImage;

