import React from 'react';
import { History, RefreshCw, Hash } from 'lucide-react';
import type { AuditLogSummary } from '../../types/superAdmin';

export interface AuditLedgerViewProps {
  auditLogs: AuditLogSummary[];
  isLoading: boolean;
  onRefresh: () => Promise<void>;
}

export const AuditLedgerView: React.FC<AuditLedgerViewProps> = ({
  auditLogs = [],
  isLoading,
  onRefresh,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-chancery text-base font-semibold text-text-primary">Cryptographic Audit Ledger</h2>
          <p className="text-xs text-text-muted">
            Append-only, SHA-256 hash-chained verification trail protected by database triggers
          </p>
        </div>
        <button
          type="button"
          disabled={isLoading}
          onClick={onRefresh}
          className="flex cursor-pointer items-center gap-1.5 rounded-sm border border-border-subtle bg-surface-panel px-3 py-1.5 text-xs text-text-muted hover:bg-surface-hover hover:text-text-primary disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh Ledger
        </button>
      </div>

      <div className="overflow-hidden rounded-sm border border-border-subtle bg-surface-panel">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-subtle bg-surface-card text-text-muted">
            <tr>
              <th className="px-4 py-2.5 font-medium">Timestamp</th>
              <th className="px-4 py-2.5 font-medium">Action Type</th>
              <th className="px-4 py-2.5 font-medium">Actor ID</th>
              <th className="px-4 py-2.5 font-medium">Previous SHA-256 Hash</th>
              <th className="px-4 py-2.5 font-medium">Current Record Hash</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle text-text-primary">
            {auditLogs.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-text-dim">
                  <History className="mx-auto mb-2 h-6 w-6 text-text-dim" />
                  No audit log entries recorded yet.
                </td>
              </tr>
            )}
            {auditLogs.map((log) => (
              <tr key={log.id} className="hover:bg-surface-hover">
                <td className="px-4 py-2.5 font-mono text-[11px] text-text-muted font-tabular">
                  {new Date(log.created_at).toLocaleString()}
                </td>
                <td className="px-4 py-2.5 font-semibold text-amber-800 dark:text-amber-400">
                  {log.action_type}
                </td>
                <td className="px-4 py-2.5 font-mono text-[11px] text-text-muted">
                  {log.actor_id}
                </td>
                <td className="px-4 py-2.5 font-mono text-[11px] text-text-dim">
                  {log.previous_record_hash}
                </td>
                <td className="px-4 py-2.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                  <span className="flex items-center gap-1">
                    <Hash className="h-3 w-3 text-emerald-600" />
                    {log.current_record_hash}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
