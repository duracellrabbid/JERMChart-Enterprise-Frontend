import React, { useState } from 'react';
import { Building2, CheckCircle2, ArrowRight } from 'lucide-react';
import { verifyEnterpriseMutation } from '../../services/enterpriseApi';

export interface ClaimOnboardingCardProps {
  token: string;
  onComplete?: () => void;
}

export const ClaimOnboardingCard: React.FC<ClaimOnboardingCardProps> = ({ token, onComplete }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleConfirm = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await verifyEnterpriseMutation(token.trim());
      setIsSuccess(true);
    } catch (err: any) {
      setErrorMessage(err?.detail || err?.message || 'Verification token is invalid or has expired.');
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-sm border border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800/80 dark:bg-[#101912] dark:text-emerald-400">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h3 className="font-chancery text-base font-semibold text-text-primary">
            Enterprise Activated Successfully
          </h3>
          <p className="text-xs leading-relaxed text-text-muted">
            Your enterprise organization boundary and dedicated tenant KMS key partition have been initialized.
            You may now proceed to sign in with your designated Main Admin email.
          </p>
        </div>
        <div className="pt-2">
          <button
            type="button"
            onClick={onComplete}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm bg-accent-primary px-4 py-2.5 text-sm font-semibold text-accent-primary-fg shadow-sm transition hover:bg-accent-primary-hover focus:outline-none focus:ring-2 focus:ring-accent-primary focus:ring-offset-2 focus:ring-offset-surface-panel"
          >
            Proceed to Sign In
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-sm border border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800/80 dark:bg-[#1a140b] dark:text-amber-400">
        <Building2 className="h-6 w-6" />
      </div>
      <div className="space-y-1.5">
        <h3 className="font-chancery text-base font-semibold text-text-primary">
          Confirm Enterprise Onboarding
        </h3>
        <p className="text-xs leading-relaxed text-text-muted">
          You have been designated as the Main Administrator. Click below to verify and complete the enterprise
          onboarding process.
        </p>
      </div>

      {errorMessage && (
        <div role="alert" className="rounded-sm border border-rose-300 bg-rose-50 p-2.5 text-left text-xs text-rose-800 dark:border-rose-800/80 dark:bg-rose-950/40 dark:text-rose-300">
          {errorMessage}
        </div>
      )}

      <div className="pt-2">
        <button
          type="button"
          disabled={isLoading || !token}
          onClick={handleConfirm}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm bg-accent-primary px-4 py-2.5 text-sm font-semibold text-accent-primary-fg shadow-sm transition hover:bg-accent-primary-hover focus:outline-none focus:ring-2 focus:ring-accent-primary focus:ring-offset-2 focus:ring-offset-surface-panel disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? 'Activating Enterprise...' : 'Confirm & Activate Enterprise'}
          {!isLoading && <ArrowRight className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
};
