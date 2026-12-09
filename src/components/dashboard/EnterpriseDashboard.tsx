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
  Loader2,
  Cpu,
  ShieldCheck,
  FolderLock,
  BookOpen,
  FileUp,
  Search,
} from 'lucide-react';
import type { ChartSummaryItem, EnterpriseUser } from '../../types/enterprise';
import { ThemeToggle } from '@client/components/common/ThemeToggle';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import { useDocStore } from '../../store/useDocStore';
import { useFeatureFlagsStore } from '../../store/useFeatureFlagsStore';
import { useKnowledgeStore } from '../../store/useKnowledgeStore';
import { FeatureGate } from '../common/FeatureGate';
import { useAccessibleModal } from '../common/useAccessibleModal';
import { VaultLoadingOverlay } from '../common/VaultLoadingOverlay';
import { AdminTeamModal } from './AdminTeamModal';
import { ManageChartAccessModal } from './ManageChartAccessModal';
import { AdminLlmConfigModal } from './AdminLlmConfigModal';
import { AccountSecurityModal } from './AccountSecurityModal';
import { TrustWorkspaceView } from '../docstore/TrustWorkspaceView';
import { AdminReferenceLibraryView } from '../docstore/AdminReferenceLibraryView';
import { DocumentIngestionView } from '../ingestion/DocumentIngestionView';
import { KnowledgeResearchPage } from '../knowledge/KnowledgeResearchPage';

type DashboardTab = 'charts' | 'trust_vault' | 'reference_library' | 'ingestion' | 'research';

interface DashboardHeaderProps {
  currentUser: EnterpriseUser | null;
  onOpenSecurity: () => void;
  onLogout: () => void;
}

const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  currentUser,
  onOpenSecurity,
  onLogout,
}) => {
  return (
    <header className="h-14 bg-surface-panel border-b border-border-subtle px-6 flex items-center justify-between flex-shrink-0 z-10">
      <div className="flex items-center gap-3">
        <div className="chancery-seal w-8 h-8 font-black text-sm shadow">
          JC
        </div>
        <div>
          <span className="font-chancery font-bold text-sm tracking-tight text-text-primary">JC Enterprise</span>
          <span className="text-xs text-amber-800 dark:text-amber-400/90 font-medium ml-2 px-2 py-0.5 rounded-sm bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/40">
            {currentUser?.organization_name || 'Enterprise Portal'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-text-muted font-medium">{currentUser?.email}</span>
          <span
            className={`px-2 py-0.5 text-[11px] font-semibold rounded-sm ${
              currentUser?.role === 'admin'
                ? 'bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/60'
                : 'bg-surface-card text-text-muted border border-border-subtle'
            }`}
          >
            {currentUser?.role === 'admin' ? 'Admin' : 'User'}
          </span>
        </div>

        <ThemeToggle />

        <button
          type="button"
          onClick={onOpenSecurity}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-muted hover:text-text-primary hover:bg-surface-hover rounded-sm border border-border-subtle transition cursor-pointer"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Security</span>
        </button>

        <button
          onClick={onLogout}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-muted hover:text-text-primary hover:bg-surface-hover rounded-sm border border-border-subtle transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 text-text-muted" />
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
  onOpenLlmConfig: () => void;
}

const DashboardActionBar: React.FC<DashboardActionBarProps> = ({
  isAdmin,
  adminCount,
  onOpenCreate,
  onOpenTeam,
  onOpenLlmConfig,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="font-chancery text-xl font-bold text-text-primary">Structure Charts</h1>
        <p className="text-xs text-text-muted mt-0.5">
          Corporate trust management and fiduciary governance charts
        </p>
      </div>

      <div className="flex items-center gap-3">
        {isAdmin ? (
          <>
            <button
              onClick={onOpenLlmConfig}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-sm border border-border-subtle bg-surface-panel hover:bg-surface-hover text-text-primary transition cursor-pointer hover:border-accent-primary/50"
            >
              <Cpu className="w-4 h-4 text-accent-primary" />
              <span>AI & OCR Settings</span>
            </button>

            <button
              onClick={onOpenTeam}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-sm border border-border-subtle bg-surface-panel hover:bg-surface-hover text-text-primary transition cursor-pointer hover:border-accent-primary/50 font-tabular"
            >
              <Users className="w-4 h-4 text-accent-primary" />
              <span>Team & Admins ({adminCount}/3)</span>
            </button>

            <button
              onClick={onOpenCreate}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-accent-primary hover:bg-accent-primary-hover text-accent-primary-fg shadow-sm transition cursor-pointer border border-accent-primary"
            >
              <Plus className="w-4 h-4" />
              <span>+ Create Chart</span>
            </button>
          </>
        ) : (
          <span className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-sm bg-surface-panel text-text-muted border border-border-subtle">
            <Shield className="w-3.5 h-3.5 text-accent-primary" />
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
  const { modalRef } = useAccessibleModal({ isOpen, onClose });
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-chart-modal-title"
        className="bg-surface-panel border border-border-subtle rounded-sm shadow-2xl w-full max-w-md overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <h2 id="create-chart-modal-title" className="font-chancery text-base font-semibold text-text-primary">
            Create New Structure Chart
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-sm text-text-muted hover:text-text-primary transition cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="text-xs text-rose-800 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/50 p-2.5 rounded-sm">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="create-chart-title" className="block text-xs font-medium text-text-muted mb-1">
              Chart Title <span className="text-accent-primary">*</span>
            </label>
            <input
              id="create-chart-title"
              type="text"
              value={chartTitle}
              onChange={(e) => setChartTitle(e.target.value)}
              placeholder="e.g. Apex Dynasty Trust Structure"
              className="w-full text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary placeholder:text-text-dim focus:outline-none focus:ring-1 focus:ring-accent-primary focus:border-accent-primary"
              required
            />
          </div>

          <div>
            <label htmlFor="create-client-ref" className="block text-xs font-medium text-text-muted mb-1">
              Client Reference (Optional)
            </label>
            <input
              id="create-client-ref"
              type="text"
              value={clientReference}
              onChange={(e) => setClientReference(e.target.value)}
              placeholder="e.g. REF-APX-2026"
              className="w-full text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary placeholder:text-text-dim focus:outline-none focus:ring-1 focus:ring-accent-primary focus:border-accent-primary"
            />
          </div>

          <div>
            <label htmlFor="create-effective-date" className="block text-xs font-medium text-text-muted mb-1">
              Effective Date
            </label>
            <input
              id="create-effective-date"
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-surface-bg border border-border-strong rounded-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent-primary focus:border-accent-primary"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border-subtle">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-text-muted hover:text-text-primary transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-accent-primary-fg bg-accent-primary hover:bg-accent-primary-hover rounded-sm disabled:opacity-50 transition cursor-pointer border border-accent-primary"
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
  const { modalRef } = useAccessibleModal({ isOpen, onClose });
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-chart-modal-title"
        className="bg-surface-panel border border-rose-300 dark:border-rose-900/60 rounded-sm shadow-2xl w-full max-w-md p-6"
      >
        <h3 id="delete-chart-modal-title" className="font-chancery text-base font-semibold text-rose-700 dark:text-rose-400 mb-2">
          Delete Structure Chart
        </h3>
        <p className="text-xs text-text-muted mb-4 leading-relaxed">
          Are you sure you want to delete <span className="font-semibold text-text-primary">{chart.chartTitle}</span>?
          This action cannot be undone and will permanently remove all entities, relationships, and history.
        </p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs text-text-muted hover:text-text-primary transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleConfirm}
            className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-sm disabled:opacity-50 transition cursor-pointer"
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
  isLoading: boolean;
  onOpenChart: (chart: ChartSummaryItem) => void;
  onManageAccess: (chart: ChartSummaryItem) => void;
  onDeleteChart: (chart: ChartSummaryItem) => void;
}

const ChartTableRow: React.FC<ChartTableRowProps> = ({
  chart,
  isAdmin,
  isLoading,
  onOpenChart,
  onManageAccess,
  onDeleteChart,
}) => {
  const permissionBadge = (perm: string) => {
    const isRw = perm === 'READ_WRITE';
    return (
      <span
        className={`px-2 py-0.5 text-[11px] font-semibold rounded-sm ${
          isRw
            ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/50'
            : 'bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/50'
        }`}
      >
        {isRw ? 'Read/Write' : 'Read-Only'}
      </span>
    );
  };

  return (
    <tr
      onClick={() => !isLoading && onOpenChart(chart)}
      className={`border-b border-border-subtle transition cursor-pointer group ${
        isLoading
          ? 'bg-amber-50/70 dark:bg-amber-950/20 border-accent-primary/40 pointer-events-none'
          : 'hover:bg-surface-hover'
      }`}
    >
      <td className="px-5 py-4">
        <div className="font-semibold text-sm text-text-primary flex items-center gap-2 group-hover:text-accent-primary transition-colors">
          <FileSpreadsheet className="w-4 h-4 text-accent-primary flex-shrink-0" />
          <span>{chart.chartTitle}</span>
        </div>
        {chart.clientReference && (
          <div className="text-[11px] text-text-muted mt-0.5 font-mono">{chart.clientReference}</div>
        )}
      </td>
      <td className="px-5 py-4 text-xs text-text-muted font-tabular">{chart.effectiveDate}</td>
      <td className="px-5 py-4 text-xs text-text-muted font-tabular">{chart.entityCount} entities</td>
      <td className="px-5 py-4 text-xs text-text-dim font-mono">v{chart.version}</td>
      <td className="px-5 py-4">{permissionBadge(chart.permission)}</td>
      <td className="px-5 py-4 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={() => onOpenChart(chart)}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-accent-primary-fg bg-accent-primary hover:bg-accent-primary-hover disabled:opacity-80 rounded-sm transition cursor-pointer border border-accent-primary"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Decrypting...</span>
            </>
          ) : (
            <>
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Chart</span>
            </>
          )}
        </button>

        {isAdmin && (
          <>
            <button
              onClick={() => onManageAccess(chart)}
              disabled={isLoading}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-text-muted hover:text-text-primary bg-surface-panel hover:bg-surface-hover border border-border-subtle hover:border-accent-primary/50 rounded-sm transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-accent-primary" />
              <span>Access</span>
            </button>

            <button
              onClick={() => onDeleteChart(chart)}
              disabled={isLoading}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-300 dark:text-rose-400 dark:hover:text-rose-300 dark:bg-rose-950/20 dark:hover:bg-rose-950/40 dark:border-rose-900/50 rounded-sm transition cursor-pointer"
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

interface DashboardNavTabsProps {
  activeTab: DashboardTab;
  canAccessIngestion: boolean;
  onSelectTab: (tab: DashboardTab) => void;
}

const DashboardNavTabs: React.FC<DashboardNavTabsProps> = ({
  activeTab,
  canAccessIngestion,
  onSelectTab,
}) => {
  const tabStyle = (tab: DashboardTab) =>
    `inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-sm border transition cursor-pointer ${
      activeTab === tab
        ? 'bg-accent-primary text-accent-primary-fg border-accent-primary'
        : 'bg-surface-panel text-text-muted hover:text-text-primary border-border-subtle hover:bg-surface-hover'
    }`;

  return (
    <nav aria-label="Workspace sections" className="flex items-center gap-2 mb-6">
      <button
        type="button"
        onClick={() => onSelectTab('charts')}
        className={tabStyle('charts')}
      >
        <FileSpreadsheet className="w-3.5 h-3.5" />
        <span>Structure Charts</span>
      </button>
      <FeatureGate feature="docstore">
        <button
          type="button"
          onClick={() => onSelectTab('trust_vault')}
          className={tabStyle('trust_vault')}
        >
          <FolderLock className="w-3.5 h-3.5" />
          <span>Trust Vault</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('reference_library')}
          className={tabStyle('reference_library')}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Reference Library</span>
        </button>
        {canAccessIngestion && (
          <FeatureGate feature="rag_ingestion">
            <button
              type="button"
              onClick={() => onSelectTab('ingestion')}
              className={tabStyle('ingestion')}
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Ingestion</span>
            </button>
          </FeatureGate>
        )}
      </FeatureGate>
      <FeatureGate feature="rag_search">
        <button
          type="button"
          onClick={() => onSelectTab('research')}
          className={tabStyle('research')}
        >
          <Search className="w-3.5 h-3.5" />
          <span>Research</span>
        </button>
      </FeatureGate>
    </nav>
  );
};

interface ChartsSectionProps {
  charts: ChartSummaryItem[];
  isAdmin: boolean;
  adminCount: number;
  loadingChart: ChartSummaryItem | null;
  onOpenCreate: () => void;
  onOpenTeam: () => void;
  onOpenLlmConfig: () => void;
  onOpenChart: (chart: ChartSummaryItem) => void;
  onManageAccess: (chart: ChartSummaryItem) => void;
  onDeleteChart: (chart: ChartSummaryItem) => void;
}

const ChartsSection: React.FC<ChartsSectionProps> = ({
  charts,
  isAdmin,
  adminCount,
  loadingChart,
  onOpenCreate,
  onOpenTeam,
  onOpenLlmConfig,
  onOpenChart,
  onManageAccess,
  onDeleteChart,
}) => {
  return (
    <>
      <DashboardActionBar
        isAdmin={isAdmin}
        adminCount={adminCount}
        onOpenCreate={onOpenCreate}
        onOpenTeam={onOpenTeam}
        onOpenLlmConfig={onOpenLlmConfig}
      />

      {charts.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-border-subtle rounded-sm bg-surface-panel/50">
          <FileSpreadsheet className="w-12 h-12 text-text-dim mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-text-primary font-chancery">No structure charts found</h3>
          <p className="text-xs text-text-muted mt-1">
            {isAdmin
              ? 'Create your first fiduciary structure chart using the button above.'
              : 'No structure charts are currently assigned to your account.'}
          </p>
        </div>
      ) : (
        <div className="border border-border-subtle rounded-sm overflow-hidden bg-surface-panel shadow-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-card border-b border-border-subtle text-text-muted text-xs font-semibold uppercase tracking-wider">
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
                  isLoading={loadingChart?.id === c.id}
                  onOpenChart={onOpenChart}
                  onManageAccess={onManageAccess}
                  onDeleteChart={onDeleteChart}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
};

export const EnterpriseDashboard: React.FC = () => {
  const currentUser = useEnterpriseStore((state) => state.currentUser);
  const mfaStatus = useEnterpriseStore((state) => state.mfaStatus);
  const charts = useEnterpriseStore((state) => state.charts);
  const users = useEnterpriseStore((state) => state.users);
  const error = useEnterpriseStore((state) => state.error);
  const clearError = useEnterpriseStore((state) => state.clearError);

  const fetchCharts = useEnterpriseStore((state) => state.fetchCharts);
  const fetchUsers = useEnterpriseStore((state) => state.fetchUsers);
  const fetchMfaStatus = useEnterpriseStore((state) => state.fetchMfaStatus);
  const createChart = useEnterpriseStore((state) => state.createChart);
  const deleteChart = useEnterpriseStore((state) => state.deleteChart);
  const openChart = useEnterpriseStore((state) => state.openChart);
  const logout = useEnterpriseStore((state) => state.logout);

  const [activeTab, setActiveTab] = useState<DashboardTab>('charts');
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [isLlmConfigModalOpen, setIsLlmConfigModalOpen] = useState(false);
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [isBackupBannerDismissed, setIsBackupBannerDismissed] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [accessChart, setAccessChart] = useState<ChartSummaryItem | null>(null);
  const [deleteTargetChart, setDeleteTargetChart] = useState<ChartSummaryItem | null>(null);
  const [loadingChart, setLoadingChart] = useState<ChartSummaryItem | null>(null);

  const isAdmin = currentUser?.role === 'admin';
  const docstoreEnabled = useFeatureFlagsStore((state) => Boolean(state.flags.docstore));
  const ragIngestionEnabled = useFeatureFlagsStore((state) => Boolean(state.flags.rag_ingestion));
  const ragSearchEnabled = useFeatureFlagsStore((state) => Boolean(state.flags.rag_search));
  const trusts = useDocStore((state) => state.trusts);
  const loadTrusts = useDocStore((state) => state.loadTrusts);
  const pendingResearchScope = useKnowledgeStore((state) => state.pendingResearchScope);
  const setPendingResearchScope = useKnowledgeStore((state) => state.setPendingResearchScope);
  const setKnowledgeScope = useKnowledgeStore((state) => state.setScope);
  const hasWritableTrust = trusts.some((trust) => trust.permission === 'READ_WRITE');
  const canAccessIngestion = isAdmin || hasWritableTrust;
  const adminCount = users.filter((u) => u.role === 'admin' && u.status !== 'suspended').length;

  const handleOpenChart = async (chart: ChartSummaryItem) => {
    if (loadingChart) return;
    setLoadingChart(chart);
    try {
      await openChart(chart.id);
    } catch {
      // Errors are captured into enterprise store state
    } finally {
      setLoadingChart(null);
    }
  };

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
    void fetchMfaStatus();
  }, [fetchCharts, fetchUsers, fetchMfaStatus, isAdmin]);

  useEffect(() => {
    if (docstoreEnabled && ragIngestionEnabled && !isAdmin && trusts.length === 0) {
      void loadTrusts();
    }
  }, [docstoreEnabled, ragIngestionEnabled, isAdmin, trusts.length, loadTrusts]);

  useEffect(() => {
    if (pendingResearchScope && ragSearchEnabled) {
      setKnowledgeScope(pendingResearchScope, false);
      setActiveTab('research');
      setPendingResearchScope(null);
    }
  }, [pendingResearchScope, ragSearchEnabled, setKnowledgeScope, setPendingResearchScope]);

  return (
    <div className="h-screen w-screen flex flex-col bg-surface-bg text-text-primary font-sans overflow-hidden">
      <DashboardHeader
        currentUser={currentUser}
        onOpenSecurity={() => setIsSecurityModalOpen(true)}
        onLogout={logout}
      />

      <main className="flex-1 overflow-y-auto p-6 md:p-8 max-w-7xl mx-auto w-full">
        {mfaStatus?.authenticated_via_backup_code && !isBackupBannerDismissed && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 p-3 rounded-sm mb-6">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-amber-700 dark:text-amber-400 flex-shrink-0" />
              <span className="font-tabular">
                You signed in with an emergency backup code ({mfaStatus.backup_codes_remaining} of{' '}
                {mfaStatus.backup_codes_total} remaining). Set up a new authenticator device to restore full protection.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsSecurityModalOpen(true)}
                className="px-2.5 py-1 text-xs font-semibold rounded-sm bg-accent-primary hover:bg-accent-primary-hover text-accent-primary-fg transition cursor-pointer"
              >
                Set Up New Device
              </button>
              <button
                type="button"
                onClick={() => setIsBackupBannerDismissed(true)}
                aria-label="Dismiss backup code alert"
                className="text-amber-700 hover:text-amber-900 dark:text-amber-400 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        {error && (
          <div className="flex items-center justify-between gap-3 text-xs bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300 p-3 rounded-sm mb-6">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={clearError}
              className="text-rose-700 hover:text-rose-900 dark:text-rose-400 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {(docstoreEnabled || ragSearchEnabled) && (
          <DashboardNavTabs
            activeTab={activeTab}
            canAccessIngestion={canAccessIngestion}
            onSelectTab={setActiveTab}
          />
        )}

        {activeTab === 'charts' && (
          <ChartsSection
            charts={charts}
            isAdmin={isAdmin}
            adminCount={adminCount}
            loadingChart={loadingChart}
            onOpenCreate={() => setIsCreateModalOpen(true)}
            onOpenTeam={() => setIsTeamModalOpen(true)}
            onOpenLlmConfig={() => setIsLlmConfigModalOpen(true)}
            onOpenChart={handleOpenChart}
            onManageAccess={(chart) => setAccessChart(chart)}
            onDeleteChart={(chart) => setDeleteTargetChart(chart)}
          />
        )}

        {activeTab === 'trust_vault' && (
          <FeatureGate feature="docstore">
            <TrustWorkspaceView />
          </FeatureGate>
        )}

        {activeTab === 'reference_library' && (
          <FeatureGate feature="docstore">
            <AdminReferenceLibraryView />
          </FeatureGate>
        )}

        {activeTab === 'ingestion' && canAccessIngestion && (
          <FeatureGate feature="docstore">
            <FeatureGate feature="rag_ingestion">
              <DocumentIngestionView />
            </FeatureGate>
          </FeatureGate>
        )}

        {activeTab === 'research' && (
          <FeatureGate feature="rag_search">
            <KnowledgeResearchPage />
          </FeatureGate>
        )}
      </main>

      {/* Vault Loading Overlay */}
      {loadingChart && (
        <VaultLoadingOverlay chartTitle={loadingChart.chartTitle} />
      )}

      {/* Admin Team Modal */}
      <AdminTeamModal isOpen={isTeamModalOpen} onClose={() => setIsTeamModalOpen(false)} />

      {/* Admin LLM Config Modal */}
      <AdminLlmConfigModal
        isOpen={isLlmConfigModalOpen}
        onClose={() => setIsLlmConfigModalOpen(false)}
      />

      {/* Account Security Modal */}
      <AccountSecurityModal
        isOpen={isSecurityModalOpen}
        onClose={() => setIsSecurityModalOpen(false)}
      />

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
