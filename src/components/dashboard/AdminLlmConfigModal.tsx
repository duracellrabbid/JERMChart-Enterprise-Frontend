/**
 * Enterprise Admin LLM Configuration Modal.
 * Allows Organization Admins to configure Google Gemini and remote Ollama
 * settings, test connections, and fetch vision-capable models.
 * Strictly adheres to:
 * - Rule 4 (cognitive complexity < 15 per function/component)
 * - Rule 5 (linear URL validation)
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Cpu,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Sparkles,
  Server,
  Key,
} from 'lucide-react';
import { useAccessibleModal } from '../common/useAccessibleModal';
import * as enterpriseApi from '../../services/enterpriseApi';
import { validateEnterpriseOllamaUrl } from '../../utils/ollamaUrlValidation';
import type {
  EnterpriseLlmProvider,
  EnterpriseLlmConfig,
  EnterpriseOllamaModelItem,
} from '../../types/enterprise';

export interface AdminLlmConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export const GEMINI_MODEL_OPTIONS = [
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Recommended · Fast Vision)' },
  { id: 'gemini-3.7-flash', label: 'Gemini 3.7 Flash (Stable Hybrid)' },
  { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash (Predecessor Flash)' },
  { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro (Deep Reasoning)' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Complex Reasoning)' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (General Purpose)' },
];

export const FALLBACK_OLLAMA_MODELS: EnterpriseOllamaModelItem[] = [
  { name: 'llama3.2-vision:latest', is_vision_capable: true, size: 7900000000 },
  { name: 'minicpm-v:latest', is_vision_capable: true, size: 5500000000 },
  { name: 'qwen2.5-vl:latest', is_vision_capable: true, size: 8100000000 },
];

// --- Subcomponents keeping cognitive complexity < 15 ---

interface ProviderSelectorProps {
  defaultProvider: EnterpriseLlmProvider;
  onChange: (provider: EnterpriseLlmProvider) => void;
}

export const ProviderSelectorSection: React.FC<ProviderSelectorProps> = ({
  defaultProvider,
  onChange,
}) => (
  <div className="mb-6 p-4 rounded-sm bg-surface-bg border border-border-subtle">
    <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
      Default Organization Provider
    </label>
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        onClick={() => onChange('gemini')}
        className={`flex items-center gap-2 p-3 rounded-sm border text-left transition cursor-pointer ${
          defaultProvider === 'gemini'
            ? 'bg-amber-50 border-amber-500 text-amber-900 dark:bg-amber-950/40 dark:border-amber-500 dark:text-amber-200'
            : 'bg-surface-panel border-border-subtle text-text-muted hover:text-text-primary hover:border-border-strong'
        }`}
      >
        <Sparkles className="w-4 h-4 text-accent-primary flex-shrink-0" />
        <div>
          <div className="text-xs font-semibold">Google Gemini</div>
          <div className="text-[11px] opacity-75">Cloud Multimodal Vision</div>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onChange('ollama')}
        className={`flex items-center gap-2 p-3 rounded-sm border text-left transition cursor-pointer ${
          defaultProvider === 'ollama'
            ? 'bg-amber-50 border-amber-500 text-amber-900 dark:bg-amber-950/40 dark:border-amber-500 dark:text-amber-200'
            : 'bg-surface-panel border-border-subtle text-text-muted hover:text-text-primary hover:border-border-strong'
        }`}
      >
        <Server className="w-4 h-4 text-accent-primary flex-shrink-0" />
        <div>
          <div className="text-xs font-semibold">Enterprise Ollama</div>
          <div className="text-[11px] opacity-75">Self-Hosted Vision Nodes</div>
        </div>
      </button>
    </div>
  </div>
);

interface GeminiConfigSectionProps {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  apiKey: string;
  onApiKeyChange: (key: string) => void;
  isKeyConfigured: boolean;
  maskedKey?: string | null;
  model: string;
  onModelChange: (model: string) => void;
  onTest: () => void;
  isTesting: boolean;
}

export const GeminiConfigSection: React.FC<GeminiConfigSectionProps> = ({
  enabled,
  onToggle,
  apiKey,
  onApiKeyChange,
  isKeyConfigured,
  maskedKey,
  model,
  onModelChange,
  onTest,
  isTesting,
}) => (
  <div className="mb-6 p-4 rounded-sm bg-surface-panel border border-border-subtle">
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-accent-primary" />
        <h4 className="text-xs font-bold text-text-primary uppercase tracking-wide">
          Google Gemini Configuration
        </h4>
      </div>
      <label className="flex items-center gap-2 cursor-pointer text-xs text-text-muted">
        <span>Enable Gemini</span>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => onToggle(e.target.checked)}
          className="rounded-sm border-border-strong text-accent-primary focus:ring-accent-primary"
        />
      </label>
    </div>

    {enabled && (
      <div className="space-y-4 pt-2 border-t border-border-subtle">
        <div>
          <label className="block text-xs font-medium text-text-muted mb-1">
            Gemini Vision Model
          </label>
          <select
            value={model}
            onChange={(e) => onModelChange(e.target.value)}
            className="w-full bg-surface-bg border border-border-strong rounded-sm px-3 py-2 text-xs text-text-primary focus:outline-hidden focus:border-accent-primary"
          >
            {GEMINI_MODEL_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-text-muted mb-1">
            Gemini API Key
          </label>
          <div className="relative">
            <input
              type="password"
              value={apiKey}
              onChange={(e) => onApiKeyChange(e.target.value)}
              placeholder={
                isKeyConfigured
                  ? `Configured (${maskedKey}) - leave blank to keep`
                  : 'Enter AI Studio API Key'
              }
              className="w-full bg-surface-bg border border-border-strong rounded-sm px-3 py-2 text-xs text-text-primary placeholder:text-text-dim focus:outline-hidden focus:border-accent-primary font-mono"
            />
            <Key className="w-3.5 h-3.5 text-text-dim absolute right-3 top-2.5" />
          </div>
          <p className="text-[11px] text-text-dim mt-1">
            Keys are envelope-encrypted using AES-256-GCM via the tenant KMS provider.
          </p>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onTest}
            disabled={isTesting || (!apiKey && !isKeyConfigured)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-sm border border-border-subtle bg-surface-card hover:bg-surface-hover text-text-muted hover:text-text-primary disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {isTesting && <RefreshCw className="w-3.5 h-3.5 animate-spin text-accent-primary" />}
            <span>Test Gemini Connection</span>
          </button>
        </div>
      </div>
    )}
  </div>
);

interface OllamaConfigSectionProps {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  url: string;
  onUrlChange: (url: string) => void;
  urlError?: string;
  model: string;
  onModelChange: (model: string) => void;
  availableModels: EnterpriseOllamaModelItem[];
  onFetchModels: () => void;
  isFetchingModels: boolean;
  onTest: () => void;
  isTesting: boolean;
}

export const OllamaConfigSection: React.FC<OllamaConfigSectionProps> = ({
  enabled,
  onToggle,
  url,
  onUrlChange,
  urlError,
  model,
  onModelChange,
  availableModels,
  onFetchModels,
  isFetchingModels,
  onTest,
  isTesting,
}) => (
  <div className="mb-6 p-4 rounded-sm bg-surface-panel border border-border-subtle">
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <Server className="w-4 h-4 text-accent-primary" />
        <h4 className="text-xs font-bold text-text-primary uppercase tracking-wide">
          Enterprise Ollama Configuration
        </h4>
      </div>
      <label className="flex items-center gap-2 cursor-pointer text-xs text-text-muted">
        <span>Enable Ollama</span>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => onToggle(e.target.checked)}
          className="rounded-sm border-border-strong text-accent-primary focus:ring-accent-primary"
        />
      </label>
    </div>

    {enabled && (
      <div className="space-y-4 pt-2 border-t border-border-subtle">
        <div>
          <label className="block text-xs font-medium text-text-muted mb-1">
            Ollama Server Base URL
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={url}
              onChange={(e) => onUrlChange(e.target.value)}
              placeholder="https://ollama.corp.internal:11434"
              className={`flex-1 bg-surface-bg border rounded-sm px-3 py-2 text-xs text-text-primary placeholder:text-text-dim focus:outline-hidden font-mono ${
                urlError ? 'border-rose-500 focus:border-rose-500' : 'border-border-strong focus:border-accent-primary'
              }`}
            />
            <button
              type="button"
              onClick={onFetchModels}
              disabled={isFetchingModels || Boolean(urlError) || !url.trim()}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-sm border border-border-subtle bg-surface-card hover:bg-surface-hover text-text-muted hover:text-text-primary disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer flex-shrink-0"
            >
              {isFetchingModels && <RefreshCw className="w-3.5 h-3.5 animate-spin text-accent-primary" />}
              <span>Fetch Models</span>
            </button>
          </div>
          {urlError ? (
            <p className="text-[11px] text-rose-700 dark:text-rose-400 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3 h-3 flex-shrink-0" />
              <span>{urlError}</span>
            </p>
          ) : (
            <p className="text-[11px] text-text-dim mt-1">
              Must be an enterprise-routable HTTP(S) endpoint. Loopback (localhost, 127.0.0.1) is blocked.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="ollama-model-select" className="block text-xs font-medium text-text-muted mb-1">
            Vision OCR Model
          </label>
          {availableModels.length > 0 ? (
            <select
              id="ollama-model-select"
              aria-label="Vision OCR Model"
              value={model}
              onChange={(e) => onModelChange(e.target.value)}
              className="w-full bg-surface-bg border border-border-strong rounded-sm px-3 py-2 text-xs text-text-primary focus:outline-hidden focus:border-accent-primary"
            >
              <option value="">-- Select Vision Model --</option>
              {availableModels.map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name} {m.is_vision_capable ? '(Vision Capable)' : '(Non-Vision)'}
                </option>
              ))}
            </select>
          ) : (
            <input
              id="ollama-model-select"
              aria-label="Vision OCR Model"
              type="text"
              value={model}
              onChange={(e) => onModelChange(e.target.value)}
              placeholder="e.g. llama3.2-vision:latest"
              className="w-full bg-surface-bg border border-border-strong rounded-sm px-3 py-2 text-xs text-text-primary placeholder:text-text-dim focus:outline-hidden focus:border-accent-primary font-mono"
            />
          )}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onTest}
            disabled={isTesting || Boolean(urlError) || !url.trim() || !model.trim()}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-sm border border-border-subtle bg-surface-card hover:bg-surface-hover text-text-muted hover:text-text-primary disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {isTesting && <RefreshCw className="w-3.5 h-3.5 animate-spin text-accent-primary" />}
            <span>Test Ollama Connection</span>
          </button>
        </div>
      </div>
    )}
  </div>
);

export const AdminLlmConfigModal: React.FC<AdminLlmConfigModalProps> = ({
  isOpen,
  onClose,
  onSaved,
}) => {
  const { modalRef } = useAccessibleModal({ isOpen, onClose });

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form State
  const [defaultProvider, setDefaultProvider] = useState<EnterpriseLlmProvider>('gemini');
  const [geminiEnabled, setGeminiEnabled] = useState(false);
  const [geminiModel, setGeminiModel] = useState('gemini-3.8-flash');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [isGeminiKeyConfigured, setIsGeminiKeyConfigured] = useState(false);
  const [geminiKeyMasked, setGeminiKeyMasked] = useState<string | null>(null);
  const [isTestingGemini, setIsTestingGemini] = useState(false);

  const [ollamaEnabled, setOllamaEnabled] = useState(false);
  const [ollamaUrl, setOllamaUrl] = useState('');
  const [ollamaUrlError, setOllamaUrlError] = useState<string | undefined>(undefined);
  const [ollamaModel, setOllamaModel] = useState('');
  const [ollamaModels, setOllamaModels] = useState<EnterpriseOllamaModelItem[]>([]);
  const [isFetchingOllamaModels, setIsFetchingOllamaModels] = useState(false);
  const [isTestingOllama, setIsTestingOllama] = useState(false);

  const handleOllamaUrlChange = (newUrl: string) => {
    setOllamaUrl(newUrl);
    if (!newUrl.trim()) {
      setOllamaUrlError(undefined);
      return;
    }
    const val = validateEnterpriseOllamaUrl(newUrl);
    setOllamaUrlError(val.isValid ? undefined : val.error);
  };

  const populateConfig = useCallback((cfg: EnterpriseLlmConfig) => {
    setDefaultProvider(cfg.default_provider);
    setGeminiEnabled(Boolean(cfg.gemini_enabled));
    setGeminiModel(cfg.gemini_model);
    setIsGeminiKeyConfigured(Boolean(cfg.gemini_api_key_configured));
    setGeminiKeyMasked(cfg.gemini_api_key_masked ?? null);
    setOllamaEnabled(Boolean(cfg.ollama_enabled));
    setOllamaUrl(cfg.ollama_url || '');
    setOllamaModel(cfg.ollama_model || '');
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const loadConfig = async () => {
      setIsLoading(true);
      setStatusMessage(null);
      try {
        const cfg = await enterpriseApi.getLlmConfig();
        populateConfig(cfg);
      } catch (err: any) {
        setStatusMessage({ type: 'error', text: err?.message });
      } finally {
        setIsLoading(false);
      }
    };
    void loadConfig();
  }, [isOpen, populateConfig]);

  const handleTestGemini = async () => {
    setIsTestingGemini(true);
    setStatusMessage(null);
    try {
      const res = await enterpriseApi.testEnterpriseLlmConnection({
        provider: 'gemini',
        gemini_api_key: geminiApiKey.trim() || undefined,
        gemini_model: geminiModel,
      });
      setStatusMessage({ type: res.success ? 'success' : 'error', text: res.message });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message });
    } finally {
      setIsTestingGemini(false);
    }
  };

  const handleFetchOllamaModels = async () => {
    setIsFetchingOllamaModels(true);
    setStatusMessage(null);
    try {
      const trimmedUrl = ollamaUrl.trim();
      const models = await enterpriseApi.fetchEnterpriseOllamaModels(trimmedUrl);
      setOllamaModels(models);
      if (models.length > 0) {
        const visionCandidate = models.find((m) => m.is_vision_capable);
        setOllamaModel(visionCandidate ? visionCandidate.name : models[0].name);
      }
      setStatusMessage({
        type: 'success',
        text: `Successfully discovered ${models.length} model(s) from Ollama cluster`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message });
    } finally {
      setIsFetchingOllamaModels(false);
    }
  };

  const handleTestOllama = async () => {
    setIsTestingOllama(true);
    setStatusMessage(null);
    try {
      const res = await enterpriseApi.testEnterpriseLlmConnection({
        provider: 'ollama',
        ollama_url: ollamaUrl.trim(),
        ollama_model: ollamaModel.trim(),
      });
      setStatusMessage({ type: res.success ? 'success' : 'error', text: res.message });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message });
    } finally {
      setIsTestingOllama(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ollamaEnabled && ollamaUrlError) {
      setStatusMessage({ type: 'error', text: 'Please resolve Ollama URL errors before saving' });
      return;
    }

    setIsSaving(true);
    setStatusMessage(null);
    try {
      await enterpriseApi.updateLlmConfig({
        default_provider: defaultProvider,
        gemini_enabled: geminiEnabled,
        gemini_model: geminiModel,
        gemini_api_key: geminiApiKey.trim() || undefined,
        ollama_enabled: ollamaEnabled,
        ollama_url: ollamaUrl.trim() || undefined,
        ollama_model: ollamaModel.trim() || undefined,
      });
      setStatusMessage({ type: 'success', text: 'LLM and Vision OCR configuration saved securely' });
      onSaved?.();
      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message });
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="llm-config-modal-title"
        className="bg-surface-bg border border-border-subtle rounded-sm shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between bg-surface-panel flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-5 h-5 text-accent-primary" />
            <div>
              <h3 id="llm-config-modal-title" className="font-chancery text-base font-bold text-text-primary">
                Enterprise AI & Vision OCR Configuration
              </h3>
              <p className="text-[11px] text-text-muted">
                Manage organization-wide multimodal vision models and KMS-encrypted credentials
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-text-muted hover:text-text-primary transition cursor-pointer p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-text-muted gap-2">
              <RefreshCw className="w-5 h-5 animate-spin text-accent-primary" />
              <span className="text-xs">Loading enterprise configuration...</span>
            </div>
          ) : (
            <>
              {statusMessage && (
                <div
                  className={`p-3 rounded-sm text-xs flex items-center gap-2 ${
                    statusMessage.type === 'success'
                      ? 'bg-emerald-50 border border-emerald-300 text-emerald-800 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-50 border border-rose-300 text-rose-800 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-300'
                  }`}
                >
                  {statusMessage.type === 'success' ? (
                    <CheckCircle className="w-4 h-4 flex-shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  )}
                  <span>{statusMessage.text}</span>
                </div>
              )}

              <ProviderSelectorSection
                defaultProvider={defaultProvider}
                onChange={setDefaultProvider}
              />

              <GeminiConfigSection
                enabled={geminiEnabled}
                onToggle={setGeminiEnabled}
                apiKey={geminiApiKey}
                onApiKeyChange={setGeminiApiKey}
                isKeyConfigured={isGeminiKeyConfigured}
                maskedKey={geminiKeyMasked}
                model={geminiModel}
                onModelChange={setGeminiModel}
                onTest={handleTestGemini}
                isTesting={isTestingGemini}
              />

              <OllamaConfigSection
                enabled={ollamaEnabled}
                onToggle={setOllamaEnabled}
                url={ollamaUrl}
                onUrlChange={handleOllamaUrlChange}
                urlError={ollamaUrlError}
                model={ollamaModel}
                onModelChange={setOllamaModel}
                availableModels={ollamaModels}
                onFetchModels={handleFetchOllamaModels}
                isFetchingModels={isFetchingOllamaModels}
                onTest={handleTestOllama}
                isTesting={isTestingOllama}
              />
            </>
          )}

          {/* Footer Actions */}
          <div className="pt-4 border-t border-border-subtle flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 text-xs font-medium text-text-muted hover:text-text-primary bg-surface-panel hover:bg-surface-hover rounded-sm border border-border-subtle transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || isLoading}
              className="flex items-center gap-2 px-5 py-2 text-xs font-semibold text-accent-primary-fg bg-accent-primary hover:bg-accent-primary-hover disabled:opacity-40 disabled:cursor-not-allowed rounded-sm border border-accent-primary shadow-sm transition cursor-pointer"
            >
              {isSaving && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSaving ? 'Encrypting & Saving...' : 'Save Configuration'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
