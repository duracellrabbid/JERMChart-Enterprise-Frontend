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

export const App: React.FC = () => {
  const sessionState = useEnterpriseStore((state) => state.sessionState);
  const mfaEnrolled = useEnterpriseStore((state) => state.mfaEnrolled);
  const activeChartId = useEnterpriseStore((state) => state.activeChartId);
  const checkSession = useEnterpriseStore((state) => state.checkSession);
  const completeMfaEnrollment = useEnterpriseStore((state) => state.completeMfaEnrollment);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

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
    <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-slate-100">
      <div className="flex items-center gap-3">
        <div className="w-6 h-6 border-2 border-sky-400 border-t-transparent rounded-full animate-spin" />
        <span className="text-sm font-medium">Verifying Enterprise Session...</span>
      </div>
    </div>
  );
};
