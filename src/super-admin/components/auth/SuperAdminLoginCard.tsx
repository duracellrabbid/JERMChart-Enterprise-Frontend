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
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-sm border border-amber-600/60 bg-[#16120c] text-amber-500 shadow-inner">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="font-chancery text-base font-semibold tracking-wide text-slate-100">
          Platform Administrator Sign In
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Tier 1: High-assurance primary credential challenge
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="super-admin-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Platform Administrator Email
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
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
              className="w-full rounded-sm border border-[#1e2638] bg-[#07090e] py-2.5 pr-3 pl-9 text-sm text-slate-100 placeholder-slate-500 shadow-sm transition focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/50 disabled:opacity-50"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="super-admin-password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Password
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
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
              className="w-full rounded-sm border border-[#1e2638] bg-[#07090e] py-2.5 pr-3 pl-9 text-sm text-slate-100 placeholder-slate-500 shadow-sm transition focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/50 disabled:opacity-50"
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

        <button
          type="submit"
          disabled={isLoading || !email || !password}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm bg-amber-600 px-4 py-2.5 text-sm font-semibold text-[#07090e] shadow-sm transition hover:bg-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-[#0c1017] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? 'Verifying Credentials...' : 'Authenticate Credentials'}
          {!isLoading && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
};
