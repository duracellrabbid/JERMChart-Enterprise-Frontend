import React, { useEffect, useState } from 'react';
import { MailCheck, KeyRound, ArrowRight } from 'lucide-react';

export interface SuperAdminVerifyEmailCardProps {
  isLoading: boolean;
  errorMessage: string | null;
  devEmailToken: string | null;
  onVerify: (token: string) => Promise<void>;
  onBack: () => void;
}

function parseTokenFromLocation(): string | null {
  if (typeof window !== 'undefined' && window.location) {
    return new URLSearchParams(window.location.search).get('token');
  }
  return null;
}

export const SuperAdminVerifyEmailCard: React.FC<SuperAdminVerifyEmailCardProps> = ({
  isLoading,
  errorMessage,
  devEmailToken,
  onVerify,
  onBack,
}) => {
  const [token, setToken] = useState('');

  useEffect(() => {
    const urlToken = parseTokenFromLocation();
    if (urlToken) {
      setToken(urlToken);
    } else if (devEmailToken) {
      setToken(devEmailToken);
    }
  }, [devEmailToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (token.trim()) {
      await onVerify(token.trim());
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-sm border border-emerald-600/60 bg-[#0e1812] text-emerald-400 shadow-inner">
          <MailCheck className="h-6 w-6" />
        </div>
        <h2 className="font-chancery text-base font-semibold tracking-wide text-slate-100">
          Email Verification Challenge
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Tier 2: Single-use confirmation link dispatched to your registered address
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="email-token-input"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Email Verification Token
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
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
              className="w-full rounded-sm border border-[#1e2638] bg-[#07090e] py-2.5 pr-3 pl-9 font-mono text-xs text-slate-100 placeholder-slate-500 shadow-sm transition focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/50 disabled:opacity-50"
            />
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-sm border border-rose-800/80 bg-rose-950/40 p-2.5 text-xs text-rose-300"
          >
            {errorMessage}
          </div>
        )}

        <div className="space-y-2 pt-1">
          <button
            type="submit"
            disabled={isLoading || !token.trim()}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm bg-amber-600 px-4 py-2.5 text-sm font-semibold text-[#07090e] shadow-sm transition hover:bg-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-[#0c1017] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? 'Validating Token...' : 'Validate Email Link'}
            {!isLoading && <ArrowRight className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onBack}
            disabled={isLoading}
            className="w-full cursor-pointer py-1.5 text-center text-xs text-slate-400 transition hover:text-slate-200"
          >
            Return to Login
          </button>
        </div>
      </form>
    </div>
  );
};
