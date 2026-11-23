/**
 * Tenant Admin MFA Recovery Queue & Step-Up TOTP Reset Confirmation components.
 * Strictly adheres to Rule 4 (cognitive complexity < 15).
 */

import React, { useState } from 'react';
import { KeyRound, ShieldAlert, X } from 'lucide-react';
import * as enterpriseApi from '../../services/enterpriseApi';
import type { AdminMfaRecoveryQueueItem } from '../../types/enterprise';

interface AdminMfaRecoveryQueueProps {
  requests: AdminMfaRecoveryQueueItem[];
  onApproveClick: (req: AdminMfaRecoveryQueueItem) => void;
  onDenyClick: (requestId: string) => Promise<void>;
}

export const AdminMfaRecoveryQueue: React.FC<AdminMfaRecoveryQueueProps> = ({
  requests,
  onApproveClick,
  onDenyClick,
}) => {
  if (requests.length === 0) return null;

  return (
    <div className="mb-6 rounded-sm border border-amber-300 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-300">
        <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400" />
        <span>Pending MFA Recovery Requests ({requests.length})</span>
      </div>
      <div className="space-y-2">
        {requests.map((req) => (
          <div
            key={req.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-sm border border-border-subtle bg-surface-panel p-3"
          >
            <div className="space-y-0.5 text-xs">
              <div className="font-semibold text-text-primary">
                {req.user_email}{' '}
                <span className="ml-1 text-[10px] uppercase px-1.5 py-0.5 rounded-sm bg-surface-card border border-border-subtle text-text-muted">
                  {req.user_role}
                </span>
              </div>
              {req.reason && <p className="text-text-muted">Note: {req.reason}</p>}
              <p className="text-[11px] text-text-dim font-tabular">
                Requested: {new Date(req.requested_at).toLocaleString()}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onApproveClick(req)}
                className="px-2.5 py-1.5 text-xs font-semibold rounded-sm bg-accent-primary hover:bg-accent-primary-hover text-accent-primary-fg transition cursor-pointer"
              >
                Approve &amp; Reset MFA
              </button>
              <button
                type="button"
                onClick={() => void onDenyClick(req.id)}
                className="px-2.5 py-1.5 text-xs font-medium rounded-sm border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
              >
                Deny
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export interface ResetMfaTarget {
  userId: string;
  email: string;
}

interface AdminMfaResetConfirmPanelProps {
  target: ResetMfaTarget | null;
  onCancel: () => void;
  onSuccess: (userEmail: string) => void;
}

export const AdminMfaResetConfirmPanel: React.FC<AdminMfaResetConfirmPanelProps> = ({
  target,
  onCancel,
  onSuccess,
}) => {
  const [adminTotpCode, setAdminTotpCode] = useState('');
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = adminTotpCode.trim();
    if (clean.length !== 6 || !/^\d{6}$/.test(clean)) {
      setError('Your 6-digit authenticator code is required');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await enterpriseApi.adminResetUserMfa(target.userId, clean, reason);
      onSuccess(target.email);
    } catch (err: any) {
      setError(err?.detail || err?.message || 'Failed to reset user MFA');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mb-6 rounded-sm border border-rose-300 dark:border-rose-800/70 bg-surface-bg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
          <KeyRound className="w-4 h-4 text-accent-primary" />
          <span>Confirm MFA Reset for {target.email}</span>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel MFA reset"
          className="text-text-muted hover:text-text-primary cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <p className="text-xs text-text-muted leading-relaxed">
        Confirm you have verified {target.email}’s identity out-of-band. Resetting removes their authenticator and backup codes and revokes active sessions.
      </p>

      {error && (
        <div role="alert" className="rounded-sm border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-2 text-xs text-rose-800 dark:text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end" noValidate>
        <div>
          <label htmlFor="admin-stepup-totp" className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1">
            Your 6-Digit TOTP
          </label>
          <input
            id="admin-stepup-totp"
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={adminTotpCode}
            onChange={(e) => setAdminTotpCode(e.target.value)}
            placeholder="000000"
            className="w-full rounded-sm border border-border-strong bg-surface-panel px-3 py-1.5 text-center font-mono text-xs tracking-widest text-text-primary focus:border-accent-primary focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="admin-reset-note" className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1">
            Verification Note (Optional)
          </label>
          <input
            id="admin-reset-note"
            type="text"
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Verified via video call"
            className="w-full rounded-sm border border-border-strong bg-surface-panel px-3 py-1.5 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-3 py-1.5 text-xs font-semibold rounded-sm bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer disabled:opacity-50"
        >
          {isSubmitting ? 'Resetting...' : 'Confirm MFA Reset'}
        </button>
      </form>
    </div>
  );
};
