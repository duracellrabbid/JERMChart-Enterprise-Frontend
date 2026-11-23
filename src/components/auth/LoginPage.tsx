import React, { useState } from 'react';
import { ShieldCheck, Mail, ArrowRight, Lock, CheckCircle2 } from 'lucide-react';
import { ThemeToggle } from '@client/components/common/ThemeToggle';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import { validateCorporateEmail } from '../../utils/domainValidation';

export interface LoginPageProps {
  initialToken?: string;
  onSuccess?: (mfaEnrolled: boolean) => void;
}

function parseTokenFromUrl(): string | null {
  return new URLSearchParams(window.location.search).get('token');
}

interface EmailRequestFormProps {
  isLoading: boolean;
  errorMessage: string | null;
  onSubmit: (email: string) => Promise<void>;
}

export const EmailRequestForm: React.FC<EmailRequestFormProps> = ({
  isLoading,
  errorMessage,
  onSubmit,
}) => {
  const [email, setEmail] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateCorporateEmail(email);
    if (!result.isValid) {
      setValidationError(result.error!);
      return;
    }
    setValidationError(null);
    await onSubmit(result.normalizedEmail);
  };

  const activeError = validationError || errorMessage;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="enterprise-email" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
          Enterprise Email
        </label>
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-text-muted">
            <Mail className="h-4 w-4" />
          </div>
          <input
            id="enterprise-email"
            type="email"
            value={email}
            disabled={isLoading}
            onChange={(e) => {
              setEmail(e.target.value);
              if (validationError) {
                setValidationError(null);
              }
            }}
            placeholder="officer@fiduciarytrust.com"
            className="w-full rounded-sm border border-border-strong bg-surface-bg py-2.5 pl-9 pr-3 text-sm text-text-primary placeholder:text-text-dim shadow-sm transition focus:border-accent-primary focus:outline-none focus:ring-1 focus:ring-accent-primary/50 disabled:opacity-50"
          />
        </div>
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
        {isLoading ? 'Sending Link...' : 'Send Sign-In Link'}
        {!isLoading && <ArrowRight className="h-4 w-4" />}
      </button>
    </form>
  );
};

interface MagicLinkSentCardProps {
  onBack: () => void;
}

export const MagicLinkSentCard: React.FC<MagicLinkSentCardProps> = ({ onBack }) => (
  <div className="space-y-4 text-center">
    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-300 dark:bg-[#101912] dark:text-emerald-400 dark:border-emerald-800/80">
      <CheckCircle2 className="h-6 w-6" />
    </div>
    <div className="space-y-1.5">
      <h3 className="text-base font-medium text-text-primary">Sign-In Link Sent</h3>
      <p className="text-xs leading-relaxed text-text-muted">
        If registered, a secure sign-in link has been sent to your enterprise email. Please inspect your inbox and click the authentication link to continue.
      </p>
    </div>
    <div className="pt-2">
      <button
        type="button"
        onClick={onBack}
        className="text-xs font-medium text-amber-700 dark:text-amber-400 transition hover:text-amber-800 dark:hover:text-amber-300 hover:underline cursor-pointer"
      >
        Use a different email
      </button>
    </div>
  </div>
);

interface ConfirmMagicLinkCardProps {
  isLoading: boolean;
  errorMessage: string | null;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

export const ConfirmMagicLinkCard: React.FC<ConfirmMagicLinkCardProps> = ({
  isLoading,
  errorMessage,
  onConfirm,
  onCancel,
}) => (
  <div className="space-y-4 text-center">
    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-sm bg-amber-50 text-amber-700 border border-amber-300 dark:bg-[#1a140b] dark:text-amber-400 dark:border-amber-800/80">
      <Lock className="h-6 w-6" />
    </div>
    <div className="space-y-1.5">
      <h3 className="text-base font-semibold text-text-primary font-chancery">Confirm Enterprise Sign In</h3>
      <p className="text-xs leading-relaxed text-text-muted">
        Secure authentication link received. To prevent automated email scanners from prematurely consuming your session token, click below to confirm.
      </p>
    </div>

    {errorMessage && (
      <div role="alert" className="rounded-sm border border-rose-300 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-800/80 dark:bg-rose-950/40 dark:text-rose-300 text-left">
        {errorMessage}
      </div>
    )}

    <div className="space-y-2 pt-2">
      <button
        type="button"
        disabled={isLoading}
        onClick={onConfirm}
        className="flex w-full items-center justify-center gap-2 rounded-sm bg-accent-primary px-4 py-2.5 text-sm font-semibold text-accent-primary-fg shadow-sm transition hover:bg-accent-primary-hover focus:outline-none focus:ring-2 focus:ring-accent-primary focus:ring-offset-2 focus:ring-offset-surface-panel disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
      >
        {isLoading ? 'Exchanging Credentials...' : 'Confirm Sign In'}
        {!isLoading && <ArrowRight className="h-4 w-4" />}
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="w-full text-xs text-text-muted transition hover:text-text-primary py-1 cursor-pointer"
      >
        Return to Login
      </button>
    </div>
  </div>
);

export const LoginPage: React.FC<LoginPageProps> = ({ initialToken, onSuccess }) => {
  const [token, setToken] = useState<string | null>(initialToken || parseTokenFromUrl());
  const [isSent, setIsSent] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const requestMagicLink = useEnterpriseStore((s) => s.requestMagicLink);
  const exchangeMagicLink = useEnterpriseStore((s) => s.exchangeMagicLink);
  const isLoading = useEnterpriseStore((s) => s.isLoading);
  const storeError = useEnterpriseStore((s) => s.error);
  const clearError = useEnterpriseStore((s) => s.clearError);

  const activeError = localError || storeError;

  const handleRequest = async (email: string) => {
    setLocalError(null);
    clearError();
    try {
      await requestMagicLink(email);
      setIsSent(true);
    } catch (err: any) {
      setLocalError(err?.message || 'Failed to dispatch magic link');
    }
  };

  const handleExchange = async (tokenToExchange: string) => {
    setLocalError(null);
    clearError();
    try {
      const res = await exchangeMagicLink(tokenToExchange);
      onSuccess?.(res.mfa_enrolled);
    } catch (err: any) {
      setLocalError(err?.detail || err?.message || 'Token exchange failed');
    }
  };

  const handleResetToLogin = () => {
    setToken(null);
    setIsSent(false);
    setLocalError(null);
    clearError();
  };

  const renderCardBody = () => {
    if (token) {
      return (
        <ConfirmMagicLinkCard
          isLoading={isLoading}
          errorMessage={activeError}
          onConfirm={() => handleExchange(token)}
          onCancel={handleResetToLogin}
        />
      );
    }
    if (isSent) {
      return <MagicLinkSentCard onBack={handleResetToLogin} />;
    }
    return (
      <EmailRequestForm
        isLoading={isLoading}
        errorMessage={activeError}
        onSubmit={handleRequest}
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
          <div className="chancery-seal mb-3.5 h-12 w-12">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="font-chancery text-xl font-bold tracking-tight text-text-primary">JERMChart Enterprise</h1>
          <p className="mt-1 text-xs text-text-muted">
            Fiduciary Structure Modeling & Institutional Governance
          </p>
        </div>

        {renderCardBody()}

        <div className="mt-8 border-t border-border-subtle pt-4 text-center">
          <p className="text-[11px] text-text-dim">
            Protected by hardware-isolated KMS & mandatory TOTP 2FA.
          </p>
        </div>
      </div>
    </div>
  );
};
