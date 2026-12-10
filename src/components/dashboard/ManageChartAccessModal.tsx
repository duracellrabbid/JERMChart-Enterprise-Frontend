/**
 * Modal dialog for administrators to manage user access and permissions for a specific chart.
 * Strictly adheres to Rule 4 (cognitive complexity < 15) and Rule 5 (ReDoS-free).
 */

import React, { useState, useEffect } from 'react';
import { X, ShieldCheck } from 'lucide-react';
import type { ChartSummaryItem, ChartPermission, ChartAssignmentItem, EnterpriseUser } from '../../types/enterprise';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import { useAccessibleModal } from '../common/useAccessibleModal';

export interface ManageChartAccessModalProps {
  chart: ChartSummaryItem | null;
  isOpen: boolean;
  onClose: () => void;
}

interface UserAssignmentRowProps {
  user: EnterpriseUser;
  isAssigned: boolean;
  permission: ChartPermission;
  onToggleAssigned: (userId: string) => void;
  onPermissionChange: (userId: string, permission: ChartPermission) => void;
}

const UserAssignmentRow: React.FC<UserAssignmentRowProps> = ({
  user,
  isAssigned,
  permission,
  onToggleAssigned,
  onPermissionChange,
}) => {
  return (
    <tr className="border-b border-border-subtle hover:bg-surface-hover transition">
      <td className="px-4 py-3">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={isAssigned}
            onChange={() => onToggleAssigned(user.id)}
            className="rounded-sm border-border-strong bg-surface-bg text-accent-primary focus:ring-accent-primary"
          />
          <span className="text-sm font-medium text-text-primary">{user.email}</span>
        </label>
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-block px-2 py-0.5 text-xs rounded-sm font-medium ${
            user.role === 'admin'
              ? 'bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/60'
              : 'bg-surface-card text-text-muted border border-border-subtle'
          }`}
        >
          {user.role === 'admin' ? 'Admin' : 'User'}
        </span>
      </td>
      <td className="px-4 py-3 text-right">
        <select
          value={permission}
          disabled={!isAssigned}
          onChange={(e) => onPermissionChange(user.id, e.target.value as ChartPermission)}
          className={`text-xs px-2 py-1 rounded-sm border bg-surface-bg focus:outline-none focus:ring-1 focus:ring-accent-primary ${
            isAssigned
              ? 'text-text-primary border-border-strong'
              : 'text-text-dim border-border-subtle cursor-not-allowed opacity-50'
          }`}
        >
          <option value="READ_WRITE">Read/Write</option>
          <option value="READ_ONLY">Read-Only</option>
        </select>
      </td>
    </tr>
  );
};

export const ManageChartAccessModal: React.FC<ManageChartAccessModalProps> = ({
  chart,
  isOpen,
  onClose,
}) => {
  const { modalRef } = useAccessibleModal({ isOpen, onClose });
  const users = useEnterpriseStore((state) => state.users);
  const updateAssignments = useEnterpriseStore((state) => state.updateAssignments);

  const [assignmentMap, setAssignmentMap] = useState<
    Record<string, { isAssigned: boolean; permission: ChartPermission }>
  >({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setSaveError(null);
    if (!chart || !isOpen) {
      return;
    }
    const map: Record<string, { isAssigned: boolean; permission: ChartPermission }> = {};
    const existing = chart.assignments || [];

    for (const u of users) {
      const match = existing.find((a) => a.user_id === u.id);
      map[u.id] = {
        isAssigned: Boolean(match),
        permission: match ? match.permission : 'READ_WRITE',
      };
    }
    setAssignmentMap(map);
  }, [chart, isOpen, users]);

  if (!isOpen || !chart) {
    return null;
  }

  const handleToggleAssigned = (userId: string) => {
    setAssignmentMap((prev) => {
      const current = prev[userId];
      return {
        ...prev,
        [userId]: { ...current, isAssigned: !current?.isAssigned },
      };
    });
  };

  const handlePermissionChange = (userId: string, permission: ChartPermission) => {
    setAssignmentMap((prev) => {
      const current = prev[userId];
      return {
        ...prev,
        [userId]: { ...current, permission },
      };
    });
  };

  const handleSave = async () => {
    if (users.length === 0) {
      return;
    }
    setIsSubmitting(true);
    setSaveError(null);
    try {
      const payload: ChartAssignmentItem[] = [];
      for (const u of users) {
        const item = assignmentMap[u.id];
        if (item?.isAssigned) {
          payload.push({
            user_id: u.id,
            email: u.email,
            permission: item.permission,
          });
        }
      }
      await updateAssignments(chart.id, payload);
      onClose();
    } catch (err) {
      setSaveError(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to update chart access permissions.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="manage-access-title"
        className="bg-surface-panel border border-border-subtle rounded-sm shadow-2xl w-full max-w-xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-accent-primary" />
            <h2 id="manage-access-title" className="font-chancery text-base font-semibold text-text-primary">
              Manage Chart Access
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-sm text-text-muted hover:text-text-primary hover:bg-surface-hover transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {saveError && (
            <div
              role="alert"
              className="mb-4 text-xs text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/60 p-2.5 rounded-sm"
            >
              {saveError}
            </div>
          )}

          <div className="mb-4">
            <span className="text-xs uppercase tracking-wider text-text-muted font-medium">Chart</span>
            <p className="font-chancery text-sm font-semibold text-amber-700 dark:text-amber-300">{chart.chartTitle}</p>
          </div>

          <div className="border border-border-subtle rounded-sm overflow-hidden bg-surface-bg">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-card border-b border-border-subtle text-text-muted text-xs font-semibold uppercase tracking-wider">
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Org Role</th>
                  <th className="px-4 py-2.5 text-right">Access Permission</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-6 text-center text-xs text-text-muted">
                      No organization users loaded. Reload before saving permissions.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const state = assignmentMap[u.id] || { isAssigned: false, permission: 'READ_WRITE' };
                    return (
                      <UserAssignmentRow
                        key={u.id}
                        user={u}
                        isAssigned={state.isAssigned}
                        permission={state.permission}
                        onToggleAssigned={handleToggleAssigned}
                        onPermissionChange={handlePermissionChange}
                      />
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border-subtle bg-surface-panel">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-text-muted hover:text-text-primary hover:bg-surface-hover rounded-sm transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting || users.length === 0}
            onClick={handleSave}
            className="px-4 py-2 text-xs font-semibold text-accent-primary-fg bg-accent-primary hover:bg-accent-primary-hover disabled:opacity-50 disabled:cursor-not-allowed rounded-sm shadow-sm transition cursor-pointer border border-accent-primary"
          >
            {isSubmitting ? 'Saving...' : 'Save Access Permissions'}
          </button>
        </div>
      </div>
    </div>
  );
};
