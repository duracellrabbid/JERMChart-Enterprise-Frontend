/**
 * Super Admin self-service TOTP device rotation modal.
 * Strictly adheres to Rule 4 (cognitive complexity < 15).
 */

import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, Copy, Check, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAccessibleModal } from '../../../components/common/useAccessibleModal';
import * as superAdminApi from '../../services/superAdminApi';
import type { SuperAdminTotpRotateStartResponse } from '../../types/superAdmin';

export interface SuperAdminSecurityModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function isSixDigits(v: string): boolean {
  return v.length === 6 && /^\d{6}$/.test(v);
}

function errMsg(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const obj = err as { detail?: string; message?: string };
    return obj.detail || obj.message || fallback;
  }
  return fallback;
}

export const SuperAdminSecurityModal: React.FC<SuperAdminSecurityModalProps> = ({ isOpen, onClose }) => {
  const { modalRef } = useAccessibleModal({ isOpen, onClose });
  const [currentCode, setCurrentCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [staged, setStaged] = useState<SuperAdminTotpRotateStartResponse | null>(null);
  const [completed, setCompleted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCurrentCode('');
      setNewCode('');
      setStaged(null);
      setCompleted(false);
      setCopied(false);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = currentCode.trim();
    if (!isSixDigits(clean)) {
      setError('Current 6-digit TOTP code is required');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await superAdminApi.startSuperAdminTotpRotation(clean);
      setStaged(res);
    } catch (err) {
      setError(errMsg(err, 'Failed to verify current TOTP code'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCode.trim();
    if (!isSixDigits(clean)) {
      setError('New 6-digit TOTP code is required');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      await superAdminApi.confirmSuperAdminTotpRotation(clean);
      setCompleted(true);
    } catch (err) {
      setError(errMsg(err, 'Failed to confirm new TOTP device'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderModalBody = () => {
    if (completed) {
      return (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
          <p className="text-xs text-text-primary font-semibold">
            Super Admin TOTP device updated. All prior sessions have been revoked.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-sm bg-accent-primary hover:bg-accent-primary-hover px-4 py-2 text-xs font-semibold text-accent-primary-fg cursor-pointer"
          >
            Done
          </button>
        </div>
      );
    }

    if (!staged) {
      return (
        <form onSubmit={handleStart} className="space-y-4" noValidate>
          <p className="text-xs text-text-muted">
            Enter your current AAL3 authenticator code to stage a new Super Admin TOTP device.
          </p>
          <div>
            <label htmlFor="sa-current-totp" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">
              Current 6-Digit TOTP
            </label>
            <input
              id="sa-current-totp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={currentCode}
              onChange={(e) => setCurrentCode(e.target.value)}
              placeholder="000000"
              className="w-full rounded-sm border border-border-strong bg-surface-bg px-3 py-2 text-center font-mono text-sm tracking-widest text-text-primary focus:border-accent-primary focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-sm bg-accent-primary hover:bg-accent-primary-hover px-4 py-2 text-xs font-semibold text-accent-primary-fg cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? 'Verifying...' : 'Continue to QR Setup'}
            {!isSubmitting && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
      );
    }

    return (
      <form onSubmit={handleConfirm} className="space-y-4" noValidate>
        <div className="rounded-sm border border-border-subtle bg-surface-bg p-4 flex flex-col items-center gap-3">
          <div
            className="rounded-sm border border-slate-200 bg-white p-2.5 w-36 h-36 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
            aria-label="New Super Admin TOTP QR"
            dangerouslySetInnerHTML={{ __html: staged.qr_code_svg }}
          />
          <div className="w-full flex items-center gap-2 rounded-sm border border-border-subtle bg-surface-panel px-2.5 py-1.5">
            <code className="flex-1 text-center font-mono text-xs tracking-wider text-amber-700 dark:text-amber-300 select-all">
              {staged.secret}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(staged.secret);
                setCopied(true);
              }}
              aria-label="Copy Super Admin setup key"
              className="p-1 text-text-muted hover:text-text-primary cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="sa-new-totp" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">
            New Device 6-Digit TOTP
          </label>
          <input
            id="sa-new-totp"
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="000000"
            className="w-full rounded-sm border border-border-strong bg-surface-bg px-3 py-2 text-center font-mono text-sm tracking-widest text-text-primary focus:border-accent-primary focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-sm bg-accent-primary hover:bg-accent-primary-hover px-4 py-2 text-xs font-semibold text-accent-primary-fg cursor-pointer disabled:opacity-50"
        >
          {isSubmitting ? 'Activating...' : 'Activate New Super Admin TOTP'}
        </button>
      </form>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sa-security-title"
        className="w-full max-w-md rounded-sm border border-border-subtle bg-surface-panel shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h3 id="sa-security-title" className="font-chancery text-base font-bold text-text-primary">
              Super Admin Authenticator Setup
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close super admin security modal"
            className="text-text-muted hover:text-text-primary cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div role="alert" className="rounded-sm border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-2.5 text-xs text-rose-800 dark:text-rose-300">
              {error}
            </div>
          )}

          {renderModalBody()}
        </div>
      </div>
    </div>
  );
};
