import React, { useState, useEffect } from 'react';
import { X, Globe, Copy, Check, AlertCircle, ArrowRight, ShieldAlert } from 'lucide-react';
import { isPublicEmailDomain } from '../../../utils/domainUtils';
import * as superAdminApi from '../../services/superAdminApi';
import type { DnsChallengeInfoResponse } from '../../types/superAdmin';

export interface DnsChallengeGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProceedToOnboard: (domain: string) => void;
}

export const DnsChallengeGeneratorModal: React.FC<DnsChallengeGeneratorModalProps> = ({
  isOpen,
  onClose,
  onProceedToOnboard,
}) => {
  const [domain, setDomain] = useState('');
  const [challengeData, setChallengeData] = useState<DnsChallengeInfoResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<'host' | 'value' | 'all' | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setDomain('');
      setChallengeData(null);
      setError(null);
      setCopiedField(null);
      return;
    }
  }, [isOpen]);

  useEffect(() => {
    const trimmed = domain.trim().toLowerCase();
    if (!trimmed) {
      setChallengeData(null);
      setError(null);
      return;
    }

    if (isPublicEmailDomain(trimmed)) {
      setError('Public consumer email domains cannot be registered as enterprise tenants.');
      setChallengeData(null);
      return;
    }

    if (!trimmed.includes('.') || trimmed.endsWith('.')) {
      setChallengeData(null);
      setError(null);
      return;
    }

    let isMounted = true;
    setIsLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        const data = await superAdminApi.getDnsChallengeInfo(trimmed);
        if (isMounted) {
          setChallengeData(data);
          setIsLoading(false);
        }
      } catch (err: unknown) {
        if (isMounted) {
          const message = err instanceof Error ? err.message : 'Failed to generate DNS challenge';
          setError(message);
          setChallengeData(null);
          setIsLoading(false);
        }
      }
    }, 250);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [domain]);

  if (!isOpen) {
    return null;
  }

  const handleCopy = (text: string, field: 'host' | 'value' | 'all') => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const getFullInstructions = () => {
    if (!challengeData) return '';
    return [
      `Please configure the following DNS TXT verification record for ${challengeData.domain}:`,
      '',
      `Record Type: TXT`,
      `Host / Name: ${challengeData.host}`,
      `Value / Content: ${challengeData.value}`,
      `TTL: 300 (or automatic)`,
      '',
      `Once published and propagated, please notify the platform administrator to finalize onboarding.`,
    ].join('\n');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dns-generator-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-sm border border-[#1e2638] bg-[#0c1017] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[#1e2638] pb-3">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-amber-500" />
            <h2 id="dns-generator-title" className="font-chancery text-base font-semibold text-slate-100">
              Generate Enterprise DNS Challenge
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
          <div>
            <label htmlFor="gen-domain" className="mb-1 block text-xs font-medium text-slate-300">
              Enterprise Corporate Email Domain
            </label>
            <input
              id="gen-domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="acmefiduciary.com"
              className="w-full rounded-sm border border-[#1e2638] bg-[#07090e] px-3 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
            />
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-sm border border-rose-800 bg-rose-950/40 p-2.5 text-xs text-rose-300">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isLoading && (
            <div className="py-4 text-center text-xs text-slate-400 animate-pulse">
              Deriving cryptographic DNS challenge...
            </div>
          )}

          {challengeData && !error && (
            <div className="space-y-3 rounded-sm border border-[#1e2638] bg-[#07090e] p-3.5">
              <div className="text-[11px] font-semibold tracking-wider text-amber-400 uppercase">
                DNS TXT Record Configuration
              </div>

              <div>
                <div className="mb-0.5 text-[11px] text-slate-400">Record Type</div>
                <div className="font-mono text-xs font-semibold text-slate-200">TXT</div>
              </div>

              <div>
                <div className="mb-0.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Host / Name</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(challengeData.host, 'host')}
                    className="flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-300 cursor-pointer"
                  >
                    {copiedField === 'host' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedField === 'host' ? 'Copied' : 'Copy Host'}</span>
                  </button>
                </div>
                <div className="rounded-sm border border-[#1e2638] bg-[#0c1017] px-2.5 py-1.5 font-mono text-xs text-amber-300 select-all">
                  {challengeData.host}
                </div>
              </div>

              <div>
                <div className="mb-0.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Value / Target</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(challengeData.value, 'value')}
                    className="flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-300 cursor-pointer"
                  >
                    {copiedField === 'value' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedField === 'value' ? 'Copied' : 'Copy Value'}</span>
                  </button>
                </div>
                <div className="rounded-sm border border-[#1e2638] bg-[#0c1017] px-2.5 py-1.5 font-mono text-xs text-slate-200 select-all break-all">
                  {challengeData.value}
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => handleCopy(getFullInstructions(), 'all')}
                  className="w-full rounded-sm border border-[#1e2638] bg-[#0c1017] py-1.5 text-xs text-slate-300 hover:bg-[#1e2638] cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {copiedField === 'all' ? <Check className="h-3.5 w-3.5 text-amber-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedField === 'all' ? 'Copied Full Instructions' : 'Copy Full Instructions for IT'}</span>
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-between items-center pt-2 border-t border-[#1e2638]">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-sm border border-[#1e2638] px-3 py-1.5 text-xs text-slate-300 hover:bg-[#1e2638]"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!challengeData || Boolean(error)}
              onClick={() => onProceedToOnboard(domain.trim().toLowerCase())}
              className="flex items-center gap-1.5 cursor-pointer rounded-sm bg-amber-600 px-4 py-1.5 text-xs font-semibold text-[#07090e] hover:bg-amber-500 disabled:opacity-50"
            >
              <span>Proceed to Onboarding</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
