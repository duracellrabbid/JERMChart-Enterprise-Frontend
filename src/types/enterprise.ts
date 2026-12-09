/**
 * Enterprise domain and authentication types.
 */

export interface EnterpriseUser {
  id: string;
  email: string;
  role: 'admin' | 'user';
  is_primary_admin: boolean;
  status: string;
  organization_id: string;
  organization_name: string;
  email_domain: string;
  created_at?: string;
}

export type ChartPermission = 'READ_WRITE' | 'READ_ONLY';

export interface ChartAssignmentItem {
  user_id: string;
  email?: string;
  permission: ChartPermission;
  assigned_at?: string;
}

export interface ChartSummaryItem {
  id: string;
  trust_id?: string | null;
  chartTitle: string;
  clientReference?: string;
  effectiveDate: string;
  entityCount: number;
  version: number;
  permission: ChartPermission;
  created_at: string;
  updated_at: string;
  assignments?: ChartAssignmentItem[];
}

export type AuthSessionState = 'unauthenticated' | 'aal1_mfa_required' | 'aal2_authenticated';

export interface MagicLinkRequestResponse {
  message: string;
  dev_magic_token?: string;
}

export interface MagicLinkExchangeResponse {
  mfa_enrolled: boolean;
}

export interface TotpSetupResponse {
  provisioning_uri: string;
  secret: string;
  qr_code_svg?: string;
}

export interface TotpVerifyResponse {
  backup_codes?: string[];
  success?: boolean;
}

export interface MfaStatusResponse {
  mfa_enrolled: boolean;
  backup_codes_remaining: number;
  backup_codes_total: number;
  authenticated_via_backup_code: boolean;
  has_pending_rotation: boolean;
}

export interface TotpRotateStartResponse {
  provisioning_uri: string;
  secret: string;
  qr_code_svg: string;
  expires_at: string;
}

export interface BackupCodesResponse {
  backup_codes: string[];
}

export interface MfaRecoveryRequestItem {
  request_id: string;
  status: string;
  escalated_to_super_admin: boolean;
  reason: string | null;
  requested_at: string;
  expires_at: string;
}

export interface MfaRecoveryStatusResponse {
  pending_request: MfaRecoveryRequestItem | null;
}

export interface AdminMfaRecoveryQueueItem {
  id: string;
  user_id: string;
  user_email: string;
  user_role: 'admin' | 'user';
  escalated_to_super_admin: boolean;
  reason: string | null;
  requested_at: string;
  expires_at: string;
}

export interface UsersListResponse {
  users: EnterpriseUser[];
  admin_count: number;
}

export interface VerifyMutationResponse {
  status: string;
  enterprise_id: string;
  organization_id?: string;
  main_admin_id?: string;
  message: string;
}

// --- Enterprise LLM & OCR Types ---

export type EnterpriseLlmProvider = 'gemini' | 'ollama';

export interface EnterpriseLlmConfig {
  id?: string;
  organization_id: string;
  default_provider: EnterpriseLlmProvider;
  gemini_enabled: boolean;
  gemini_model: string;
  gemini_api_key_configured: boolean;
  gemini_api_key_masked?: string | null;
  ollama_enabled: boolean;
  ollama_url?: string | null;
  ollama_model?: string | null;
  updated_at?: string;
}

export type OrganizationLlmConfigResponse = EnterpriseLlmConfig;

export interface EnterpriseLlmConfigUpdatePayload {
  default_provider?: EnterpriseLlmProvider;
  gemini_enabled?: boolean;
  gemini_model?: string;
  gemini_api_key?: string;
  clear_gemini_api_key?: boolean;
  ollama_enabled?: boolean;
  ollama_url?: string;
  ollama_model?: string;
}

export type OrganizationLlmConfigPayload = EnterpriseLlmConfigUpdatePayload;

export interface EnterpriseLlmStatus {
  gemini_configured: boolean;
  ollama_configured: boolean;
  gemini_model?: string | null;
  ollama_model?: string | null;
  ollama_embedding_model?: string | null;
  allow_gemini_vision_fallback?: boolean;
  default_provider: EnterpriseLlmProvider;
}

export type EnterpriseOcrStatusResponse = EnterpriseLlmStatus;

export interface EnterpriseOllamaModelItem {
  name: string;
  is_vision_capable: boolean;
  size: number;
  parameter_size?: string | null;
}

export type OllamaModelOption = EnterpriseOllamaModelItem;

export interface EnterpriseLlmTestPayload {
  provider: EnterpriseLlmProvider;
  gemini_api_key?: string;
  gemini_model?: string;
  ollama_url?: string;
  ollama_model?: string;
}

export interface EnterpriseLlmTestResponse {
  success: boolean;
  message: string;
}

export interface EnterpriseOcrAnalyzePayload {
  image_base64: string;
  mime_type?: string;
  provider?: EnterpriseLlmProvider;
}

export interface EnterpriseOcrAnalyzeResponse {
  raw_json: Record<string, unknown>;
}

