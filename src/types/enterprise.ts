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
