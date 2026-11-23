/**
 * Account Security Modal for self-service TOTP new-device setup (atomic swap)
 * and backup-code regeneration. Strictly adheres to Rule 4 (cognitive complexity < 15).
 */

import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, Copy, Check, RefreshCw, ArrowRight } from 'lucide-react';
import * as enterpriseApi from '../../services/enterpriseApi';
import { useEnterpriseStore } from '../../store/useEnterpriseStore';
import type { TotpRotateStartResponse } from '../../types/enterprise';
import { BackupCodesRevealCard } from '../auth/MfaChallengePage';
import { useAccessibleModal } from '../common/useAccessibleModal';

export interface AccountSecurityModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type SecurityTab = 'rotate' | 'backup';

function isSixDigits(value: string): boolean {
  return value.length === 6 && /^\d{6}$/.test(value);
}

function getErrMsg(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const obj = err as { detail?: string; message?: string };
    return obj.detail || obj.message || fallback;
  }
  return fallback;
}

interface RotateVerifyFormProps {
  onStaged: (data: TotpRotateStartResponse) => void;
  onError: (msg: string | null) => void;
}

const RotateVerifyForm: React.FC<RotateVerifyFormProps> = ({ onStaged, onError }) => {
  const [useBackupInput, setUseBackupInput] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = verifyCode.trim();
    if (!useBackupInput && !isSixDigits(clean)) {
      onError('Current authenticator code must be 6 digits');
      return;
    }
    if (useBackupInput && clean.length === 0) {
      onError('Please enter a backup code');
      return;
    }

    onError(null);
    setIsSubmitting(true);
    try {
      const res = await enterpriseApi.startTotpRotation(clean);
      onStaged(res);
    } catch (err) {
      onError(getErrMsg(err, 'Verification failed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <p className="text-xs text-text-muted leading-relaxed">
        Verify your identity with your current authenticator app or an emergency backup code.
        Your current device remains active until you confirm the new one.
      </p>
      <div>
        <label htmlFor="rotate-verify-input" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
          {useBackupInput ? 'Emergency Backup Code' : 'Current 6-Digit Authenticator Code'}
        </label>
        <input
          id="rotate-verify-input"
          type="text"
          value={verifyCode}
          maxLength={useBackupInput ? 32 : 6}
          onChange={(e) => setVerifyCode(e.target.value)}
          placeholder={useBackupInput ? 'XXXX-XXXX-XXXX' : '000000'}
          className="w-full rounded-sm border border-border-strong bg-surface-bg py-2 px-3 text-center font-mono text-sm tracking-widest text-text-primary placeholder:text-text-dim focus:border-accent-primary focus:outline-none focus:ring-1 focus:ring-accent-primary/50"
        />
      </div>
      <button
        type="submit"
        disabled={isSubmitting}
        className="flex w-full items-center justify-center gap-2 rounded-sm bg-accent-primary hover:bg-accent-primary-hover px-4 py-2 text-xs font-semibold text-accent-primary-fg transition cursor-pointer disabled:opacity-50"
      >
        {isSubmitting ? 'Verifying...' : 'Continue to QR Setup'}
        {!isSubmitting && <ArrowRight className="w-4 h-4" />}
      </button>
      <div className="text-center">
        <button
          type="button"
          onClick={() => {
            setUseBackupInput(!useBackupInput);
            setVerifyCode('');
            onError(null);
          }}
          className="text-xs text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
        >
          {useBackupInput ? 'Use current authenticator app' : 'Use an emergency backup code instead'}
        </button>
      </div>
    </form>
  );
};

interface RotateScanFormProps {
  stagedData: TotpRotateStartResponse;
  onConfirmed: (codes: string[]) => void;
  onError: (msg: string | null) => void;
}

const RotateScanForm: React.FC<RotateScanFormProps> = ({ stagedData, onConfirmed, onError }) => {
  const [newCode, setNewCode] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCode.trim();
    if (!isSixDigits(clean)) {
      onError('New authenticator code must be 6 digits');
      return;
    }

    onError(null);
    setIsSubmitting(true);
    try {
      const res = await enterpriseApi.confirmTotpRotation(clean);
      onConfirmed(res.backup_codes);
    } catch (err) {
      onError(getErrMsg(err, 'Failed to confirm new device'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <p className="text-xs text-text-muted leading-relaxed">
        Scan this QR code with your new authenticator device (valid for 15 minutes), then enter the generated 6-digit code to complete the switch.
      </p>
      <div className="rounded-sm border border-border-subtle bg-surface-bg p-4 flex flex-col items-center gap-3">
        <div
          className="rounded-sm border border-slate-200 bg-white p-2.5 w-36 h-36 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
          aria-label="New TOTP QR Code"
          dangerouslySetInnerHTML={{ __html: stagedData.qr_code_svg }}
        />
        <div className="w-full flex items-center gap-2 rounded-sm border border-border-subtle bg-surface-panel px-2.5 py-1.5">
          <code className="flex-1 text-center font-mono text-xs tracking-wider text-amber-700 dark:text-amber-300 select-all">
            {stagedData.secret}
          </code>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(stagedData.secret);
              setCopiedSecret(true);
            }}
            aria-label="Copy new setup key"
            className="p-1 text-text-muted hover:text-text-primary cursor-pointer"
          >
            {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
      <div>
        <label htmlFor="rotate-new-code-input" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
          New Device 6-Digit Code
        </label>
        <input
          id="rotate-new-code-input"
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={newCode}
          onChange={(e) => setNewCode(e.target.value)}
          placeholder="000000"
          className="w-full rounded-sm border border-border-strong bg-surface-bg py-2 px-3 text-center font-mono text-sm tracking-widest text-text-primary placeholder:text-text-dim focus:border-accent-primary focus:outline-none focus:ring-1 focus:ring-accent-primary/50"
        />
      </div>
      <button
        type="submit"
        disabled={isSubmitting}
        className="flex w-full items-center justify-center gap-2 rounded-sm bg-accent-primary hover:bg-accent-primary-hover px-4 py-2 text-xs font-semibold text-accent-primary-fg transition cursor-pointer disabled:opacity-50"
      >
        {isSubmitting ? 'Activating...' : 'Activate New Authenticator'}
      </button>
    </form>
  );
};

interface RegenerateCodesFormProps {
  onRegenerated: (codes: string[]) => void;
  onError: (msg: string | null) => void;
}

const RegenerateCodesForm: React.FC<RegenerateCodesFormProps> = ({ onRegenerated, onError }) => {
  const [backupTotpCode, setBackupTotpCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = backupTotpCode.trim();
    if (!isSixDigits(clean)) {
      onError('Live 6-digit authenticator code is required');
      return;
    }

    onError(null);
    setIsSubmitting(true);
    try {
      const res = await enterpriseApi.regenerateBackupCodes(clean);
      onRegenerated(res.backup_codes);
    } catch (err) {
      onError(getErrMsg(err, 'Failed to regenerate backup codes'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <p className="text-xs text-text-muted leading-relaxed">
        Generate 3 fresh single-use emergency backup codes. Any previously unused backup codes will be invalidated immediately. Requires a live authenticator code.
      </p>
      <div>
        <label htmlFor="regen-totp-input" className="block text-xs font-semibold uppercase tracking-wider text-text-muted mb-1.5">
          Live 6-Digit Authenticator Code
        </label>
        <input
          id="regen-totp-input"
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={backupTotpCode}
          onChange={(e) => setBackupTotpCode(e.target.value)}
          placeholder="000000"
          className="w-full rounded-sm border border-border-strong bg-surface-bg py-2 px-3 text-center font-mono text-sm tracking-widest text-text-primary placeholder:text-text-dim focus:border-accent-primary focus:outline-none focus:ring-1 focus:ring-accent-primary/50"
        />
      </div>
      <button
        type="submit"
        disabled={isSubmitting}
        className="flex w-full items-center justify-center gap-2 rounded-sm bg-accent-primary hover:bg-accent-primary-hover px-4 py-2 text-xs font-semibold text-accent-primary-fg transition cursor-pointer disabled:opacity-50"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        {isSubmitting ? 'Generating...' : 'Regenerate 3 Backup Codes'}
      </button>
    </form>
  );
};

export const AccountSecurityModal: React.FC<AccountSecurityModalProps> = ({ isOpen, onClose }) => {
  const { modalRef } = useAccessibleModal({ isOpen, onClose });
  const mfaStatus = useEnterpriseStore((s) => s.mfaStatus);
  const fetchMfaStatus = useEnterpriseStore((s) => s.fetchMfaStatus);

  const [tab, setTab] = useState<SecurityTab>('rotate');
  const [stagedData, setStagedData] = useState<TotpRotateStartResponse | null>(null);
  const [revealedCodes, setRevealedCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTab('rotate');
      setStagedData(null);
      setRevealedCodes(null);
      setError(null);
      void fetchMfaStatus();
    }
  }, [isOpen, fetchMfaStatus]);

  if (!isOpen) return null;

  const handleCodesIssued = (codes: string[]) => {
    setRevealedCodes(codes);
    void fetchMfaStatus();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-security-title"
        className="bg-surface-panel border border-border-subtle rounded-sm shadow-2xl w-full max-w-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h3 id="account-security-title" className="font-chancery text-base font-bold text-text-primary">
                Account Security &amp; Authenticator
              </h3>
              <p className="text-[11px] text-text-muted font-tabular">
                AAL2 Active · {mfaStatus?.backup_codes_remaining ?? 0} of {mfaStatus?.backup_codes_total ?? 3} backup codes remaining
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close security modal"
            className="text-text-muted hover:text-text-primary transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {revealedCodes ? (
            <BackupCodesRevealCard backupCodes={revealedCodes} onAcknowledge={onClose} />
          ) : (
            <>
              <div className="flex border-b border-border-subtle gap-4 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setTab('rotate');
                    setError(null);
                  }}
                  className={`pb-2 border-b-2 transition cursor-pointer ${
                    tab === 'rotate'
                      ? 'border-accent-primary text-text-primary'
                      : 'border-transparent text-text-muted hover:text-text-primary'
                  }`}
                >
                  Set Up New Device
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('backup');
                    setError(null);
                  }}
                  className={`pb-2 border-b-2 transition cursor-pointer ${
                    tab === 'backup'
                      ? 'border-accent-primary text-text-primary'
                      : 'border-transparent text-text-muted hover:text-text-primary'
                  }`}
                >
                  Regenerate Backup Codes
                </button>
              </div>

              {error && (
                <div role="alert" className="rounded-sm border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-2.5 text-xs text-rose-800 dark:text-rose-300">
                  {error}
                </div>
              )}

              {tab === 'rotate' && !stagedData && (
                <RotateVerifyForm onStaged={setStagedData} onError={setError} />
              )}

              {tab === 'rotate' && stagedData && (
                <RotateScanForm
                  stagedData={stagedData}
                  onConfirmed={handleCodesIssued}
                  onError={setError}
                />
              )}

              {tab === 'backup' && (
                <RegenerateCodesForm onRegenerated={handleCodesIssued} onError={setError} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
