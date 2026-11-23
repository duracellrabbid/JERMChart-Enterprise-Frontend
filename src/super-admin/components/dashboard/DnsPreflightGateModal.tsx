import React from 'react';
import { X, Globe, ArrowRight, ShieldCheck } from 'lucide-react';

export interface DnsPreflightGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectNo: () => void;
  onSelectYes: () => void;
}

export const DnsPreflightGateModal: React.FC<DnsPreflightGateModalProps> = ({
  isOpen,
  onClose,
  onSelectNo,
  onSelectYes,
}) => {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dns-preflight-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-sm border border-border-subtle bg-surface-panel p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-border-subtle pb-3">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-accent-primary" />
            <h2 id="dns-preflight-title" className="font-chancery text-base font-semibold text-text-primary">
              Enterprise DNS Configuration Check
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer text-text-muted hover:text-text-primary"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="rounded-sm border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200/90 leading-relaxed">
            <div className="flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-accent-primary shrink-0 mt-0.5" />
              <p>
                Enterprise onboarding requires authoritative domain ownership proof. Has the enterprise IT team already configured their DNS TXT verification record?
              </p>
            </div>
          </div>

          <p className="text-xs text-text-muted">
            If the record is not yet published, you can generate the exact DNS TXT parameters to provide to their IT administrator offline before proceeding.
          </p>

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={onSelectYes}
              className="flex items-center justify-between rounded-sm bg-accent-primary px-4 py-2.5 text-xs font-semibold text-accent-primary-fg hover:bg-accent-primary-hover cursor-pointer transition-colors"
            >
              <span>Yes, proceed to onboarding</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onSelectNo}
              className="flex items-center justify-between rounded-sm border border-border-subtle bg-surface-card px-4 py-2.5 text-xs font-medium text-text-primary hover:bg-surface-hover cursor-pointer transition-colors"
            >
              <span>No, generate DNS record</span>
              <Globe className="h-3.5 w-3.5 text-text-muted" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
