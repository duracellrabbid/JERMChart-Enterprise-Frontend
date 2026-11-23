/**
 * Super Admin Tenant Admin MFA Inspection & Reset Panel.
 * Displays ONLY tenant administrators (non-admin users are masked by backend)
 * and enforces step-up TOTP + mandatory audit reason for MFA resets.
 * Strictly adheres to Rule 4 (cognitive complexity < 15).
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Users, KeyRound, X, AlertCircle } from 'lucide-react';
import * as superAdminApi from '../../services/superAdminApi';
import type { EnterpriseAdminRosterItem, EnterpriseSummaryItem } from '../../types/superAdmin';

interface EnterpriseAdminMfaPanelProps {
  enterprise: EnterpriseSummaryItem | null;
  onClose: () => void;
}

function getErrMsg(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const obj = err as { detail?: string; message?: string };
    return obj.detail || obj.message || fallback;
  }
  return fallback;
}

export const EnterpriseAdminMfaPanel: React.FC<EnterpriseAdminMfaPanelProps> = ({
  enterprise,
  onClose,
}) => {
  const [admins, setAdmins] = useState<EnterpriseAdminRosterItem[]>([]);
  const [maskedCount, setMaskedCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [resetTarget, setResetTarget] = useState<EnterpriseAdminRosterItem | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAdmins = useCallback(async (enterpriseId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await superAdminApi.listEnterpriseAdmins(enterpriseId);
      setAdmins(Array.isArray(res?.users) ? res.users : []);
      setMaskedCount(res?.masked_users_count ?? 0);
    } catch (err) {
      setError(getErrMsg(err, 'Failed to load tenant administrators'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enterprise) {
      setResetTarget(null);
      setTotpCode('');
      setReason('');
      setNotice(null);
      void loadAdmins(enterprise.id);
    }
  }, [enterprise, loadAdmins]);

  if (!enterprise) return null;

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = resetTarget!;

    const cleanCode = totpCode.trim();
    const cleanReason = reason.trim();
    if (cleanCode.length !== 6 || !/^\d{6}$/.test(cleanCode)) {
      setError('Super Admin 6-digit TOTP code is required');
      return;
    }
    if (cleanReason.length < 10) {
      setError('Audit reason must be at least 10 characters');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await superAdminApi.resetTenantAdminMfa(enterprise.id, target.id, cleanCode, cleanReason);
      setNotice(`MFA reset completed for ${target.email}`);
      setResetTarget(null);
      setTotpCode('');
      setReason('');
      await loadAdmins(enterprise.id);
    } catch (err) {
      setError(getErrMsg(err, 'Failed to reset tenant admin MFA'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="rounded-sm border border-border-subtle bg-surface-panel p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-border-subtle pb-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-accent-primary" />
          <div>
            <h3 className="font-chancery text-sm font-bold text-text-primary">
              Tenant Administrators — {enterprise.name}
            </h3>
            <p className="text-[11px] text-text-muted font-tabular">
              {admins.length} admin(s) visible · {maskedCount} non-admin user(s) masked for tenant privacy
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close tenant admins panel"
          className="text-text-muted hover:text-text-primary cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-sm border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-2.5 text-xs text-rose-800 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="rounded-sm border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-2.5 text-xs text-emerald-800 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {resetTarget && (
        <form onSubmit={handleResetSubmit} className="rounded-sm border border-rose-300 dark:border-rose-800/70 bg-surface-bg p-4 space-y-3" noValidate>
          <div className="flex items-center justify-between text-xs font-semibold text-text-primary">
            <span>Reset MFA for {resetTarget.email}</span>
            <button
              type="button"
              onClick={() => setResetTarget(null)}
              className="text-text-muted hover:text-text-primary cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label htmlFor="sa-reset-admin-totp" className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1">
                Super Admin TOTP
              </label>
              <input
                id="sa-reset-admin-totp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="000000"
                className="w-full rounded-sm border border-border-strong bg-surface-panel px-3 py-1.5 text-center font-mono text-xs tracking-widest text-text-primary focus:border-accent-primary focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="sa-reset-admin-reason" className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1">
                Audit Reason (min 10 chars)
              </label>
              <input
                id="sa-reset-admin-reason"
                type="text"
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Verified sole admin via corporate phone"
                className="w-full rounded-sm border border-border-strong bg-surface-panel px-3 py-1.5 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-sm bg-rose-600 hover:bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Resetting...' : 'Confirm Admin MFA Reset'}
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <p className="text-xs text-text-muted">Loading tenant administrators...</p>
      ) : (
        <div className="space-y-2">
          {admins.map((admin) => (
            <div
              key={admin.id}
              className="flex items-center justify-between rounded-sm border border-border-subtle bg-surface-bg px-4 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2">
                <span className="font-semibold text-text-primary">{admin.email}</span>
                {admin.is_primary_admin && (
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-sm bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60">
                    Admin #0
                  </span>
                )}
                {admin.has_pending_mfa_recovery && (
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-sm bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-700/60">
                    Pending MFA Recovery
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setNotice(null);
                  setError(null);
                  setResetTarget(admin);
                }}
                className="inline-flex items-center gap-1 rounded-sm border border-border-subtle bg-surface-panel px-2.5 py-1 text-xs font-medium text-text-muted hover:text-text-primary hover:bg-surface-hover cursor-pointer"
              >
                <KeyRound className="h-3 w-3 text-accent-primary" />
                Reset Admin MFA
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
