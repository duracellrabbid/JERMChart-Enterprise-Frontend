/**
 * Root Application Router connecting enterprise auth session state,
 * MFA challenge, multi-chart dashboard, and cloud editor workspace.
 * Strictly adheres to Rule 4 (cognitive complexity < 15).
 */

import React, { useEffect } from 'react';
import { useEnterpriseStore } from './store/useEnterpriseStore';
import { LoginPage } from './components/auth/LoginPage';
import { MfaChallengePage } from './components/auth/MfaChallengePage';
import { EnterpriseDashboard } from './components/dashboard/EnterpriseDashboard';
import { EnterpriseChartWorkspace } from './components/editor/EnterpriseChartWorkspace';
import { EnvironmentBanner } from './components/common/EnvironmentBanner';

export const App: React.FC = () => {
  const sessionState = useEnterpriseStore((state) => state.sessionState);
  const mfaEnrolled = useEnterpriseStore((state) => state.mfaEnrolled);
  const activeChartId = useEnterpriseStore((state) => state.activeChartId);
  const checkSession = useEnterpriseStore((state) => state.checkSession);
  const completeMfaEnrollment = useEnterpriseStore((state) => state.completeMfaEnrollment);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const renderContent = () => {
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
      <div className="flex h-screen w-screen items-center justify-center bg-[#07090e] text-slate-100">
        <div className="flex items-center gap-3 px-5 py-3 rounded border border-[#1e2638] bg-[#0c1017] shadow-xl">
          <div className="w-5 h-5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-medium tracking-wide text-slate-200">Verifying Enterprise Session...</span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col min-h-screen w-full bg-[#07090e]">
      <EnvironmentBanner />
      <div className="flex-1 flex flex-col w-full relative">
        {renderContent()}
      </div>
    </div>
  );
};
