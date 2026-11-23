import React, { useState, useEffect } from 'react';
import { X, Globe, Copy, Check, ArrowRight, ShieldAlert } from 'lucide-react';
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

    setIsLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        const data = await superAdminApi.getDnsChallengeInfo(trimmed);
        setChallengeData(data);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to generate DNS challenge';
        setError(message);
        setChallengeData(null);
      } finally {
        setIsLoading(false);
      }
    }, 250);

    return () => {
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
    const data = challengeData!;
    return [
      `Please configure the following DNS TXT verification record for ${data.domain}:`,
      '',
      `Record Type: TXT`,
      `Host / Name: ${data.host}`,
      `Value / Content: ${data.value}`,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-sm border border-border-subtle bg-surface-panel p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-border-subtle pb-3">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-accent-primary" />
            <h2 id="dns-generator-title" className="font-chancery text-base font-semibold text-text-primary">
              Generate Enterprise DNS Challenge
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
          <div>
            <label htmlFor="gen-domain" className="mb-1 block text-xs font-medium text-text-muted">
              Enterprise Corporate Email Domain
            </label>
            <input
              id="gen-domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="acmefiduciary.com"
              className="w-full rounded-sm border border-border-strong bg-surface-bg px-3 py-1.5 text-xs text-text-primary placeholder:text-text-dim focus:border-accent-primary focus:outline-none"
            />
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-sm border border-rose-300 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-700 dark:text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isLoading && (
            <div className="py-4 text-center text-xs text-text-muted animate-pulse">
              Deriving cryptographic DNS challenge...
            </div>
          )}

          {challengeData && !error && (
            <div className="space-y-3 rounded-sm border border-border-subtle bg-surface-bg p-3.5">
              <div className="text-[11px] font-semibold tracking-wider text-amber-800 dark:text-amber-400 uppercase">
                DNS TXT Record Configuration
              </div>

              <div>
                <div className="mb-0.5 text-[11px] text-text-muted">Record Type</div>
                <div className="font-mono text-xs font-semibold text-text-primary">TXT</div>
              </div>

              <div>
                <div className="mb-0.5 flex items-center justify-between text-[11px] text-text-muted">
                  <span>Host / Name</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(challengeData.host, 'host')}
                    className="flex items-center gap-1 text-[11px] text-amber-700 hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300 cursor-pointer"
                  >
                    {copiedField === 'host' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedField === 'host' ? 'Copied' : 'Copy Host'}</span>
                  </button>
                </div>
                <div className="rounded-sm border border-border-subtle bg-surface-panel px-2.5 py-1.5 font-mono text-xs text-amber-800 dark:text-amber-300 select-all">
                  {challengeData.host}
                </div>
              </div>

              <div>
                <div className="mb-0.5 flex items-center justify-between text-[11px] text-text-muted">
                  <span>Value / Target</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(challengeData.value, 'value')}
                    className="flex items-center gap-1 text-[11px] text-amber-700 hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300 cursor-pointer"
                  >
                    {copiedField === 'value' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedField === 'value' ? 'Copied' : 'Copy Value'}</span>
                  </button>
                </div>
                <div className="rounded-sm border border-border-subtle bg-surface-panel px-2.5 py-1.5 font-mono text-xs text-text-primary select-all break-all">
                  {challengeData.value}
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => handleCopy(getFullInstructions(), 'all')}
                  className="w-full rounded-sm border border-border-subtle bg-surface-panel py-1.5 text-xs text-text-muted hover:bg-surface-hover hover:text-text-primary cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {copiedField === 'all' ? <Check className="h-3.5 w-3.5 text-accent-primary" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedField === 'all' ? 'Copied Full Instructions' : 'Copy Full Instructions for IT'}</span>
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-between items-center pt-2 border-t border-border-subtle">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-sm border border-border-subtle px-3 py-1.5 text-xs text-text-muted hover:bg-surface-hover hover:text-text-primary"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!challengeData || Boolean(error)}
              onClick={() => onProceedToOnboard(domain.trim().toLowerCase())}
              className="flex items-center gap-1.5 cursor-pointer rounded-sm bg-accent-primary px-4 py-1.5 text-xs font-semibold text-accent-primary-fg hover:bg-accent-primary-hover disabled:opacity-50"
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
