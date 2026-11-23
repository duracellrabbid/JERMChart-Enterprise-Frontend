import React, { useState } from 'react';
import { Smartphone, ShieldCheck } from 'lucide-react';

export interface SuperAdminTotpCardProps {
  isLoading: boolean;
  errorMessage: string | null;
  onVerify: (code: string) => Promise<void>;
  onBack: () => void;
}

export const SuperAdminTotpCard: React.FC<SuperAdminTotpCardProps> = ({
  isLoading,
  errorMessage,
  onVerify,
  onBack,
}) => {
  const [code, setCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim().length === 6) {
      await onVerify(code.trim());
    }
  };

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(cleaned);
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-sm border border-amber-300 bg-amber-50 text-amber-700 shadow-inner dark:border-amber-600/60 dark:bg-[#16120c] dark:text-amber-500">
          <Smartphone className="h-6 w-6" />
        </div>
        <h2 className="font-chancery text-base font-semibold tracking-wide text-text-primary">
          Two-Factor Authentication
        </h2>
        <p className="mt-1 text-xs text-text-muted">
          Tier 3: Enter the 6-digit code from your authenticator app
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="totp-code-input"
            className="mb-1.5 block text-center text-xs font-semibold uppercase tracking-wider text-text-muted"
          >
            Authenticator 6-Digit TOTP
          </label>
          <div className="flex justify-center">
            <input
              id="totp-code-input"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              value={code}
              disabled={isLoading}
              onChange={handleCodeChange}
              placeholder="000000"
              autoFocus
              className="w-48 rounded-sm border border-border-strong bg-surface-bg py-3 text-center font-mono text-2xl tracking-[0.35em] text-text-primary placeholder:text-text-dim shadow-sm transition focus:border-accent-primary focus:outline-none focus:ring-1 focus:ring-accent-primary/50 disabled:opacity-50"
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

        <div className="space-y-2 pt-2">
          <button
            type="submit"
            disabled={isLoading || code.length !== 6}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm bg-accent-primary px-4 py-2.5 text-sm font-semibold text-accent-primary-fg shadow-sm transition hover:bg-accent-primary-hover focus:outline-none focus:ring-2 focus:ring-accent-primary focus:ring-offset-2 focus:ring-offset-surface-panel disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? 'Verifying TOTP...' : 'Establish AAL3 Session'}
            {!isLoading && <ShieldCheck className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onBack}
            disabled={isLoading}
            className="w-full cursor-pointer py-1.5 text-center text-xs text-text-muted transition hover:text-text-primary"
          >
            Back to Email Challenge
          </button>
        </div>
      </form>
    </div>
  );
};
