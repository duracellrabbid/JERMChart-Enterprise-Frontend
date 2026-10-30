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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-sm border border-[#1e2638] bg-[#0c1017] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[#1e2638] pb-3">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-amber-500" />
            <h2 id="dns-preflight-title" className="font-chancery text-base font-semibold text-slate-100">
              Enterprise DNS Configuration Check
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer text-slate-400 hover:text-slate-200"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="rounded-sm border border-amber-900/40 bg-amber-950/20 p-3 text-xs text-amber-200/90 leading-relaxed">
            <div className="flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
              <p>
                Enterprise onboarding requires authoritative domain ownership proof. Has the enterprise IT team already configured their DNS TXT verification record?
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-400">
            If the record is not yet published, you can generate the exact DNS TXT parameters to provide to their IT administrator offline before proceeding.
          </p>

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={onSelectYes}
              className="flex items-center justify-between rounded-sm bg-amber-600 px-4 py-2.5 text-xs font-semibold text-[#07090e] hover:bg-amber-500 cursor-pointer transition-colors"
            >
              <span>Yes, proceed to onboarding</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onSelectNo}
              className="flex items-center justify-between rounded-sm border border-[#1e2638] bg-[#07090e] px-4 py-2.5 text-xs font-medium text-slate-200 hover:bg-[#1e2638] cursor-pointer transition-colors"
            >
              <span>No, generate DNS record</span>
              <Globe className="h-3.5 w-3.5 text-slate-400" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
