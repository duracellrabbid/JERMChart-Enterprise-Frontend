import React, { useState } from 'react';
import { Plus, ShieldAlert, CheckCircle2, Clock, RefreshCw, Users } from 'lucide-react';
import type { EnterpriseSummaryItem } from '../../types/superAdmin';
import { EnterpriseAdminMfaPanel } from './EnterpriseAdminMfaPanel';

export interface EnterpriseRosterViewProps {
  enterprises: EnterpriseSummaryItem[];
  isLoading: boolean;
  onOpenOnboard: () => void;
  onCancelMutation: (enterpriseId: string, reason: string, totpCode: string) => Promise<void>;
  onRefresh?: () => void;
}

function normalizeEnterpriseStatus(status: string): string {
  return status.trim().toUpperCase() || 'PENDING_VERIFICATION';
}

function resolveDisplayDomain(ent: EnterpriseSummaryItem): string {
  if (ent.domain) {
    return ent.domain;
  }
  const email = ent.main_admin_email || '';
  const atIndex = email.indexOf('@');
  return atIndex >= 0 ? email.slice(atIndex + 1).toLowerCase() : '';
}

export const EnterpriseRosterView: React.FC<EnterpriseRosterViewProps> = ({
  enterprises = [],
  isLoading,
  onOpenOnboard,
  onCancelMutation,
  onRefresh,
}) => {
  const [cancellingEnterpriseId, setCancellingEnterpriseId] = useState<string | null>(null);
  const [cancelTotp, setCancelTotp] = useState('');
  const [cancelReason, setCancelReason] = useState('Super Admin requested cancellation');
  const [inspectingEnterprise, setInspectingEnterprise] = useState<EnterpriseSummaryItem | null>(null);

  const handleConfirmCancel = async () => {
    await onCancelMutation(String(cancellingEnterpriseId), cancelReason, cancelTotp);
    setCancellingEnterpriseId(null);
    setCancelTotp('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-chancery text-base font-semibold text-text-primary">Enterprise Tenants</h2>
          <p className="text-xs text-text-muted">
            Registered corporate perimeters, isolation status, and active administrative verifications
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="flex cursor-pointer items-center gap-1.5 rounded-sm border border-border-subtle bg-surface-panel px-3 py-1.5 text-xs font-medium text-text-muted transition hover:bg-surface-hover hover:text-text-primary disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          )}
          <button
            type="button"
            onClick={onOpenOnboard}
            className="flex cursor-pointer items-center gap-1.5 rounded-sm bg-accent-primary px-3 py-1.5 text-xs font-semibold text-accent-primary-fg shadow-sm transition hover:bg-accent-primary-hover"
          >
            <Plus className="h-4 w-4" />
            Onboard Enterprise
          </button>
        </div>
      </div>

      {cancellingEnterpriseId && (
        <div className="rounded-sm border border-rose-300 bg-rose-50 p-4 dark:border-rose-800 dark:bg-rose-950/40">
          <h3 className="mb-2 text-xs font-semibold text-rose-800 dark:text-rose-300">Confirm Mutation Cancellation</h3>
          <div className="flex flex-wrap items-center gap-3">
            <input
              aria-label="Super Admin TOTP"
              type="text"
              maxLength={6}
              value={cancelTotp}
              onChange={(e) => setCancelTotp(e.target.value.replace(/\D/g, ''))}
              placeholder="6-digit TOTP"
              className="rounded-sm border border-border-strong bg-surface-bg px-3 py-1 font-mono text-xs text-text-primary placeholder:text-text-dim"
            />
            <input
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Reason for cancellation"
              className="flex-1 rounded-sm border border-border-strong bg-surface-bg px-3 py-1 text-xs text-text-primary placeholder:text-text-dim"
            />
            <button
              type="button"
              disabled={cancelTotp.length !== 6 || isLoading}
              onClick={handleConfirmCancel}
              className="cursor-pointer rounded-sm bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              Confirm Cancellation
            </button>
            <button
              type="button"
              onClick={() => setCancellingEnterpriseId(null)}
              className="cursor-pointer text-xs text-text-muted hover:text-text-primary"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-sm border border-border-subtle bg-surface-panel">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-subtle bg-surface-card text-text-muted">
            <tr>
              <th className="px-4 py-2.5 font-medium">Enterprise Name</th>
              <th className="px-4 py-2.5 font-medium">Email Domain</th>
              <th className="px-4 py-2.5 font-medium">Lifecycle State</th>
              <th className="px-4 py-2.5 font-medium">Created At</th>
              <th className="px-4 py-2.5 text-right font-medium">Maker-Checker Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle text-text-primary">
            {enterprises.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-text-dim">
                  No enterprise tenants provisioned. Click "Onboard Enterprise" to stage a new tenant.
                </td>
              </tr>
            )}
            {enterprises.map((ent) => {
              const normalizedStatus = normalizeEnterpriseStatus(ent.status);
              const displayDomain = resolveDisplayDomain(ent);
              const canCancel =
                normalizedStatus === 'PENDING_VERIFICATION' || Boolean(ent.has_pending_verification);

              return (
                <tr key={ent.id} className="hover:bg-surface-hover">
                  <td className="px-4 py-3 font-semibold text-text-primary">{ent.name}</td>
                  <td className="px-4 py-3 font-mono text-text-muted">{displayDomain}</td>
                  <td className="px-4 py-3">
                    {normalizedStatus === 'ACTIVE' ? (
                      <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800/60">
                        <CheckCircle2 className="h-3 w-3" />
                        ACTIVE
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-sm bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-400 dark:border-amber-800/60">
                        <Clock className="h-3 w-3" />
                        {normalizedStatus}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-text-muted font-tabular">
                    {ent.created_at ? new Date(ent.created_at).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-3 text-right space-x-3">
                    {normalizedStatus === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => setInspectingEnterprise(ent)}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs text-accent-link hover:underline"
                      >
                        <Users className="h-3.5 w-3.5" />
                        Tenant Admins
                      </button>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => setCancellingEnterpriseId(ent.pending_mutation_id || ent.id)}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs text-rose-700 hover:text-rose-800 dark:text-rose-400 dark:hover:text-rose-300 hover:underline"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Cancel Staged Mutation
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <EnterpriseAdminMfaPanel
        enterprise={inspectingEnterprise}
        onClose={() => setInspectingEnterprise(null)}
      />
    </div>
  );
};
