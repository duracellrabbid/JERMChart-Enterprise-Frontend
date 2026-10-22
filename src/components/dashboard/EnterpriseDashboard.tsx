/**
 * Enterprise Multi-Chart Dashboard with RBAC, Admin Team roster, and chart management.
 * Strictly adheres to Rule 4 (cognitive complexity < 15) and Rule 5 (ReDoS-free).
 */

import React, { useState, useEffect } from 'react';
import {
  Plus,
  Users,
  Shield,
  FileSpreadsheet,
  Trash2,
  Lock,
  LogOut,
  AlertCircle,
  X,
  ExternalLink,
} from 'lucide-react';
import type { ChartSummaryItem, EnterpriseUser } from '../../types/enterprise';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import { AdminTeamModal } from './AdminTeamModal';
import { ManageChartAccessModal } from './ManageChartAccessModal';

interface DashboardHeaderProps {
  currentUser: EnterpriseUser | null;
  onLogout: () => void;
}

const DashboardHeader: React.FC<DashboardHeaderProps> = ({ currentUser, onLogout }) => {
  return (
    <header className="h-14 bg-slate-900 border-b border-slate-800 px-6 flex items-center justify-between flex-shrink-0 z-10">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-sky-600 flex items-center justify-center font-black text-white text-sm shadow">
          JC
        </div>
        <div>
          <span className="font-bold text-sm tracking-tight text-slate-100">JC Enterprise</span>
          <span className="text-xs text-slate-400 ml-2">
            {currentUser?.organization_name || 'Enterprise Portal'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-300 font-medium">{currentUser?.email}</span>
          <span
            className={`px-2 py-0.5 text-[11px] font-semibold rounded ${
              currentUser?.role === 'admin'
                ? 'bg-purple-900/50 text-purple-300 border border-purple-700/60'
                : 'bg-slate-800 text-slate-300 border border-slate-700'
            }`}
          >
            {currentUser?.role === 'admin' ? 'Admin' : 'User'}
          </span>
        </div>

        <button
          onClick={onLogout}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-md border border-slate-700 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </header>
  );
};

interface DashboardActionBarProps {
  isAdmin: boolean;
  adminCount: number;
  onOpenCreate: () => void;
  onOpenTeam: () => void;
}

const DashboardActionBar: React.FC<DashboardActionBarProps> = ({
  isAdmin,
  adminCount,
  onOpenCreate,
  onOpenTeam,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="text-xl font-bold text-slate-100">Structure Charts</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Corporate trust management and fiduciary governance charts
        </p>
      </div>

      <div className="flex items-center gap-3">
        {isAdmin ? (
          <>
            <button
              onClick={onOpenTeam}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
            >
              <Users className="w-4 h-4 text-sky-400" />
              <span>Team & Admins ({adminCount}/3)</span>
            </button>

            <button
              onClick={onOpenCreate}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-sky-600 hover:bg-sky-500 text-white shadow transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Create Chart</span>
            </button>
          </>
        ) : (
          <span className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md bg-slate-800 text-slate-300 border border-slate-700">
            <Shield className="w-3.5 h-3.5 text-slate-400" />
            <span>Assigned Charts View</span>
          </span>
        )}
      </div>
    </div>
  );
};

interface CreateChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: { chartTitle: string; clientReference?: string; effectiveDate: string }) => Promise<void>;
}

const CreateChartModal: React.FC<CreateChartModalProps> = ({ isOpen, onClose, onCreate }) => {
  const [chartTitle, setChartTitle] = useState('');
  const [clientReference, setClientReference] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(
    () => new Date().toISOString().split('T')[0]
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chartTitle.trim()) {
      setError('Chart Title is required');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onCreate({
        chartTitle: chartTitle.trim(),
        clientReference: clientReference.trim() || undefined,
        effectiveDate,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to create chart');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-100">Create New Structure Chart</h2>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="text-xs text-rose-400 bg-rose-950/40 border border-rose-800/50 p-2.5 rounded">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="create-chart-title" className="block text-xs font-medium text-slate-300 mb-1">
              Chart Title <span className="text-rose-400">*</span>
            </label>
            <input
              id="create-chart-title"
              type="text"
              value={chartTitle}
              onChange={(e) => setChartTitle(e.target.value)}
              placeholder="e.g. Apex Dynasty Trust Structure"
              className="w-full text-xs px-3 py-2 bg-slate-950 border border-slate-700 rounded text-slate-100 focus:outline-none focus:ring-1 focus:ring-sky-400"
              required
            />
          </div>

          <div>
            <label htmlFor="create-client-ref" className="block text-xs font-medium text-slate-300 mb-1">
              Client Reference (Optional)
            </label>
            <input
              id="create-client-ref"
              type="text"
              value={clientReference}
              onChange={(e) => setClientReference(e.target.value)}
              placeholder="e.g. REF-APX-2026"
              className="w-full text-xs px-3 py-2 bg-slate-950 border border-slate-700 rounded text-slate-100 focus:outline-none focus:ring-1 focus:ring-sky-400"
            />
          </div>

          <div>
            <label htmlFor="create-effective-date" className="block text-xs font-medium text-slate-300 mb-1">
              Effective Date
            </label>
            <input
              id="create-effective-date"
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-slate-950 border border-slate-700 rounded text-slate-100 focus:outline-none focus:ring-1 focus:ring-sky-400"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded disabled:opacity-50 transition cursor-pointer"
            >
              {isSubmitting ? 'Creating...' : 'Create Chart'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface DeleteConfirmationModalProps {
  chart: ChartSummaryItem | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({
  chart,
  isOpen,
  onClose,
  onConfirm,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isOpen || !chart) return null;

  const handleConfirm = async () => {
    setIsDeleting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-slate-900 border border-rose-800/60 rounded-xl shadow-2xl w-full max-w-md p-6">
        <h3 className="text-base font-semibold text-rose-400 mb-2">Delete Structure Chart</h3>
        <p className="text-xs text-slate-300 mb-4">
          Are you sure you want to delete <span className="font-semibold text-white">{chart.chartTitle}</span>?
          This action cannot be undone and will permanently remove all entities, relationships, and history.
        </p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs text-slate-300 hover:text-white transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleConfirm}
            className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded disabled:opacity-50 transition cursor-pointer"
          >
            {isDeleting ? 'Deleting...' : 'Confirm Delete'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface ChartTableRowProps {
  chart: ChartSummaryItem;
  isAdmin: boolean;
  onOpenChart: (chartId: string) => void;
  onManageAccess: (chart: ChartSummaryItem) => void;
  onDeleteChart: (chart: ChartSummaryItem) => void;
}

const ChartTableRow: React.FC<ChartTableRowProps> = ({
  chart,
  isAdmin,
  onOpenChart,
  onManageAccess,
  onDeleteChart,
}) => {
  const permissionBadge = (perm: string) => {
    const isRw = perm === 'READ_WRITE';
    return (
      <span
        className={`px-2 py-0.5 text-[11px] font-semibold rounded ${
          isRw
            ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-700/50'
            : 'bg-amber-950/60 text-amber-300 border border-amber-700/50'
        }`}
      >
        {isRw ? 'Read/Write' : 'Read-Only'}
      </span>
    );
  };

  return (
    <tr className="border-b border-slate-800 hover:bg-slate-850/50 transition">
      <td className="px-5 py-4">
        <div className="font-semibold text-sm text-slate-100 flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-sky-400 flex-shrink-0" />
          <span>{chart.chartTitle}</span>
        </div>
        {chart.clientReference && (
          <div className="text-[11px] text-slate-400 mt-0.5">{chart.clientReference}</div>
        )}
      </td>
      <td className="px-5 py-4 text-xs text-slate-300 font-tabular">{chart.effectiveDate}</td>
      <td className="px-5 py-4 text-xs text-slate-300">{chart.entityCount} entities</td>
      <td className="px-5 py-4 text-xs text-slate-400 font-mono">v{chart.version}</td>
      <td className="px-5 py-4">{permissionBadge(chart.permission)}</td>
      <td className="px-5 py-4 text-right space-x-2">
        <button
          onClick={() => onOpenChart(chart.id)}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded transition cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Open Chart</span>
        </button>

        {isAdmin && (
          <>
            <button
              onClick={() => onManageAccess(chart)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              <span>Access</span>
            </button>

            <button
              onClick={() => onDeleteChart(chart)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-400 hover:text-rose-300 bg-rose-950/30 hover:bg-rose-950/50 border border-rose-900/50 rounded transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </>
        )}
      </td>
    </tr>
  );
};

export const EnterpriseDashboard: React.FC = () => {
  const currentUser = useEnterpriseStore((state) => state.currentUser);
  const charts = useEnterpriseStore((state) => state.charts);
  const users = useEnterpriseStore((state) => state.users);
  const error = useEnterpriseStore((state) => state.error);
  const clearError = useEnterpriseStore((state) => state.clearError);

  const fetchCharts = useEnterpriseStore((state) => state.fetchCharts);
  const fetchUsers = useEnterpriseStore((state) => state.fetchUsers);
  const createChart = useEnterpriseStore((state) => state.createChart);
  const deleteChart = useEnterpriseStore((state) => state.deleteChart);
  const openChart = useEnterpriseStore((state) => state.openChart);
  const logout = useEnterpriseStore((state) => state.logout);

  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [accessChart, setAccessChart] = useState<ChartSummaryItem | null>(null);
  const [deleteTargetChart, setDeleteTargetChart] = useState<ChartSummaryItem | null>(null);

  const isAdmin = currentUser?.role === 'admin';
  const adminCount = users.filter((u) => u.role === 'admin' && u.status !== 'suspended').length;

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        await fetchCharts();
        if (isAdmin) {
          await fetchUsers();
        }
      } catch {
        // Errors are captured into enterprise store state
      }
    };
    void loadDashboardData();
  }, [fetchCharts, fetchUsers, isAdmin]);

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 font-sans overflow-hidden">
      <DashboardHeader currentUser={currentUser} onLogout={logout} />

      <main className="flex-1 overflow-y-auto p-6 md:p-8 max-w-7xl mx-auto w-full">
        {error && (
          <div className="flex items-center justify-between gap-3 text-xs bg-rose-950/50 border border-rose-800 text-rose-300 p-3 rounded-lg mb-6">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={clearError}
              className="text-rose-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <DashboardActionBar
          isAdmin={isAdmin}
          adminCount={adminCount}
          onOpenCreate={() => setIsCreateModalOpen(true)}
          onOpenTeam={() => setIsTeamModalOpen(true)}
        />

        {charts.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-slate-800 rounded-xl bg-slate-900/30">
            <FileSpreadsheet className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-300">No structure charts found</h3>
            <p className="text-xs text-slate-500 mt-1">
              {isAdmin
                ? 'Create your first fiduciary structure chart using the button above.'
                : 'No structure charts are currently assigned to your account.'}
            </p>
          </div>
        ) : (
          <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900/40 shadow-xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                  <th className="px-5 py-3">Structure Title</th>
                  <th className="px-5 py-3">Effective Date</th>
                  <th className="px-5 py-3">Entities</th>
                  <th className="px-5 py-3">Version</th>
                  <th className="px-5 py-3">Permission</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {charts.map((c) => (
                  <ChartTableRow
                    key={c.id}
                    chart={c}
                    isAdmin={isAdmin}
                    onOpenChart={openChart}
                    onManageAccess={(chart) => setAccessChart(chart)}
                    onDeleteChart={(chart) => setDeleteTargetChart(chart)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Admin Team Modal */}
      <AdminTeamModal isOpen={isTeamModalOpen} onClose={() => setIsTeamModalOpen(false)} />

      {/* Manage Chart Access Modal */}
      <ManageChartAccessModal
        chart={accessChart}
        isOpen={Boolean(accessChart)}
        onClose={() => setAccessChart(null)}
      />

      {/* Create Chart Modal */}
      <CreateChartModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={async (data) => {
          await createChart({
            metadata: data,
            entities: [],
            relationships: [],
          });
        }}
      />

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        chart={deleteTargetChart}
        isOpen={Boolean(deleteTargetChart)}
        onClose={() => setDeleteTargetChart(null)}
        onConfirm={async () => {
          await deleteChart(deleteTargetChart!.id);
        }}
      />
    </div>
  );
};
