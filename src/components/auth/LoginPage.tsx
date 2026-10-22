import React, { useState } from 'react';
import { ShieldCheck, Mail, ArrowRight, Lock, CheckCircle2 } from 'lucide-react';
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
        <label htmlFor="enterprise-email" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
          Enterprise Email
        </label>
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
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
            className="w-full rounded-md border border-slate-700 bg-slate-950/80 py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
          />
        </div>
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
    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-950/60 text-emerald-400 border border-emerald-800">
      <CheckCircle2 className="h-6 w-6" />
    </div>
    <div className="space-y-1.5">
      <h3 className="text-base font-medium text-slate-200">Sign-In Link Sent</h3>
      <p className="text-xs leading-relaxed text-slate-400">
        If registered, a secure sign-in link has been sent to your enterprise email. Please inspect your inbox and click the authentication link to continue.
      </p>
    </div>
    <div className="pt-2">
      <button
        type="button"
        onClick={onBack}
        className="text-xs font-medium text-indigo-400 transition hover:text-indigo-300 hover:underline"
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
    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-950/60 text-indigo-400 border border-indigo-800">
      <Lock className="h-6 w-6" />
    </div>
    <div className="space-y-1.5">
      <h3 className="text-base font-semibold text-slate-100">Confirm Enterprise Sign In</h3>
      <p className="text-xs leading-relaxed text-slate-400">
        Secure authentication link received. To prevent automated email scanners from prematurely consuming your session token, click below to confirm.
      </p>
    </div>

    {errorMessage && (
      <div role="alert" className="rounded border border-rose-800/80 bg-rose-950/40 p-2.5 text-xs text-rose-300 text-left">
        {errorMessage}
      </div>
    )}

    <div className="space-y-2 pt-2">
      <button
        type="button"
        disabled={isLoading}
        onClick={onConfirm}
        className="flex w-full items-center justify-center gap-2 rounded-md bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading ? 'Exchanging Credentials...' : 'Confirm Sign In'}
        {!isLoading && <ArrowRight className="h-4 w-4" />}
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="w-full text-xs text-slate-400 transition hover:text-slate-200 py-1"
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
    <div className="flex min-h-screen w-full items-center justify-center bg-slate-950 px-4 py-12 text-slate-100">
      <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl backdrop-blur">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">JERMChart Enterprise</h1>
          <p className="mt-1 text-xs text-slate-400">
            Fiduciary Structure Modeling & Institutional Governance
          </p>
        </div>

        {renderCardBody()}

        <div className="mt-8 border-t border-slate-800/80 pt-4 text-center">
          <p className="text-[11px] text-slate-500">
            Protected by hardware-isolated KMS & mandatory TOTP 2FA.
          </p>
        </div>
      </div>
    </div>
  );
};
