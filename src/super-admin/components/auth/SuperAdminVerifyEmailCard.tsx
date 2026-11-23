import React, { useEffect, useState } from 'react';
import { MailCheck, KeyRound, ArrowRight } from 'lucide-react';

export interface SuperAdminVerifyEmailCardProps {
  isLoading: boolean;
  errorMessage: string | null;
  onVerify: (token: string) => Promise<void>;
  onBack: () => void;
}

function parseTokenFromLocation(): string | null {
  return new URLSearchParams(window.location.search).get('token');
}

export const SuperAdminVerifyEmailCard: React.FC<SuperAdminVerifyEmailCardProps> = ({
  isLoading,
  errorMessage,
  onVerify,
  onBack,
}) => {
  const [token, setToken] = useState('');

  useEffect(() => {
    const urlToken = parseTokenFromLocation();
    if (urlToken) {
      setToken(urlToken);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (token.trim()) {
      await onVerify(token.trim());
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-sm border border-emerald-300 bg-emerald-50 text-emerald-700 shadow-inner dark:border-emerald-600/60 dark:bg-[#0e1812] dark:text-emerald-400">
          <MailCheck className="h-6 w-6" />
        </div>
        <h2 className="font-chancery text-base font-semibold tracking-wide text-text-primary">
          Email Verification Challenge
        </h2>
        <p className="mt-1 text-xs text-text-muted">
          Open the verification email sent to your inbox and either click the verification link or paste the one-time verification token below.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="email-token-input"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-muted"
          >
            Email Verification Token
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-text-muted">
              <KeyRound className="h-4 w-4" />
            </div>
            <input
              id="email-token-input"
              type="text"
              value={token}
              disabled={isLoading}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste token or open email link"
              required
              className="w-full rounded-sm border border-border-strong bg-surface-bg py-2.5 pr-3 pl-9 font-mono text-xs text-text-primary placeholder:text-text-dim shadow-sm transition focus:border-accent-primary focus:outline-none focus:ring-1 focus:ring-accent-primary/50 disabled:opacity-50"
            />
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-sm border border-rose-300 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-800/80 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {errorMessage}
          </div>
        )}

        <div className="space-y-2 pt-1">
          <button
            type="submit"
            disabled={isLoading || !token.trim()}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm bg-accent-primary px-4 py-2.5 text-sm font-semibold text-accent-primary-fg shadow-sm transition hover:bg-accent-primary-hover focus:outline-none focus:ring-2 focus:ring-accent-primary focus:ring-offset-2 focus:ring-offset-surface-panel disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? 'Validating Token...' : 'Validate Email Link'}
            {!isLoading && <ArrowRight className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onBack}
            disabled={isLoading}
            className="w-full cursor-pointer py-1.5 text-center text-xs text-text-muted transition hover:text-text-primary"
          >
            Return to Login
          </button>
        </div>
      </form>
    </div>
  );
};
