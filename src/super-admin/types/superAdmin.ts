/**
 * Domain types for Platform Super Administrator operations.
 * Strictly isolated from standard tenant models.
 */

export interface SuperAdminLoginPayload {
  email: string;
  password: string;
}

export interface SuperAdminLoginResponse {
  status: string;
  message: string;
  dev_email_token?: string;
}

export interface SuperAdminEmailVerifyResponse {
  status: string;
  totp_pending_token: string;
  message: string;
}

export interface SuperAdminSessionResponse {
  access_token: string;
  token_type: string;
  role: 'super_admin';
  aal: 'aal3';
  message: string;
}

export interface SuperAdminProfile {
  id: string;
  email: string;
  role: 'super_admin';
  is_active: boolean;
  last_login_at?: string;
}

export interface EnterpriseSummaryItem {
  id: string;
  name: string;
  domain?: string;
  operating_address?: string;
  billing_address?: string;
  billing_physical_address?: string;
  billing_email?: string;
  main_admin_name?: string;
  main_admin_email?: string;
  status:
    | 'ACTIVE'
    | 'PENDING_VERIFICATION'
    | 'SUSPENDED'
    | 'active'
    | 'pending_verification'
    | 'pending_admin_handover'
    | 'cancelled'
    | string;
  main_admin_id?: string;
  has_pending_verification?: boolean;
  pending_mutation_id?: string | null;
  created_at?: string;
}

export interface PendingMutationSummary {
  id: string;
  enterprise_id: string;
  mutation_type: string;
  staged_payload: Record<string, any>;
  status: 'PENDING_VERIFICATION' | 'COMMITTED' | 'CANCELLED';
  created_at: string;
}

export interface AuditLogSummary {
  id: string;
  actor_id: string;
  action_type: string;
  created_at: string;
  current_record_hash: string;
  previous_record_hash: string;
  details?: Record<string, any>;
}

export interface DnsChallengeInfoResponse {
  domain: string;
  record_type: 'TXT';
  host: string;
  value: string;
  prefix: string;
}

export interface OnboardEnterprisePayload {
  name: string;
  domain: string;
  operating_address: string;
  billing_address: string;
  billing_email: string;
  main_admin_name: string;
  main_admin_email: string;
  dev_mock_dns_record?: string;
}

export interface SuperAdminTotpRotateStartResponse {
  provisioning_uri: string;
  secret: string;
  qr_code_svg: string;
  expires_at: string;
}

export interface EnterpriseAdminRosterItem {
  id: string;
  email: string;
  role: 'admin';
  is_primary_admin: boolean;
  status: string;
  has_pending_mfa_recovery?: boolean;
}
