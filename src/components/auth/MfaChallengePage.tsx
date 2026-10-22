import React, { useState, useEffect } from 'react';
import { KeyRound, ShieldAlert, CheckCircle2, ArrowRight, LogOut, Copy, Check } from 'lucide-react';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import type { TotpSetupResponse } from '../../types/enterprise';

export interface MfaChallengePageProps {
  mfaEnrolled?: boolean;
  onAuthenticated?: () => void;
  onSignOut?: () => void;
}

interface TotpEnrollmentViewProps {
  setupData: TotpSetupResponse | null;
  isLoading: boolean;
  errorMessage: string | null;
  onVerify: (code: string) => Promise<void>;
}

export const TotpEnrollmentView: React.FC<TotpEnrollmentViewProps> = ({
  setupData,
  isLoading,
  errorMessage,
  onVerify,
}) => {
  const [code, setCode] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCopy = (secret: string) => {
    navigator.clipboard.writeText(secret);
    setCopied(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim();
    if (cleanCode.length !== 6 || !/^\d{6}$/.test(cleanCode)) {
      setValidationError('Code must be exactly 6 digits');
      return;
    }
    setValidationError(null);
    await onVerify(cleanCode);
  };

  const activeError = validationError || errorMessage;

  return (
    <div className="space-y-5">
      <div className="text-center space-y-1">
        <h2 className="text-lg font-bold text-slate-100">Two-Factor Enrollment</h2>
        <p className="text-xs text-slate-400">
          Scan the QR code or enter this secret key into your authenticator application (e.g. 1Password, Google Authenticator).
        </p>
      </div>

      {setupData && (
        <div className="rounded-lg border border-slate-700 bg-slate-950/60 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Manual Setup Secret
            </span>
            <button
              type="button"
              onClick={() => handleCopy(setupData.secret)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy Key'}
            </button>
          </div>
          <div className="rounded bg-slate-900 px-3 py-2 text-center font-mono text-sm tracking-widest text-indigo-300 border border-slate-800 select-all">
            {setupData.secret}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="enroll-totp-code" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            6-Digit Security Code
          </label>
          <input
            id="enroll-totp-code"
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={code}
            disabled={isLoading || !setupData}
            onChange={(e) => {
              setCode(e.target.value);
              if (validationError) {
                setValidationError(null);
              }
            }}
            placeholder="000000"
            className="w-full rounded-md border border-slate-700 bg-slate-950/80 py-2.5 px-3 text-center font-mono text-lg tracking-widest text-slate-100 placeholder-slate-600 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
          />
        </div>

        {activeError && (
          <div role="alert" className="rounded border border-rose-800/80 bg-rose-950/40 p-2.5 text-xs text-rose-300">
            {activeError}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || !setupData}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? 'Verifying...' : 'Verify & Complete Enrollment'}
          {!isLoading && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
};

interface BackupCodesRevealCardProps {
  backupCodes: string[];
  onAcknowledge: () => void;
}

export const BackupCodesRevealCard: React.FC<BackupCodesRevealCardProps> = ({
  backupCodes,
  onAcknowledge,
}) => (
  <div className="space-y-5">
    <div className="text-center space-y-1.5">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-950/60 text-amber-400 border border-amber-800">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h2 className="text-lg font-bold text-slate-100">Save Your Emergency Backup Codes</h2>
      <p className="text-xs text-slate-400 leading-relaxed">
        These single-use emergency backup codes are your only recovery path if you lose access to your authenticator application. Store them securely.
      </p>
    </div>

    <div className="rounded-lg border border-amber-700/60 bg-slate-950/80 p-4 space-y-2">
      {backupCodes.map((code) => (
        <div
          key={code}
          className="rounded border border-slate-800 bg-slate-900 py-2 px-3 text-center font-mono text-sm tracking-wider text-amber-300 font-bold select-all"
        >
          {code}
        </div>
      ))}
    </div>

    <div className="rounded border border-slate-800 bg-slate-950/50 p-3 text-[11px] text-slate-400 leading-relaxed">
      <strong>Important:</strong> JERMChart Enterprise support cannot recover 2FA credentials or override tenant keys. You must store these backup codes now.
    </div>

    <button
      type="button"
      onClick={onAcknowledge}
      className="flex w-full items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-slate-900"
    >
      <CheckCircle2 className="h-4 w-4" />
      I Have Saved These Codes
    </button>
  </div>
);

interface TotpVerifyFormProps {
  isLoading: boolean;
  errorMessage: string | null;
  onVerify: (code: string) => Promise<void>;
}

function getVerifyButtonLabel(isLoading: boolean, isBackupMode: boolean): string {
  if (isLoading) {
    return 'Verifying...';
  }
  if (isBackupMode) {
    return 'Verify Backup Code';
  }
  return 'Verify Code';
}

export const TotpVerifyForm: React.FC<TotpVerifyFormProps> = ({
  isLoading,
  errorMessage,
  onVerify,
}) => {
  const [isBackupMode, setIsBackupMode] = useState(false);
  const [code, setCode] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim();

    if (!isBackupMode) {
      if (cleanCode.length !== 6 || !/^\d{6}$/.test(cleanCode)) {
        setValidationError('Code must be exactly 6 digits');
        return;
      }
    } else {
      if (cleanCode.length === 0) {
        setValidationError('Please enter a backup code');
        return;
      }
    }

    setValidationError(null);
    await onVerify(cleanCode);
  };

  const activeError = validationError || errorMessage;
  const submitLabel = getVerifyButtonLabel(isLoading, isBackupMode);

  return (
    <div className="space-y-5">
      <div className="text-center space-y-1">
        <h2 className="text-lg font-bold text-slate-100">Two-Factor Authentication</h2>
        <p className="text-xs text-slate-400">
          {isBackupMode
            ? 'Enter one of your emergency 14-character backup codes.'
            : 'Enter the 6-digit code from your authenticator app.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="verify-code-input" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            {isBackupMode ? 'Emergency Backup Code' : 'Authenticator Code'}
          </label>
          <input
            id="verify-code-input"
            type="text"
            value={code}
            disabled={isLoading}
            maxLength={isBackupMode ? 32 : 6}
            onChange={(e) => {
              setCode(e.target.value);
              if (validationError) {
                setValidationError(null);
              }
            }}
            placeholder={isBackupMode ? 'XXXX-XXXX-XXXX' : '000000'}
            className="w-full rounded-md border border-slate-700 bg-slate-950/80 py-2.5 px-3 text-center font-mono text-base tracking-widest text-slate-100 placeholder-slate-600 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
          />
        </div>

        {activeError && (
          <div role="alert" className="rounded border border-rose-800/80 bg-rose-950/40 p-2.5 text-xs text-rose-300">
            {activeError}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitLabel}
          {!isLoading && <ArrowRight className="h-4 w-4" />}
        </button>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={() => {
              setIsBackupMode(!isBackupMode);
              setCode('');
              setValidationError(null);
            }}
            className="text-xs text-indigo-400 hover:text-indigo-300 transition hover:underline"
          >
            {isBackupMode ? 'Use authenticator app' : 'Use a single-use backup code'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const MfaChallengePage: React.FC<MfaChallengePageProps> = ({
  mfaEnrolled = false,
  onAuthenticated,
  onSignOut,
}) => {
  const [setupData, setSetupData] = useState<TotpSetupResponse | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const setupTotp = useEnterpriseStore((s) => s.setupTotp);
  const verifyTotp = useEnterpriseStore((s) => s.verifyTotp);
  const logout = useEnterpriseStore((s) => s.logout);
  const isLoading = useEnterpriseStore((s) => s.isLoading);
  const storeError = useEnterpriseStore((s) => s.error);
  const clearError = useEnterpriseStore((s) => s.clearError);

  const activeError = localError || storeError;

  useEffect(() => {
    let isMounted = true;
    if (!mfaEnrolled) {
      setupTotp()
        .then((res) => {
          if (isMounted) {
            setSetupData(res);
          }
        })
        .catch((err: any) => {
          if (isMounted) {
            setLocalError(err?.message || 'Failed to initialize TOTP setup');
          }
        });
    }
    return () => {
      isMounted = false;
    };
  }, [mfaEnrolled, setupTotp]);

  const handleVerifyEnrollment = async (code: string) => {
    setLocalError(null);
    clearError();
    try {
      const res = await verifyTotp(code);
      if (res.backup_codes && res.backup_codes.length > 0) {
        setBackupCodes(res.backup_codes);
      } else {
        onAuthenticated?.();
      }
    } catch (err: any) {
      setLocalError(err?.detail || err?.message || 'Verification failed');
    }
  };

  const handleVerifyReturning = async (code: string) => {
    setLocalError(null);
    clearError();
    try {
      await verifyTotp(code);
      onAuthenticated?.();
    } catch (err: any) {
      setLocalError(err?.detail || err?.message || 'Verification failed');
    }
  };

  const handleSignOut = async () => {
    clearError();
    await logout();
    onSignOut?.();
  };

  const renderView = () => {
    if (backupCodes) {
      return (
        <BackupCodesRevealCard
          backupCodes={backupCodes}
          onAcknowledge={() => onAuthenticated?.()}
        />
      );
    }
    if (!mfaEnrolled) {
      return (
        <TotpEnrollmentView
          setupData={setupData}
          isLoading={isLoading}
          errorMessage={activeError}
          onVerify={handleVerifyEnrollment}
        />
      );
    }
    return (
      <TotpVerifyForm
        isLoading={isLoading}
        errorMessage={activeError}
        onVerify={handleVerifyReturning}
      />
    );
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-slate-950 px-4 py-12 text-slate-100">
      <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl backdrop-blur">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
            <KeyRound className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">Security Gate</h1>
          <p className="mt-1 text-xs text-slate-400">Mandatory AAL2 Fiduciary Protection</p>
        </div>

        {renderView()}

        <div className="mt-6 border-t border-slate-800/80 pt-4 text-center">
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 transition hover:text-slate-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out / Return to Login
          </button>
        </div>
      </div>
    </div>
  );
};
