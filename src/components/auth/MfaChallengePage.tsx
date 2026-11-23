import React, { useState, useEffect } from 'react';
import { KeyRound, ShieldAlert, CheckCircle2, ArrowRight, LogOut, Copy, Check, LifeBuoy } from 'lucide-react';
import { ThemeToggle } from '@client/components/common/ThemeToggle';
import * as enterpriseApi from '../../services/enterpriseApi';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import type { MfaRecoveryRequestItem, TotpSetupResponse } from '../../types/enterprise';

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
        <h2 className="text-lg font-bold text-text-primary">Two-Factor Enrollment</h2>
        <p className="text-xs text-text-muted">
          Scan the QR code or enter this secret key into your authenticator application (e.g. 1Password, Google Authenticator).
        </p>
      </div>

      {setupData?.qr_code_svg && (
        <div className="flex flex-col items-center justify-center p-3 bg-white rounded-sm border border-border-strong shadow-sm">
          <div
            role="img"
            aria-label="TOTP Authenticator QR Code"
            className="w-48 h-48 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:block"
            dangerouslySetInnerHTML={{ __html: setupData.qr_code_svg }}
          />
          <span className="mt-1.5 text-[11px] font-semibold text-slate-800 tracking-wide">
            Scan with your Authenticator App
          </span>
        </div>
      )}

      {setupData && (
        <div className="rounded-sm border border-border-subtle bg-surface-bg p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Manual Setup Secret
            </span>
            <button
              type="button"
              onClick={() => handleCopy(setupData.secret)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 cursor-pointer"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy Key'}
            </button>
          </div>
          <div className="rounded-sm bg-surface-panel px-3 py-2 text-center font-mono text-sm tracking-widest text-amber-800 dark:text-amber-300 border border-border-subtle select-all">
            {setupData.secret}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="enroll-totp-code" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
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
            className="w-full rounded-sm border border-border-strong bg-surface-bg py-2.5 px-3 text-center font-mono text-lg tracking-widest text-text-primary placeholder:text-text-dim shadow-sm transition focus:border-accent-primary focus:outline-none focus:ring-1 focus:ring-accent-primary/50 disabled:opacity-50"
          />
        </div>

        {activeError && (
          <div role="alert" className="rounded-sm border border-rose-300 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-800/80 dark:bg-rose-950/40 dark:text-rose-300">
            {activeError}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || !setupData}
          className="flex w-full items-center justify-center gap-2 rounded-sm bg-accent-primary px-4 py-2.5 text-sm font-semibold text-accent-primary-fg shadow-sm transition hover:bg-accent-primary-hover focus:outline-none focus:ring-2 focus:ring-accent-primary focus:ring-offset-2 focus:ring-offset-surface-panel disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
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
      <div className="chancery-seal mx-auto h-12 w-12">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h2 className="text-lg font-bold text-text-primary font-chancery">Save Your Emergency Backup Codes</h2>
      <p className="text-xs text-text-muted leading-relaxed">
        These single-use emergency backup codes are your only recovery path if you lose access to your authenticator application. Store them securely.
      </p>
    </div>

    <div className="rounded-sm border border-amber-300 dark:border-amber-800/60 bg-surface-bg p-4 space-y-2">
      {backupCodes.map((code) => (
        <div
          key={code}
          className="rounded-sm border border-border-subtle bg-surface-panel py-2 px-3 text-center font-mono text-sm tracking-wider text-amber-800 dark:text-amber-300 font-bold select-all"
        >
          {code}
        </div>
      ))}
    </div>

    <div className="rounded-sm border border-border-subtle bg-surface-card p-3 text-[11px] text-text-muted leading-relaxed">
      <strong className="text-amber-800 dark:text-amber-400">Important:</strong> Store these backup codes securely. If you lose both your authenticator device and all backup codes, recovery requires administrator identity verification.
    </div>

    <button
      type="button"
      onClick={onAcknowledge}
      className="flex w-full items-center justify-center gap-2 rounded-sm bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-surface-panel cursor-pointer"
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
  onOpenRecovery?: () => void;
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
  onOpenRecovery,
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
        <h2 className="text-lg font-bold text-text-primary">Two-Factor Authentication</h2>
        <p className="text-xs text-text-muted">
          {isBackupMode
            ? 'Enter one of your emergency 14-character backup codes.'
            : 'Enter the 6-digit code from your authenticator app.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="verify-code-input" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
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
            className="w-full rounded-sm border border-border-strong bg-surface-bg py-2.5 px-3 text-center font-mono text-base tracking-widest text-text-primary placeholder:text-text-dim shadow-sm transition focus:border-accent-primary focus:outline-none focus:ring-1 focus:ring-accent-primary/50 disabled:opacity-50"
          />
        </div>

        {activeError && (
          <div role="alert" className="rounded-sm border border-rose-300 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-800/80 dark:bg-rose-950/40 dark:text-rose-300">
            {activeError}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="flex w-full items-center justify-center gap-2 rounded-sm bg-accent-primary px-4 py-2.5 text-sm font-semibold text-accent-primary-fg shadow-sm transition hover:bg-accent-primary-hover focus:outline-none focus:ring-2 focus:ring-accent-primary focus:ring-offset-2 focus:ring-offset-surface-panel disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {submitLabel}
          {!isLoading && <ArrowRight className="h-4 w-4" />}
        </button>

        <div className="text-center pt-1 space-y-2">
          <button
            type="button"
            onClick={() => {
              setIsBackupMode(!isBackupMode);
              setCode('');
              setValidationError(null);
            }}
            className="text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 transition hover:underline cursor-pointer"
          >
            {isBackupMode ? 'Use authenticator app' : 'Use a single-use backup code'}
          </button>
          {onOpenRecovery && (
            <div>
              <button
                type="button"
                onClick={onOpenRecovery}
                className="text-xs text-text-muted hover:text-text-primary transition hover:underline cursor-pointer"
              >
                Lost both your authenticator and backup codes?
              </button>
            </div>
          )}
        </div>
      </form>
    </div>
  );
};

interface MfaRecoveryRequestViewProps {
  onBack: () => void;
}

export const MfaRecoveryRequestView: React.FC<MfaRecoveryRequestViewProps> = ({ onBack }) => {
  const [pendingRequest, setPendingRequest] = useState<MfaRecoveryRequestItem | null>(null);
  const [reason, setReason] = useState('');
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    enterpriseApi
      .getMfaRecoveryStatus()
      .then((res) => {
        if (mounted) {
          setPendingRequest(res.pending_request);
        }
      })
      .catch(() => {
        // Ignore status probe error and allow manual submission
      })
      .finally(() => {
        if (mounted) {
          setIsLoadingStatus(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const req = await enterpriseApi.requestMfaRecovery(reason);
      setPendingRequest(req);
    } catch (err: any) {
      setError(err?.detail || err?.message || 'Failed to submit recovery request');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoadingStatus) {
    return (
      <div className="text-center py-6 text-xs text-text-muted">
        Checking recovery request status...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-center space-y-1">
        <div className="chancery-seal mx-auto h-10 w-10">
          <LifeBuoy className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-text-primary font-chancery">Account MFA Recovery</h2>
        <p className="text-xs text-text-muted leading-relaxed">
          Email-only MFA resets are disabled. An administrator must verify your identity before resetting your authenticator.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-sm border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-2.5 text-xs text-rose-800 dark:text-rose-300">
          {error}
        </div>
      )}

      {pendingRequest ? (
        <div className="rounded-sm border border-amber-300 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-2 text-xs">
          <p className="font-semibold text-amber-800 dark:text-amber-300">
            Recovery Request Pending
          </p>
          <p className="text-text-primary leading-relaxed">
            {pendingRequest.escalated_to_super_admin
              ? 'No other active administrators are available in your organization. Please contact Platform Support to verify your corporate identity and reset your authenticator.'
              : 'Your organization’s administrators have been notified. Please verify your identity with an administrator out-of-band so they can reset your authenticator.'}
          </p>
          <p className="text-[11px] text-text-muted font-tabular">
            Expires: {new Date(pendingRequest.expires_at).toLocaleString()}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <div>
            <label htmlFor="recovery-reason-input" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">
              Note for Administrator (Optional)
            </label>
            <textarea
              id="recovery-reason-input"
              rows={2}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Replaced lost corporate phone"
              className="w-full rounded-sm border border-border-strong bg-surface-bg px-3 py-2 text-xs text-text-primary placeholder:text-text-dim focus:border-accent-primary focus:outline-none focus:ring-1 focus:ring-accent-primary/50"
            />
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-sm bg-accent-primary hover:bg-accent-primary-hover px-4 py-2.5 text-xs font-semibold text-accent-primary-fg transition cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? 'Submitting Request...' : 'Request MFA Recovery'}
          </button>
        </form>
      )}

      <div className="text-center">
        <button
          type="button"
          onClick={onBack}
          className="text-xs text-text-muted hover:text-text-primary hover:underline cursor-pointer"
        >
          Back to verification
        </button>
      </div>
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
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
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
    if (isRecoveryMode) {
      return <MfaRecoveryRequestView onBack={() => setIsRecoveryMode(false)} />;
    }
    return (
      <TotpVerifyForm
        isLoading={isLoading}
        errorMessage={activeError}
        onVerify={handleVerifyReturning}
        onOpenRecovery={() => setIsRecoveryMode(true)}
      />
    );
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center bg-surface-bg px-4 py-12 text-text-primary">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md rounded-sm border border-border-subtle bg-surface-panel p-8 shadow-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="chancery-seal mb-3.5 h-12 w-12">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="font-chancery text-xl font-bold tracking-tight text-text-primary">Security Gate</h1>
          <p className="mt-1 text-xs text-text-muted">Mandatory AAL2 Fiduciary Protection</p>
        </div>

        {renderView()}

        <div className="mt-6 border-t border-border-subtle pt-4 text-center">
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 text-xs text-text-muted transition hover:text-text-primary cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out / Return to Login
          </button>
        </div>
      </div>
    </div>
  );
};
