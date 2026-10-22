/**
 * Modal dialog for administrators to manage user access and permissions for a specific chart.
 * Strictly adheres to Rule 4 (cognitive complexity < 15) and Rule 5 (ReDoS-free).
 */

import React, { useState, useEffect } from 'react';
import { X, ShieldCheck } from 'lucide-react';
import type { ChartSummaryItem, ChartPermission, ChartAssignmentItem, EnterpriseUser } from '../../types/enterprise';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';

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
    <tr className="border-b border-slate-700/50 hover:bg-slate-800/50 transition">
      <td className="px-4 py-3">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={isAssigned}
            onChange={() => onToggleAssigned(user.id)}
            className="rounded border-slate-600 bg-slate-700 text-sky-500 focus:ring-sky-400"
          />
          <span className="text-sm font-medium text-slate-200">{user.email}</span>
        </label>
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-block px-2 py-0.5 text-xs rounded-full font-medium ${
            user.role === 'admin'
              ? 'bg-purple-900/40 text-purple-300 border border-purple-700/50'
              : 'bg-slate-700 text-slate-300'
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
          className={`text-xs px-2 py-1 rounded border bg-slate-800 focus:outline-none focus:ring-1 focus:ring-sky-400 ${
            isAssigned
              ? 'text-slate-100 border-slate-600'
              : 'text-slate-500 border-slate-700 cursor-not-allowed opacity-60'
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
  const users = useEnterpriseStore((state) => state.users);
  const updateAssignments = useEnterpriseStore((state) => state.updateAssignments);

  const [assignmentMap, setAssignmentMap] = useState<
    Record<string, { isAssigned: boolean; permission: ChartPermission }>
  >({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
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
    setIsSubmitting(true);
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
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-sky-400" />
            <h2 className="text-base font-semibold text-slate-100">Manage Chart Access</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto flex-1">
          <div className="mb-4">
            <span className="text-xs uppercase tracking-wider text-slate-400 font-medium">Chart</span>
            <p className="text-sm font-semibold text-sky-300">{chart.chartTitle}</p>
          </div>

          <div className="border border-slate-700 rounded-lg overflow-hidden bg-slate-950/50">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-800/60 border-b border-slate-700 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Org Role</th>
                  <th className="px-4 py-2.5 text-right">Access Permission</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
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
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-800 bg-slate-900/80">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-md transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSave}
            className="px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 rounded-md shadow transition cursor-pointer"
          >
            {isSubmitting ? 'Saving...' : 'Save Access Permissions'}
          </button>
        </div>
      </div>
    </div>
  );
};
