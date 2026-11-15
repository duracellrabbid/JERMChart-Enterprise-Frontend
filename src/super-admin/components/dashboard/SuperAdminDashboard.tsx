import React, { useEffect, useState } from 'react';
import { ShieldCheck, LogOut, Users, FileText } from 'lucide-react';
import { useSuperAdminStore } from '../../store/useSuperAdminStore';
import { EnterpriseRosterView } from './EnterpriseRosterView';
import { AuditLedgerView } from './AuditLedgerView';
import { OnboardEnterpriseModal } from './OnboardEnterpriseModal';
import { DnsPreflightGateModal } from './DnsPreflightGateModal';
import { DnsChallengeGeneratorModal } from './DnsChallengeGeneratorModal';
import type { OnboardEnterprisePayload } from '../../types/superAdmin';

export const SuperAdminDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'tenants' | 'audit'>('tenants');
  const [isPreflightOpen, setIsPreflightOpen] = useState(false);
  const [isChallengeOpen, setIsChallengeOpen] = useState(false);
  const [isOnboardOpen, setIsOnboardOpen] = useState(false);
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
    <div className="min-h-screen bg-[#07090e] text-slate-100">
      {/* Top Navigation */}
      <header className="border-b border-[#1e2638] bg-[#0c1017] px-6 py-3.5">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-amber-600/50 bg-[#16120c] text-amber-500 shadow-inner">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-chancery text-base font-bold text-slate-100">
                JERMChart Platform Administration
              </h1>
              <p className="text-[11px] text-slate-400">
                Zero-Knowledge Tenant Isolation & Maker-Checker Governance
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 rounded-sm border border-[#1e2638] bg-[#07090e] px-3 py-1 text-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="font-medium text-slate-300">{adminProfile?.email || 'Super Admin'}</span>
              <span className="rounded-xs bg-amber-950 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400 border border-amber-800/80">
                AAL3
              </span>
            </div>

            <button
              type="button"
              onClick={logout}
              className="flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#1e2638] bg-[#07090e] px-3 py-1 text-xs text-slate-400 transition hover:bg-[#1e2638] hover:text-slate-200"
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
        <div className="mb-6 flex gap-2 border-b border-[#1e2638] pb-1" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tenants'}
            onClick={() => setActiveTab('tenants')}
            className={`flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'tenants'
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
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
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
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
    </div>
  );
};
