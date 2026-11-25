/**
 * Platform Super Administrator API client.
 * Isolated from standard tenant services.
 * Strictly adheres to Rule 4 (cognitive complexity < 15 per function).
 */

import type {
  AuditLogSummary,
  DnsChallengeInfoResponse,
  EnterpriseSummaryItem,
  OnboardEnterprisePayload,
  SuperAdminEmailVerifyResponse,
  SuperAdminLoginResponse,
  SuperAdminProfile,
  SuperAdminSessionResponse,
  SuperAdminTotpRotateStartResponse,
  EnterpriseAdminRosterItem,
} from '../types/superAdmin';

export class SuperAdminApiError extends Error {
  status: number;
  detail?: string;

  constructor(status: number, message: string, detail?: string) {
    super(message);
    this.name = 'SuperAdminApiError';
    this.status = status;
    this.detail = detail;
  }
}

async function extractErrorDetail(response: Response): Promise<{ message: string; detail?: string }> {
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
    // Non-JSON body: keep statusText fallback
  }

  return { message, detail };
}

async function superAdminFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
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
    const { message, detail } = await extractErrorDetail(response);
    throw new SuperAdminApiError(response.status, message, detail);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json();
}

// --- Auth Endpoints ---

export async function loginSuperAdmin(email: string, password: string): Promise<SuperAdminLoginResponse> {
  return superAdminFetch<SuperAdminLoginResponse>('/api/v1/super-admin/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function verifyEmailToken(token: string): Promise<SuperAdminEmailVerifyResponse> {
  return superAdminFetch<SuperAdminEmailVerifyResponse>('/api/v1/super-admin/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export async function verifyTotpCode(
  code: string,
  intermediateToken: string
): Promise<SuperAdminSessionResponse> {
  return superAdminFetch<SuperAdminSessionResponse>('/api/v1/super-admin/auth/verify-totp', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${intermediateToken}`,
    },
    body: JSON.stringify({ code }),
  });
}

export async function getSuperAdminMe(): Promise<SuperAdminProfile> {
  return superAdminFetch<SuperAdminProfile>('/api/v1/super-admin/auth/me');
}

export async function logoutSuperAdmin(): Promise<void> {
  await superAdminFetch<{ message: string }>('/api/v1/auth/logout', {
    method: 'POST',
  });
}

// --- Enterprise Lifecycle Endpoints ---

export async function listEnterprises(): Promise<EnterpriseSummaryItem[]> {
  const res = await superAdminFetch<any>('/api/v1/super-admin/enterprises');
  if (Array.isArray(res)) {
    return res;
  }
  return res.enterprises || [];
}

export async function getDnsChallengeInfo(domain: string): Promise<DnsChallengeInfoResponse> {
  return superAdminFetch<DnsChallengeInfoResponse>(
    `/api/v1/super-admin/enterprises/dns-challenge-info?domain=${encodeURIComponent(domain)}`
  );
}

export async function onboardEnterprise(
  payload: OnboardEnterprisePayload,
  totpCode: string
): Promise<{ id: string; status: string }> {
  return superAdminFetch<{ id: string; status: string }>('/api/v1/super-admin/enterprises/onboard', {
    method: 'POST',
    body: JSON.stringify({
      totp_code: totpCode,
      name: payload.name,
      operating_address: payload.operating_address,
      billing_physical_address: payload.billing_address,
      billing_email: payload.billing_email,
      main_admin_name: payload.main_admin_name,
      main_admin_email: payload.main_admin_email,
      dev_mock_dns_record: payload.dev_mock_dns_record ?? undefined,
    }),
  });
}

export async function cancelPendingMutation(
  mutationId: string,
  reason: string,
  totpCode: string
): Promise<{ message: string }> {
  return superAdminFetch<{ message: string }>(
    `/api/v1/super-admin/enterprises/mutations/${encodeURIComponent(mutationId)}/cancel`,
    {
      method: 'POST',
      body: JSON.stringify({ reason, totp_code: totpCode }),
    }
  );
}

// --- Audit Ledger Endpoints ---

export async function listAuditLogs(): Promise<AuditLogSummary[]> {
  const res = await superAdminFetch<any>('/api/v1/super-admin/enterprises/audit/ledger');
  if (Array.isArray(res)) {
    return res;
  }
  return res.logs || [];
}

// --- Super Admin Security & Tenant Admin MFA Recovery ---

export async function startSuperAdminTotpRotation(
  currentCode: string
): Promise<SuperAdminTotpRotateStartResponse> {
  return superAdminFetch<SuperAdminTotpRotateStartResponse>('/api/v1/super-admin/auth/totp/rotate/start', {
    method: 'POST',
    body: JSON.stringify({ current_code: currentCode }),
  });
}

export async function confirmSuperAdminTotpRotation(
  newCode: string
): Promise<{ success: boolean; message: string }> {
  return superAdminFetch<{ success: boolean; message: string }>('/api/v1/super-admin/auth/totp/rotate/confirm', {
    method: 'POST',
    body: JSON.stringify({ new_code: newCode }),
  });
}

export async function listEnterpriseAdmins(
  enterpriseId: string
): Promise<{ users: EnterpriseAdminRosterItem[]; admin_count: number; masked_users_count: number }> {
  return superAdminFetch<{ users: EnterpriseAdminRosterItem[]; admin_count: number; masked_users_count: number }>(
    `/api/v1/super-admin/enterprises/${encodeURIComponent(enterpriseId)}/users`
  );
}

export async function resetTenantAdminMfa(
  enterpriseId: string,
  userId: string,
  totpCode: string,
  reason: string
): Promise<{ success: boolean; enterprise_id: string; user_id: string; message: string }> {
  return superAdminFetch<{ success: boolean; enterprise_id: string; user_id: string; message: string }>(
    `/api/v1/super-admin/enterprises/${encodeURIComponent(enterpriseId)}/admins/${encodeURIComponent(userId)}/mfa-reset`,
    {
      method: 'POST',
      body: JSON.stringify({ totp_code: totpCode, reason }),
    }
  );
}
