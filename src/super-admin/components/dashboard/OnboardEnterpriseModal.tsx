import React, { useState } from 'react';
import { X, Building2, KeyRound } from 'lucide-react';
import type { OnboardEnterprisePayload } from '../../types/superAdmin';

export interface OnboardEnterpriseModalProps {
  isOpen: boolean;
  isLoading: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: OnboardEnterprisePayload, totpCode: string) => Promise<void>;
}

export const OnboardEnterpriseModal: React.FC<OnboardEnterpriseModalProps> = ({
  isOpen,
  isLoading,
  errorMessage,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [operatingAddress, setOperatingAddress] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [billingEmail, setBillingEmail] = useState('');
  const [mainAdminName, setMainAdminName] = useState('');
  const [mainAdminEmail, setMainAdminEmail] = useState('');
  const [totpCode, setTotpCode] = useState('');

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(
      {
        name: name.trim(),
        domain: domain.trim().toLowerCase(),
        operating_address: operatingAddress.trim(),
        billing_address: billingAddress.trim(),
        billing_email: billingEmail.trim().toLowerCase(),
        main_admin_name: mainAdminName.trim(),
        main_admin_email: mainAdminEmail.trim().toLowerCase(),
      },
      totpCode.trim()
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboard-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-sm border border-[#1e2638] bg-[#0c1017] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[#1e2638] pb-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-amber-500" />
            <h2 id="onboard-modal-title" className="font-chancery text-base font-semibold text-slate-100">
              Stage New Enterprise Onboarding
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer text-slate-400 hover:text-slate-200"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ent-name" className="mb-1 block text-xs font-medium text-slate-300">
                Enterprise Legal Name
              </label>
              <input
                id="ent-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-sm border border-[#1e2638] bg-[#07090e] px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ent-domain" className="mb-1 block text-xs font-medium text-slate-300">
                Corporate Email Domain
              </label>
              <input
                id="ent-domain"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="acmefiduciary.com"
                required
                className="w-full rounded-sm border border-[#1e2638] bg-[#07090e] px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ent-op-address" className="mb-1 block text-xs font-medium text-slate-300">
              Operating Address
            </label>
            <input
              id="ent-op-address"
              value={operatingAddress}
              onChange={(e) => setOperatingAddress(e.target.value)}
              required
              className="w-full rounded-sm border border-[#1e2638] bg-[#07090e] px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ent-bill-address" className="mb-1 block text-xs font-medium text-slate-300">
                Billing Address
              </label>
              <input
                id="ent-bill-address"
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                required
                className="w-full rounded-sm border border-[#1e2638] bg-[#07090e] px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ent-bill-email" className="mb-1 block text-xs font-medium text-slate-300">
                Billing Email
              </label>
              <input
                id="ent-bill-email"
                type="email"
                value={billingEmail}
                onChange={(e) => setBillingEmail(e.target.value)}
                required
                className="w-full rounded-sm border border-[#1e2638] bg-[#07090e] px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-[#1e2638] pt-2.5">
            <div>
              <label htmlFor="ent-admin-name" className="mb-1 block text-xs font-medium text-slate-300">
                Designated Main Admin Name
              </label>
              <input
                id="ent-admin-name"
                value={mainAdminName}
                onChange={(e) => setMainAdminName(e.target.value)}
                required
                className="w-full rounded-sm border border-[#1e2638] bg-[#07090e] px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ent-admin-email" className="mb-1 block text-xs font-medium text-slate-300">
                Main Admin Email
              </label>
              <input
                id="ent-admin-email"
                type="email"
                value={mainAdminEmail}
                onChange={(e) => setMainAdminEmail(e.target.value)}
                required
                className="w-full rounded-sm border border-[#1e2638] bg-[#07090e] px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-sm border border-amber-800/60 bg-[#16120c] p-3">
            <label htmlFor="ent-totp" className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-400">
              <KeyRound className="h-3.5 w-3.5" />
              Super Admin TOTP Authorization
            </label>
            <input
              id="ent-totp"
              type="text"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              required
              className="w-full rounded-sm border border-[#1e2638] bg-[#07090e] px-3 py-1.5 font-mono text-sm tracking-widest text-slate-100 focus:border-amber-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Maker-checker protocol requires Super Admin TOTP to initiate enterprise onboarding.
            </p>
          </div>

          {errorMessage && (
            <div role="alert" className="rounded-sm border border-rose-800 bg-rose-950/40 p-2 text-xs text-rose-300">
              {errorMessage}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="cursor-pointer rounded-sm border border-[#1e2638] px-3 py-1.5 text-xs text-slate-300 hover:bg-[#1e2638]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading || totpCode.length !== 6}
              className="cursor-pointer rounded-sm bg-amber-600 px-4 py-1.5 text-xs font-semibold text-[#07090e] hover:bg-amber-500 disabled:opacity-50"
            >
              {isLoading ? 'Staging...' : 'Stage Enterprise Onboarding'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
