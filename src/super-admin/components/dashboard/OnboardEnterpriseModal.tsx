import React, { useState, useEffect } from 'react';
import { X, Building2, KeyRound, ShieldAlert, Terminal, Wand2 } from 'lucide-react';
import type { OnboardEnterprisePayload } from '../../types/superAdmin';
import { extractEmailDomain, isPublicEmailDomain } from '../../../utils/domainUtils';
import * as superAdminApi from '../../services/superAdminApi';
import { getSystemEnvironment } from '../../../services/enterpriseApi';

function resolveBuildTimeNonProd(): boolean {
  return import.meta.env.MODE !== 'production';
}

function useNonProductionEnv(isOpen: boolean): boolean {
  const [isNonProdEnv, setIsNonProdEnv] = useState<boolean>(resolveBuildTimeNonProd);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    let cancelled = false;
    const syncEnv = async () => {
      let nextVal = resolveBuildTimeNonProd();
      try {
        const info = await getSystemEnvironment();
        nextVal = info.environment.trim().toLowerCase() !== 'production';
      } catch {
        // Fallback to build-time mode when system environment endpoint is unavailable
      }
      if (!cancelled) {
        setIsNonProdEnv(nextVal);
      }
    };
    void syncEnv();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  return isNonProdEnv;
}

export interface OnboardEnterpriseModalProps {
  isOpen: boolean;
  isLoading: boolean;
  errorMessage: string | null;
  initialDomain?: string;
  onClose: () => void;
  onSubmit: (payload: OnboardEnterprisePayload, totpCode: string) => Promise<void>;
}

export const OnboardEnterpriseModal: React.FC<OnboardEnterpriseModalProps> = ({
  isOpen,
  isLoading,
  errorMessage,
  initialDomain = '',
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [domain, setDomain] = useState(initialDomain);
  const [operatingAddress, setOperatingAddress] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [billingEmail, setBillingEmail] = useState('');
  const [mainAdminName, setMainAdminName] = useState('');
  const [mainAdminEmail, setMainAdminEmail] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [devMockDnsRecord, setDevMockDnsRecord] = useState('');
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const isNonProdEnv = useNonProductionEnv(isOpen);

  useEffect(() => {
    if (isOpen) {
      if (initialDomain) {
        setDomain(initialDomain);
      }
    } else {
      setName('');
      setDomain('');
      setOperatingAddress('');
      setBillingAddress('');
      setBillingEmail('');
      setMainAdminName('');
      setMainAdminEmail('');
      setTotpCode('');
      setDevMockDnsRecord('');
    }
  }, [isOpen, initialDomain]);

  if (!isOpen) {
    return null;
  }

  const cleanCorporateDomain = domain.trim().toLowerCase();
  const adminEmailDomain = extractEmailDomain(mainAdminEmail);
  const isPublicDomain = isPublicEmailDomain(cleanCorporateDomain);
  const isAdminEmailPublic = isPublicEmailDomain(adminEmailDomain);
  const isAdminEmailDomainMismatch = Boolean(
    cleanCorporateDomain &&
    adminEmailDomain &&
    adminEmailDomain !== cleanCorporateDomain
  );
  const isMissingDevDns = isNonProdEnv && !devMockDnsRecord.trim();
  const isSubmitDisabled =
    isPublicDomain || isAdminEmailPublic || isAdminEmailDomainMismatch || isMissingDevDns;

  const handleAutoFillDns = async () => {
    setIsAutoFilling(true);
    try {
      const info = await superAdminApi.getDnsChallengeInfo(cleanCorporateDomain);
      setDevMockDnsRecord(info.value);
    } catch {
      // Ignored in dev autofill
    } finally {
      setIsAutoFilling(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitDisabled) {
      return;
    }

    await onSubmit(
      {
        name: name.trim(),
        domain: domain.trim().toLowerCase(),
        operating_address: operatingAddress.trim(),
        billing_address: billingAddress.trim(),
        billing_email: billingEmail.trim().toLowerCase(),
        main_admin_name: mainAdminName.trim(),
        main_admin_email: mainAdminEmail.trim().toLowerCase(),
        dev_mock_dns_record: isNonProdEnv ? devMockDnsRecord.trim() : undefined,
      },
      totpCode.trim()
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboard-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-sm border border-border-subtle bg-surface-panel p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="mb-4 flex items-center justify-between border-b border-border-subtle pb-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-accent-primary" />
            <h2 id="onboard-modal-title" className="font-chancery text-base font-semibold text-text-primary">
              Stage New Enterprise Onboarding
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

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ent-name" className="mb-1 block text-xs font-medium text-text-muted">
                Enterprise Legal Name
              </label>
              <input
                id="ent-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-sm border border-border-strong bg-surface-bg px-2.5 py-1.5 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ent-domain" className="mb-1 block text-xs font-medium text-text-muted">
                Corporate Email Domain
              </label>
              <input
                id="ent-domain"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="acmefiduciary.com"
                required
                className={`w-full rounded-sm border bg-surface-bg px-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-dim focus:outline-none ${
                  isPublicDomain ? 'border-rose-600 focus:border-rose-500' : 'border-border-strong focus:border-accent-primary'
                }`}
              />
              {isPublicDomain && (
                <p className="mt-1 flex items-center gap-1 text-[11px] text-rose-700 dark:text-rose-400">
                  <ShieldAlert className="h-3 w-3 shrink-0" />
                  <span>Public consumer email domains cannot be registered.</span>
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="ent-op-address" className="mb-1 block text-xs font-medium text-text-muted">
              Operating Address
            </label>
            <input
              id="ent-op-address"
              value={operatingAddress}
              onChange={(e) => setOperatingAddress(e.target.value)}
              required
              className="w-full rounded-sm border border-border-strong bg-surface-bg px-2.5 py-1.5 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ent-bill-address" className="mb-1 block text-xs font-medium text-text-muted">
                Billing Address
              </label>
              <input
                id="ent-bill-address"
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                required
                className="w-full rounded-sm border border-border-strong bg-surface-bg px-2.5 py-1.5 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ent-bill-email" className="mb-1 block text-xs font-medium text-text-muted">
                Billing Email
              </label>
              <input
                id="ent-bill-email"
                type="email"
                value={billingEmail}
                onChange={(e) => setBillingEmail(e.target.value)}
                required
                className="w-full rounded-sm border border-border-strong bg-surface-bg px-2.5 py-1.5 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-border-subtle pt-2.5">
            <div>
              <label htmlFor="ent-admin-name" className="mb-1 block text-xs font-medium text-text-muted">
                Designated Main Admin Name
              </label>
              <input
                id="ent-admin-name"
                value={mainAdminName}
                onChange={(e) => setMainAdminName(e.target.value)}
                required
                className="w-full rounded-sm border border-border-strong bg-surface-bg px-2.5 py-1.5 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ent-admin-email" className="mb-1 block text-xs font-medium text-text-muted">
                Main Admin Email
              </label>
              <input
                id="ent-admin-email"
                type="email"
                value={mainAdminEmail}
                onChange={(e) => setMainAdminEmail(e.target.value)}
                required
                className={`w-full rounded-sm border bg-surface-bg px-2.5 py-1.5 text-xs text-text-primary focus:outline-none ${
                  isAdminEmailPublic || isAdminEmailDomainMismatch
                    ? 'border-rose-600 focus:border-rose-500'
                    : 'border-border-strong focus:border-accent-primary'
                }`}
              />
              {isAdminEmailPublic && (
                <p className="mt-1 flex items-center gap-1 text-[11px] text-rose-700 dark:text-rose-400">
                  <ShieldAlert className="h-3 w-3 shrink-0" />
                  <span>Main Admin Email cannot use a public consumer domain.</span>
                </p>
              )}
              {!isAdminEmailPublic && isAdminEmailDomainMismatch && (
                <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-800 dark:text-amber-400">
                  <ShieldAlert className="h-3 w-3 shrink-0" />
                  <span>Main Admin Email domain must match corporate domain ({cleanCorporateDomain}).</span>
                </p>
              )}
            </div>
          </div>

          {isNonProdEnv && (
            <div className="rounded-sm border border-cyan-300 bg-cyan-50 dark:border-cyan-800/60 dark:bg-[#091520] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="ent-dev-dns" className="flex items-center gap-1.5 text-xs font-semibold text-cyan-900 dark:text-cyan-400">
                  <Terminal className="h-3.5 w-3.5" />
                  [Dev / UAT Only] Simulated DNS TXT Record
                </label>
                <button
                  type="button"
                  disabled={!domain.trim() || isPublicDomain || isAutoFilling}
                  onClick={handleAutoFillDns}
                  className="flex items-center gap-1 text-[11px] font-medium text-cyan-800 hover:text-cyan-950 dark:text-cyan-300 dark:hover:text-cyan-200 cursor-pointer disabled:opacity-40"
                >
                  <Wand2 className="h-3 w-3" />
                  <span>{isAutoFilling ? 'Deriving...' : 'Auto-fill Valid Token'}</span>
                </button>
              </div>
              <textarea
                id="ent-dev-dns"
                rows={2}
                value={devMockDnsRecord}
                onChange={(e) => setDevMockDnsRecord(e.target.value)}
                placeholder="Paste mock DNS record (e.g. jermchart-verification=...)"
                required
                className="w-full rounded-sm border border-cyan-300 bg-surface-bg p-2 font-mono text-xs text-cyan-950 dark:border-cyan-900 dark:bg-[#050b12] dark:text-cyan-200 focus:border-cyan-500 focus:outline-none"
              />
              <p className="text-[11px] text-cyan-800 dark:text-cyan-400/80">
                Non-production simulation: The backend verifies against this string instead of querying external DNS servers.
              </p>
            </div>
          )}

          <div className="rounded-sm border border-amber-300 bg-amber-50 dark:border-amber-800/60 dark:bg-[#16120c] p-3">
            <label htmlFor="ent-totp" className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-400">
              <KeyRound className="h-3.5 w-3.5" />
              Super Admin TOTP Authorization
            </label>
            <input
              id="ent-totp"
              type="text"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              required
              className="w-full rounded-sm border border-border-strong bg-surface-bg px-3 py-1.5 font-mono text-sm tracking-widest text-text-primary focus:border-accent-primary focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-text-muted">
              Maker-checker protocol requires Super Admin TOTP to initiate enterprise onboarding.
            </p>
          </div>

          {errorMessage && (
            <div role="alert" className="flex items-start gap-1.5 rounded-sm border border-rose-300 bg-rose-50 p-2 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-700 dark:text-rose-400 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="cursor-pointer rounded-sm border border-border-subtle px-3 py-1.5 text-xs text-text-muted hover:bg-surface-hover hover:text-text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading || totpCode.length !== 6 || isSubmitDisabled}
              className="cursor-pointer rounded-sm bg-accent-primary px-4 py-1.5 text-xs font-semibold text-accent-primary-fg hover:bg-accent-primary-hover disabled:opacity-50"
            >
              {isLoading ? 'Staging...' : 'Stage Enterprise Onboarding'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
