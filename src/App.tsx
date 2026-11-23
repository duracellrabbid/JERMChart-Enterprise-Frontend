/**
 * Root Application Router connecting enterprise auth session state,
 * MFA challenge, multi-chart dashboard, and cloud editor workspace.
 * Strictly adheres to Rule 4 (cognitive complexity < 15).
 */

import React, { useEffect } from 'react';
import { ThemeToggle } from '@client/components/common/ThemeToggle';
import { useEnterpriseStore } from './store/useEnterpriseStore';
import { LoginPage } from './components/auth/LoginPage';
import { MfaChallengePage } from './components/auth/MfaChallengePage';
import { ClaimOnboardingCard } from './components/auth/ClaimOnboardingCard';
import { EnterpriseDashboard } from './components/dashboard/EnterpriseDashboard';
import { EnterpriseChartWorkspace } from './components/editor/EnterpriseChartWorkspace';
import { EnvironmentBanner } from './components/common/EnvironmentBanner';

function isEnterpriseClaimPath(pathname: string): boolean {
  return pathname.startsWith('/enterprise/claim-onboarding') || pathname.startsWith('/enterprise/confirm-update');
}

function parseTokenFromSearch(): string | null {
  return new URLSearchParams(window.location.search).get('token');
}

export const App: React.FC = () => {
  const sessionState = useEnterpriseStore((state) => state.sessionState);
  const mfaEnrolled = useEnterpriseStore((state) => state.mfaEnrolled);
  const activeChartId = useEnterpriseStore((state) => state.activeChartId);
  const checkSession = useEnterpriseStore((state) => state.checkSession);
  const completeMfaEnrollment = useEnterpriseStore((state) => state.completeMfaEnrollment);

  const [claimCompleted, setClaimCompleted] = React.useState(false);
  const isClaimRoute = !claimCompleted && isEnterpriseClaimPath(window.location.pathname);
  const claimToken = parseTokenFromSearch();

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const renderContent = () => {
    if (isClaimRoute && claimToken) {
      return (
        <div className="relative flex min-h-screen w-full items-center justify-center bg-surface-bg px-4 py-12 text-text-primary">
          <div className="absolute top-4 right-4">
            <ThemeToggle />
          </div>
          <div className="w-full max-w-md rounded-sm border border-border-subtle bg-surface-panel p-8 shadow-2xl">
            <ClaimOnboardingCard
              token={claimToken}
              onComplete={() => {
                window.history.pushState({}, '', '/');
                setClaimCompleted(true);
              }}
            />
          </div>
        </div>
      );
    }

    if (sessionState === 'unauthenticated') {
      return <LoginPage />;
    }

    if (sessionState === 'aal1_mfa_required') {
      return (
        <MfaChallengePage
          mfaEnrolled={mfaEnrolled}
          onAuthenticated={completeMfaEnrollment}
        />
      );
    }

    if (sessionState === 'aal2_authenticated') {
      if (activeChartId) {
        return <EnterpriseChartWorkspace />;
      }
      return <EnterpriseDashboard />;
    }

    return (
      <div className="flex h-screen w-screen items-center justify-center bg-surface-bg text-text-primary">
        <div className="flex items-center gap-3 px-5 py-3 rounded-sm border border-border-subtle bg-surface-panel shadow-xl">
          <div className="w-5 h-5 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-medium tracking-wide text-text-primary">Verifying Enterprise Session...</span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col min-h-screen w-full bg-surface-bg text-text-primary">
      <EnvironmentBanner />
      <div className="flex-1 flex flex-col w-full relative">
        {renderContent()}
      </div>
    </div>
  );
};
