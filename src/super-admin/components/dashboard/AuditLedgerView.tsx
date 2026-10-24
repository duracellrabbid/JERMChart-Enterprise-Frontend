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
          <h2 className="font-chancery text-base font-semibold text-slate-100">Cryptographic Audit Ledger</h2>
          <p className="text-xs text-slate-400">
            Append-only, SHA-256 hash-chained verification trail protected by database triggers
          </p>
        </div>
        <button
          type="button"
          disabled={isLoading}
          onClick={onRefresh}
          className="flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#1e2638] bg-[#0c1017] px-3 py-1.5 text-xs text-slate-300 hover:bg-[#1e2638] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh Ledger
        </button>
      </div>

      <div className="overflow-hidden rounded-sm border border-[#1e2638] bg-[#0c1017]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#1e2638] bg-[#07090e] text-slate-400">
            <tr>
              <th className="px-4 py-2.5 font-medium">Timestamp</th>
              <th className="px-4 py-2.5 font-medium">Action Type</th>
              <th className="px-4 py-2.5 font-medium">Actor ID</th>
              <th className="px-4 py-2.5 font-medium">Previous SHA-256 Hash</th>
              <th className="px-4 py-2.5 font-medium">Current Record Hash</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1e2638] text-slate-200">
            {auditLogs.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  <History className="mx-auto mb-2 h-6 w-6 text-slate-600" />
                  No audit log entries recorded yet.
                </td>
              </tr>
            )}
            {auditLogs.map((log) => (
              <tr key={log.id} className="hover:bg-[#10141d]">
                <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400">
                  {new Date(log.created_at).toLocaleString()}
                </td>
                <td className="px-4 py-2.5 font-semibold text-amber-400">
                  {log.action_type}
                </td>
                <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400">
                  {log.actor_id}
                </td>
                <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">
                  {log.previous_record_hash}
                </td>
                <td className="px-4 py-2.5 font-mono text-[11px] text-emerald-400">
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
