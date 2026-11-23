import React, { useState } from 'react';
import { ShieldAlert, Mail, Lock, ArrowRight } from 'lucide-react';

export interface SuperAdminLoginCardProps {
  isLoading: boolean;
  errorMessage: string | null;
  onSubmit: (email: string, password: string) => Promise<void>;
}

export const SuperAdminLoginCard: React.FC<SuperAdminLoginCardProps> = ({
  isLoading,
  errorMessage,
  onSubmit,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(email.trim(), password);
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-sm border border-amber-300 bg-amber-50 text-amber-700 shadow-inner dark:border-amber-600/60 dark:bg-[#16120c] dark:text-amber-500">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="font-chancery text-base font-semibold tracking-wide text-text-primary">
          Platform Administrator Sign In
        </h2>
        <p className="mt-1 text-xs text-text-muted">
          Tier 1: High-assurance primary credential challenge
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="super-admin-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-muted"
          >
            Platform Administrator Email
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-text-muted">
              <Mail className="h-4 w-4" />
            </div>
            <input
              id="super-admin-email"
              type="email"
              value={email}
              disabled={isLoading}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@jermchart.local"
              required
              className="w-full rounded-sm border border-border-strong bg-surface-bg py-2.5 pr-3 pl-9 text-sm text-text-primary placeholder:text-text-dim shadow-sm transition focus:border-accent-primary focus:outline-none focus:ring-1 focus:ring-accent-primary/50 disabled:opacity-50"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="super-admin-password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-muted"
          >
            Password
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-text-muted">
              <Lock className="h-4 w-4" />
            </div>
            <input
              id="super-admin-password"
              type="password"
              value={password}
              disabled={isLoading}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              required
              className="w-full rounded-sm border border-border-strong bg-surface-bg py-2.5 pr-3 pl-9 text-sm text-text-primary placeholder:text-text-dim shadow-sm transition focus:border-accent-primary focus:outline-none focus:ring-1 focus:ring-accent-primary/50 disabled:opacity-50"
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

        <button
          type="submit"
          disabled={isLoading || !email || !password}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm bg-accent-primary px-4 py-2.5 text-sm font-semibold text-accent-primary-fg shadow-sm transition hover:bg-accent-primary-hover focus:outline-none focus:ring-2 focus:ring-accent-primary focus:ring-offset-2 focus:ring-offset-surface-panel disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? 'Verifying Credentials...' : 'Authenticate Credentials'}
          {!isLoading && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
};
