import React, { useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useSuperAdminStore } from './store/useSuperAdminStore';
import { SuperAdminLoginCard } from './components/auth/SuperAdminLoginCard';
import { SuperAdminVerifyEmailCard } from './components/auth/SuperAdminVerifyEmailCard';
import { SuperAdminTotpCard } from './components/auth/SuperAdminTotpCard';
import { SuperAdminDashboard } from './components/dashboard/SuperAdminDashboard';

export const SuperAdminApp: React.FC = () => {
  const authStage = useSuperAdminStore((s) => s.authStage);
  const isLoading = useSuperAdminStore((s) => s.isLoading);
  const error = useSuperAdminStore((s) => s.error);
  const devEmailToken = useSuperAdminStore((s) => s.devEmailToken);

  const checkSession = useSuperAdminStore((s) => s.checkSession);
  const login = useSuperAdminStore((s) => s.login);
  const verifyEmail = useSuperAdminStore((s) => s.verifyEmail);
  const verifyTotp = useSuperAdminStore((s) => s.verifyTotp);
  const resetAuthStage = useSuperAdminStore((s) => s.resetAuthStage);
  const fetchEnterprises = useSuperAdminStore((s) => s.fetchEnterprises);
  const fetchAuditLogs = useSuperAdminStore((s) => s.fetchAuditLogs);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token');
    if (token) {
      if (authStage === 'credentials') {
        resetAuthStage('email_pending');
      }
      return;
    }

    if (authStage === 'credentials') {
      void checkSession();
    }
  }, [authStage, checkSession, resetAuthStage]);

  useEffect(() => {
    if (authStage === 'authenticated') {
      void fetchEnterprises();
      void fetchAuditLogs();
    }
  }, [authStage, fetchEnterprises, fetchAuditLogs]);

  if (authStage === 'authenticated') {
    return <SuperAdminDashboard />;
  }

  const renderCard = () => {
    if (authStage === 'email_pending') {
      return (
        <SuperAdminVerifyEmailCard
          isLoading={isLoading}
          errorMessage={error}
          devEmailToken={devEmailToken}
          onVerify={verifyEmail}
          onBack={() => resetAuthStage('credentials')}
        />
      );
    }

    if (authStage === 'totp_challenge') {
      return (
        <SuperAdminTotpCard
          isLoading={isLoading}
          errorMessage={error}
          onVerify={verifyTotp}
          onBack={() => resetAuthStage('email_pending')}
        />
      );
    }

    return (
      <SuperAdminLoginCard
        isLoading={isLoading}
        errorMessage={error}
        onSubmit={login}
      />
    );
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#07090e] px-4 py-12 text-slate-100">
      <div className="w-full max-w-md rounded-sm border border-[#1e2638] bg-[#0c1017] p-8 shadow-2xl">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-sm border border-amber-600/50 bg-[#16120c] text-amber-500 shadow-inner">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="font-chancery text-xl font-bold tracking-tight text-slate-100">
            JERMChart Platform Administration
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Hardware-Isolated Governance & Dual-Control Operations
          </p>
        </div>

        {renderCard()}

        <div className="mt-8 border-t border-[#1e2638] pt-4 text-center">
          <p className="text-[11px] text-slate-500">
            Protected by AAL3 Multi-Factor Authentication. Unauthorized access attempts are immutably logged.
          </p>
        </div>
      </div>
    </div>
  );
};
