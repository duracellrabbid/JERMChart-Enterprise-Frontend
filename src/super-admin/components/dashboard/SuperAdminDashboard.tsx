import React, { useEffect, useState } from 'react';
import { ShieldCheck, LogOut, Users, FileText } from 'lucide-react';
import { ThemeToggle } from '@client/components/common/ThemeToggle';
import { useSuperAdminStore } from '../../store/useSuperAdminStore';
import { EnterpriseRosterView } from './EnterpriseRosterView';
import { AuditLedgerView } from './AuditLedgerView';
import { OnboardEnterpriseModal } from './OnboardEnterpriseModal';
import { DnsPreflightGateModal } from './DnsPreflightGateModal';
import { DnsChallengeGeneratorModal } from './DnsChallengeGeneratorModal';
import { SuperAdminSecurityModal } from './SuperAdminSecurityModal';
import type { OnboardEnterprisePayload } from '../../types/superAdmin';

export const SuperAdminDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'tenants' | 'audit'>('tenants');
  const [isPreflightOpen, setIsPreflightOpen] = useState(false);
  const [isChallengeOpen, setIsChallengeOpen] = useState(false);
  const [isOnboardOpen, setIsOnboardOpen] = useState(false);
  const [isSecurityOpen, setIsSecurityOpen] = useState(false);
  const [prefilledDomain, setPrefilledDomain] = useState('');

  const adminProfile = useSuperAdminStore((s) => s.adminProfile);
  const enterprises = useSuperAdminStore((s) => s.enterprises);
  const auditLogs = useSuperAdminStore((s) => s.auditLogs);
  const isLoading = useSuperAdminStore((s) => s.isLoading);
  const storeError = useSuperAdminStore((s) => s.error);

  const logout = useSuperAdminStore((s) => s.logout);
  const onboardEnterprise = useSuperAdminStore((s) => s.onboardEnterprise);
  const cancelMutation = useSuperAdminStore((s) => s.cancelMutation);
  const fetchEnterprises = useSuperAdminStore((s) => s.fetchEnterprises);
  const fetchAuditLogs = useSuperAdminStore((s) => s.fetchAuditLogs);

  useEffect(() => {
    const handleFocus = () => {
      if (activeTab === 'tenants') {
        void fetchEnterprises();
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [activeTab, fetchEnterprises]);

  const handleOnboardSubmit = async (payload: OnboardEnterprisePayload, totpCode: string) => {
    await onboardEnterprise(payload, totpCode);
    setIsOnboardOpen(false);
  };

  return (
    <div className="min-h-screen bg-surface-bg text-text-primary">
      {/* Top Navigation */}
      <header className="border-b border-border-subtle bg-surface-panel px-6 py-3.5">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-amber-300 bg-amber-50 text-amber-700 shadow-inner dark:border-amber-600/50 dark:bg-[#16120c] dark:text-amber-500">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-chancery text-base font-bold text-text-primary">
                JERMChart Platform Administration
              </h1>
              <p className="text-[11px] text-text-muted">
                Zero-Knowledge Tenant Isolation & Maker-Checker Governance
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-sm border border-border-subtle bg-surface-bg px-3 py-1 text-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="font-medium text-text-primary">{adminProfile?.email || 'Super Admin'}</span>
              <span className="rounded-xs bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-300 dark:bg-amber-950 dark:text-amber-400 dark:border-amber-800/80">
                AAL3
              </span>
            </div>

            <ThemeToggle />

            <button
              type="button"
              onClick={() => setIsSecurityOpen(true)}
              className="flex cursor-pointer items-center gap-1.5 rounded-sm border border-border-subtle bg-surface-card px-3 py-1 text-xs text-text-muted transition hover:bg-surface-hover hover:text-text-primary"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Security
            </button>

            <button
              type="button"
              onClick={logout}
              className="flex cursor-pointer items-center gap-1.5 rounded-sm border border-border-subtle bg-surface-card px-3 py-1 text-xs text-text-muted transition hover:bg-surface-hover hover:text-text-primary"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="mx-auto max-w-7xl p-6">
        {/* Tab Navigation */}
        <div className="mb-6 flex gap-2 border-b border-border-subtle pb-1" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tenants'}
            onClick={() => setActiveTab('tenants')}
            className={`flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'tenants'
                ? 'border-accent-primary text-accent-primary'
                : 'border-transparent text-text-muted hover:text-text-primary'
            }`}
          >
            <Users className="h-4 w-4" />
            Enterprise Tenants
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'audit'}
            onClick={() => {
              setActiveTab('audit');
              void fetchAuditLogs();
            }}
            className={`flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'audit'
                ? 'border-accent-primary text-accent-primary'
                : 'border-transparent text-text-muted hover:text-text-primary'
            }`}
          >
            <FileText className="h-4 w-4" />
            Audit Ledger
          </button>
        </div>

        {activeTab === 'tenants' && (
          <EnterpriseRosterView
            enterprises={enterprises}
            isLoading={isLoading}
            onOpenOnboard={() => setIsPreflightOpen(true)}
            onCancelMutation={cancelMutation}
            onRefresh={() => void fetchEnterprises()}
          />
        )}

        {activeTab === 'audit' && (
          <AuditLedgerView
            auditLogs={auditLogs}
            isLoading={isLoading}
            onRefresh={fetchAuditLogs}
          />
        )}
      </main>

      {/* Preflight DNS Check Modal */}
      <DnsPreflightGateModal
        isOpen={isPreflightOpen}
        onClose={() => setIsPreflightOpen(false)}
        onSelectNo={() => {
          setIsPreflightOpen(false);
          setIsChallengeOpen(true);
        }}
        onSelectYes={() => {
          setIsPreflightOpen(false);
          setPrefilledDomain('');
          setIsOnboardOpen(true);
        }}
      />

      {/* DNS Challenge Generator Modal */}
      <DnsChallengeGeneratorModal
        isOpen={isChallengeOpen}
        onClose={() => setIsChallengeOpen(false)}
        onProceedToOnboard={(domain) => {
          setIsChallengeOpen(false);
          setPrefilledDomain(domain);
          setIsOnboardOpen(true);
        }}
      />

      {/* Onboarding Modal */}
      <OnboardEnterpriseModal
        isOpen={isOnboardOpen}
        isLoading={isLoading}
        errorMessage={storeError}
        initialDomain={prefilledDomain}
        onClose={() => {
          setIsOnboardOpen(false);
          setPrefilledDomain('');
        }}
        onSubmit={handleOnboardSubmit}
      />

      {/* Super Admin Security Modal */}
      <SuperAdminSecurityModal
        isOpen={isSecurityOpen}
        onClose={() => setIsSecurityOpen(false)}
      />
    </div>
  );
};
