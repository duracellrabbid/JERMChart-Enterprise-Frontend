/**
 * Cloud Editor Workspace wrapping the client App submodule.
 * Injects dashboard return controls, cloud save with optimistic concurrency,
 * and RBAC settings (read-only enforcement and admin-only JSON backup).
 * Strictly adheres to Rule 4 (cognitive complexity < 15) and Rule 5 (ReDoS-free).
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowLeft, BookOpen, Shield, AlertTriangle, X } from 'lucide-react';
import ClientApp from '@client/App';
import type { EnterpriseOcrAdapter } from '@client/services/ai/aiConfig';
import { useStructureStore } from '@client/store/useStructureStore';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import { useDocStore } from '../../store/useDocStore';
import { useFeatureFlagsStore } from '../../store/useFeatureFlagsStore';
import { useKnowledgeStore } from '../../store/useKnowledgeStore';
import * as enterpriseApi from '../../services/enterpriseApi';
import type { EnterpriseLlmStatus } from '../../types/enterprise';
import { FeatureGate } from '../common/FeatureGate';
import { useAccessibleModal } from '../common/useAccessibleModal';
import { VaultLoadingOverlay } from '../common/VaultLoadingOverlay';
import { ChartKnowledgePane } from '../knowledge/ChartKnowledgePane';

interface ConflictModalProps {
  isOpen: boolean;
  onReloadCloud: () => void;
  onKeepLocal: () => void;
}

const ConflictModal: React.FC<ConflictModalProps> = ({
  isOpen,
  onReloadCloud,
  onKeepLocal,
}) => {
  const { modalRef } = useAccessibleModal({ isOpen, onClose: onKeepLocal });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="conflict-modal-title"
        className="bg-surface-panel border border-amber-400 dark:border-amber-700/70 rounded-sm shadow-2xl w-full max-w-lg p-6"
      >
        <div className="flex items-center gap-3 text-amber-700 dark:text-amber-400 mb-3">
          <AlertTriangle className="w-6 h-6 flex-shrink-0" />
          <h3 id="conflict-modal-title" className="font-chancery text-base font-bold text-text-primary">
            Version Conflict Detected
          </h3>
        </div>

        <p className="text-xs text-text-muted leading-relaxed mb-4">
          Another user has saved a newer version of this chart (CHART_VERSION_CONFLICT).
          Your local changes conflict with the latest cloud version. You can either reload the latest
          cloud version, or keep your local state to export your work (Excel, PDF, or PowerPoint).
        </p>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border-subtle">
          <button
            type="button"
            onClick={onKeepLocal}
            className="px-4 py-2 text-xs font-medium text-text-muted hover:text-text-primary bg-surface-card hover:bg-surface-hover rounded-sm border border-border-subtle transition cursor-pointer"
          >
            Keep Local State
          </button>
          <button
            type="button"
            onClick={onReloadCloud}
            className="px-4 py-2 text-xs font-semibold text-accent-primary-fg bg-accent-primary hover:bg-accent-primary-hover rounded-sm transition cursor-pointer border border-accent-primary"
          >
            Reload Cloud Version
          </button>
        </div>
      </div>
    </div>
  );
};

interface UnsavedChangesModalProps {
  isOpen: boolean;
  onCancel: () => void;
  onConfirmDiscard: () => void;
}

const UnsavedChangesModal: React.FC<UnsavedChangesModalProps> = ({
  isOpen,
  onCancel,
  onConfirmDiscard,
}) => {
  const { modalRef } = useAccessibleModal({ isOpen, onClose: onCancel });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="unsaved-changes-title"
        className="bg-surface-panel border border-border-subtle rounded-sm shadow-2xl w-full max-w-md p-6"
      >
        <h3 id="unsaved-changes-title" className="font-chancery text-base font-bold text-text-primary mb-2">
          Unsaved Changes
        </h3>
        <p className="text-xs text-text-muted mb-4 leading-relaxed">
          You have unsaved changes that will be lost if you return to the dashboard.
          Are you sure you want to discard your changes?
        </p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-text-muted hover:text-text-primary transition cursor-pointer"
          >
            Keep Editing
          </button>
          <button
            type="button"
            onClick={onConfirmDiscard}
            className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-sm transition cursor-pointer"
          >
            Discard Changes
          </button>
        </div>
      </div>
    </div>
  );
};

function wipeStructureWorkspace(preserveReadOnly: boolean): void {
  const prevReadOnly = useStructureStore.getState().isReadOnly;
  useStructureStore.setState({ isReadOnly: false });
  useStructureStore.getState().clearCanvas();
  useStructureStore.setState({
    undoHistory: [],
    redoHistory: [],
    undoSnapshot: null,
    ocrReviewState: null,
    isReadOnly: preserveReadOnly ? prevReadOnly : false,
  });
}

export const EnterpriseChartWorkspace: React.FC = () => {
  const currentUser = useEnterpriseStore((state) => state.currentUser);
  const activeChartId = useEnterpriseStore((state) => state.activeChartId);
  const activeTrustId = useEnterpriseStore((state) => state.activeTrustId);
  const charts = useEnterpriseStore((state) => state.charts);
  const activeVersion = useEnterpriseStore((state) => state.activeVersion);
  const activePermission = useEnterpriseStore((state) => state.activePermission);
  const activeChartData = useEnterpriseStore((state) => state.activeChartData);
  const setActiveChart = useEnterpriseStore((state) => state.setActiveChart);
  const saveActiveChart = useEnterpriseStore((state) => state.saveActiveChart);
  const openChart = useEnterpriseStore((state) => state.openChart);

  const trusts = useDocStore((state) => state.trusts);
  const loadTrusts = useDocStore((state) => state.loadTrusts);
  const ragSearchEnabled = useFeatureFlagsStore((state) => Boolean(state.flags.rag_search));

  const metadata = useStructureStore((state) => state.metadata);
  const entities = useStructureStore((state) => state.entities);
  const relationships = useStructureStore((state) => state.relationships);
  const loadStructure = useStructureStore((state) => state.loadStructure);
  const setReadOnly = useStructureStore((state) => state.setReadOnly);
  const setAllowJsonBackup = useStructureStore((state) => state.setAllowJsonBackup);

  const [savedSnapshot, setSavedSnapshot] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [isWorkspaceLoading, setIsWorkspaceLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showConflictModal, setShowConflictModal] = useState(false);
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [llmStatus, setLlmStatus] = useState<EnterpriseLlmStatus | null>(null);
  const [fetchedTrustId, setFetchedTrustId] = useState<string | null>(null);
  const [isKnowledgeOpen, setIsKnowledgeOpen] = useState(false);
  const isMountedRef = useRef(false);

  // Fetch Enterprise Vision OCR status on mount
  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const status = await enterpriseApi.getLlmConfigStatus();
        setLlmStatus(status);
      } catch {
        // Fallback or unconfigured state is handled gracefully
      }
    };
    void fetchStatus();
  }, []);

  // Sync permissions and backup policy
  useEffect(() => {
    const isReadOnly = activePermission === 'READ_ONLY';
    const allowJson = currentUser?.role === 'admin';
    setReadOnly(isReadOnly);
    setAllowJsonBackup(allowJson);
  }, [activePermission, currentUser, setReadOnly, setAllowJsonBackup]);

  const applyChartToCanvas = useCallback(
    (chartPayload: any) => {
      const wasReadOnly = useStructureStore.getState().isReadOnly;
      if (wasReadOnly) {
        useStructureStore.setState({ isReadOnly: false });
      }
      loadStructure(chartPayload);
      useStructureStore.setState({
        undoHistory: [],
        redoHistory: [],
        undoSnapshot: null,
        ocrReviewState: null,
        isReadOnly: wasReadOnly,
      });
      const snap = JSON.stringify({
        metadata: chartPayload.metadata,
        entities: chartPayload.entities,
        relationships: chartPayload.relationships,
      });
      setSavedSnapshot(snap);
    },
    [loadStructure]
  );

  // Load structure on initial mount if active chart is present
  const loadChartData = useCallback(
    async (chartId: string) => {
      wipeStructureWorkspace(true);
      setIsWorkspaceLoading(true);
      setLoadError(null);
      try {
        const data = await enterpriseApi.getChart(chartId);
        if (data.trust_id) {
          setFetchedTrustId(data.trust_id);
        }
        applyChartToCanvas(data.chart);
      } catch (err: unknown) {
        setLoadError(
          err instanceof Error && err.message ? err.message : 'Failed to load chart data.'
        );
      } finally {
        setIsWorkspaceLoading(false);
      }
    },
    [applyChartToCanvas]
  );

  useEffect(() => {
    if (!isMountedRef.current && activeChartId) {
      isMountedRef.current = true;
      if (activeChartData) {
        applyChartToCanvas(activeChartData);
      } else {
        void loadChartData(activeChartId);
      }
    }
  }, [activeChartId, activeChartData, applyChartToCanvas, loadChartData]);

  useEffect(() => {
    if (isKnowledgeOpen && ragSearchEnabled && trusts.length === 0) {
      void loadTrusts();
    }
  }, [isKnowledgeOpen, ragSearchEnabled, trusts.length, loadTrusts]);

  const activeChartTrustId =
    activeTrustId ?? fetchedTrustId ?? charts.find((c) => c.id === activeChartId)?.trust_id ?? null;
  const activeChartTrustName = trusts.find((t) => t.id === activeChartTrustId)?.name;

  const handleExpandKnowledgeToStandalone = () => {
    useKnowledgeStore.getState().setPendingResearchScope(activeChartTrustId || 'ORG_REFERENCE');
    handleBackToDashboard();
  };

  // Determine dirty state (READ_ONLY charts cannot be mutated or saved)
  const isReadOnly = activePermission === 'READ_ONLY';
  const currentSnapshot = JSON.stringify({ metadata, entities, relationships });
  const hasUnsavedChanges = !isReadOnly && savedSnapshot !== '' && currentSnapshot !== savedSnapshot;

  const handleBackToDashboard = () => {
    if (hasUnsavedChanges) {
      setShowDiscardModal(true);
    } else {
      wipeStructureWorkspace(false);
      setActiveChart(null, null, null);
    }
  };

  const handleCancelDiscard = () => {
    setShowDiscardModal(false);
    useKnowledgeStore.getState().setPendingResearchScope(null);
  };

  const handleConfirmDiscard = () => {
    setShowDiscardModal(false);
    wipeStructureWorkspace(false);
    setActiveChart(null, null, null);
  };

  const handleSaveToCloud = async () => {
    setIsSaving(true);
    try {
      await saveActiveChart({ metadata, entities, relationships });
      setSavedSnapshot(currentSnapshot);
    } catch (err: any) {
      const isConflict =
        err?.status === 409 ||
        err?.detail?.includes('CONFLICT') ||
        err?.message?.includes('CONFLICT');
      if (isConflict) {
        setShowConflictModal(true);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleReloadCloud = async () => {
    try {
      const fresh = await openChart(activeChartId!);
      applyChartToCanvas(fresh.chart);
    } finally {
      setShowConflictModal(false);
    }
  };

  // Header Left Slot: Back to dashboard
  const headerLeftSlot = (
    <button
      onClick={handleBackToDashboard}
      title="Back to Dashboard"
      className="inline-flex items-center justify-center gap-1.5 h-8 px-2.5 bg-surface-card hover:bg-surface-hover text-text-primary text-xs font-medium rounded-sm border border-border-subtle hover:border-accent-primary/50 whitespace-nowrap shrink-0 transition cursor-pointer"
    >
      <ArrowLeft className="w-3.5 h-3.5 text-accent-primary shrink-0" />
      <span>Back to Dashboard</span>
    </button>
  );

  // Header Right Slot: Knowledge Toggle, Permission Badge & Save Button
  const versionLabel = activeVersion ?? 1;
  const headerRightSlot = (
    <div className="flex items-center gap-2 shrink-0">
      <FeatureGate feature="rag_search">
        <button
          type="button"
          onClick={() => setIsKnowledgeOpen((prev) => !prev)}
          aria-pressed={isKnowledgeOpen}
          className={`inline-flex items-center justify-center gap-1.5 h-8 px-2.5 text-xs font-semibold rounded-sm border whitespace-nowrap shrink-0 transition cursor-pointer ${
            isKnowledgeOpen
              ? 'bg-accent-primary text-accent-primary-fg border-accent-primary'
              : 'bg-surface-card hover:bg-surface-hover text-text-primary border-border-subtle hover:border-accent-primary/50'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span>Knowledge</span>
        </button>
      </FeatureGate>

      <span
        className={`inline-flex items-center justify-center gap-1.5 h-8 px-2.5 text-xs font-semibold rounded-sm whitespace-nowrap shrink-0 ${
          isReadOnly
            ? 'bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/60'
            : 'bg-emerald-50 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/60'
        }`}
      >
        <Shield className="w-3.5 h-3.5 shrink-0" />
        <span>{isReadOnly ? 'Read-Only' : 'Read/Write'}</span>
      </span>

      {!isReadOnly && (
        <button
          onClick={handleSaveToCloud}
          disabled={!hasUnsavedChanges || isSaving}
          title={`Save to Cloud (v${versionLabel}) · Vault Commit`}
          className="inline-flex items-center justify-center gap-1.5 h-8 px-3 bg-accent-primary hover:bg-accent-primary-hover disabled:opacity-40 disabled:cursor-not-allowed text-accent-primary-fg font-semibold text-xs rounded-sm shadow-sm whitespace-nowrap shrink-0 transition cursor-pointer border border-accent-primary"
        >
          <Shield className="w-3.5 h-3.5 shrink-0" />
          <span>{isSaving ? 'Committing...' : `Save to Cloud (v${versionLabel})`}</span>
        </button>
      )}
    </div>
  );

  // Enterprise OCR Adapter
  const enterpriseOcr: EnterpriseOcrAdapter = {
    status: llmStatus
      ? {
          geminiConfigured: llmStatus.gemini_configured,
          ollamaConfigured: llmStatus.ollama_configured,
          geminiModel: llmStatus.gemini_model,
          ollamaModel: llmStatus.ollama_model,
          defaultProvider: llmStatus.default_provider,
        }
      : null,
    onAnalyzeImage: async (base64Image, mimeType, provider, signal) => {
      const resp = await enterpriseApi.analyzeOcrImage(
        {
          image_base64: base64Image,
          mime_type: mimeType,
          provider,
        },
        signal
      );
      return {
        raw_json:
          typeof resp.raw_json === 'string'
            ? resp.raw_json
            : JSON.stringify(resp.raw_json),
      };
    },
  };

  return (
    <div className="h-screen w-screen flex flex-row overflow-hidden relative">
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        {loadError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs bg-rose-50 dark:bg-rose-950/50 border-b border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300 shrink-0"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => setLoadError(null)}
              aria-label="Dismiss chart load error"
              className="text-rose-700 hover:text-rose-900 dark:text-rose-300 dark:hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <ClientApp
          headerLeftSlot={headerLeftSlot}
          headerRightSlot={headerRightSlot}
          hideSettingsButton={true}
          enterpriseOcr={enterpriseOcr}
        />
      </div>

      <FeatureGate feature="rag_search">
        <ChartKnowledgePane
          isOpen={isKnowledgeOpen}
          trustId={activeChartTrustId}
          trustName={activeChartTrustName}
          permission={activePermission || 'READ_ONLY'}
          onClose={() => setIsKnowledgeOpen(false)}
          onExpandToStandalone={handleExpandKnowledgeToStandalone}
        />
      </FeatureGate>

      {!activeChartData && isWorkspaceLoading && (
        <VaultLoadingOverlay subtitle="Initializing structure canvas..." />
      )}

      <ConflictModal
        isOpen={showConflictModal}
        onReloadCloud={handleReloadCloud}
        onKeepLocal={() => setShowConflictModal(false)}
      />

      <UnsavedChangesModal
        isOpen={showDiscardModal}
        onCancel={handleCancelDiscard}
        onConfirmDiscard={handleConfirmDiscard}
      />
    </div>
  );
};
