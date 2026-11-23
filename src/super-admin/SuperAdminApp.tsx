import React, { useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
import { ThemeToggle } from '@client/components/common/ThemeToggle';
import { useSuperAdminStore } from './store/useSuperAdminStore';
import { SuperAdminLoginCard } from './components/auth/SuperAdminLoginCard';
import { SuperAdminVerifyEmailCard } from './components/auth/SuperAdminVerifyEmailCard';
import { SuperAdminTotpCard } from './components/auth/SuperAdminTotpCard';
import { SuperAdminDashboard } from './components/dashboard/SuperAdminDashboard';

export const SuperAdminApp: React.FC = () => {
  const authStage = useSuperAdminStore((s) => s.authStage);
  const isLoading = useSuperAdminStore((s) => s.isLoading);
  const error = useSuperAdminStore((s) => s.error);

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
    <div className="relative flex min-h-screen w-full items-center justify-center bg-surface-bg px-4 py-12 text-text-primary">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md rounded-sm border border-border-subtle bg-surface-panel p-8 shadow-2xl">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-sm border border-amber-300 bg-amber-50 text-amber-700 shadow-inner dark:border-amber-600/50 dark:bg-[#16120c] dark:text-amber-500">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="font-chancery text-xl font-bold tracking-tight text-text-primary">
            JERMChart Platform Administration
          </h1>
          <p className="mt-1 text-xs text-text-muted">
            Hardware-Isolated Governance & Dual-Control Operations
          </p>
        </div>

        {renderCard()}

        <div className="mt-8 border-t border-border-subtle pt-4 text-center">
          <p className="text-[11px] text-text-dim">
            Protected by AAL3 Multi-Factor Authentication. Unauthorized access attempts are immutably logged.
          </p>
        </div>
      </div>
    </div>
  );
};
